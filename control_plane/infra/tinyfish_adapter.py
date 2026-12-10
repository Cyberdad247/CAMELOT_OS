#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Camelot-OS TinyFish Web Intelligence & Automation Adapter (Lady Apis Global Engine).

Cost-First Web Cascade documented at https://docs.tinyfish.ai/:
  Tier 1 (FREE, 12,000/day):  TinySearch (`search_web`) — ranked web/news/papers discovery.
  Tier 2 (FREE,  1,000/day):  TinyFetch  (`fetch_urls`) — JS-rendered Markdown/JSON (<=10 URLs/batch).
  Tier 3 (METERED, bounded):  TinyAgent  (`run_web_goal`) — interactive flows with strict
                              `output_schema` pre-validation and `max_steps` caps.
  Telemetry (FREE, read-only): `wallet_and_runs` — wallet balance and recent runs.

Every decision (SIR_GHOST guard, schema validation, error classification, budget,
sanitizer) is native in `crates/camelot-tinyfish`, reached through `tinyfish_policy`;
this module keeps only the SDK/network layer and the CLI.
"""

from __future__ import annotations

import argparse
import json
import subprocess
import sys
from typing import Any, Callable

from control_plane.infra.tinyfish_policy import (  # re-exported public surface
    DEFAULT_MAX_DAILY_AGENT_STEPS,
    DEFAULT_MAX_STEPS,
    DEFAULT_SYNC_TIMEOUT_S,
    MAX_FETCH_BATCH_URLS,
    adapter_status,
    check_and_reserve_agent_budget,
    classify_api_error,
    guard_blocked,
    has_api_key,
    record_free_usage,
    resolve_binary,
    sanitize_payload,
    sanitize_untrusted_web,
    validate_output_schema,
)

_GUARD_REASON = {
    "search": "Privacy/credential keyword detected in search query — cloud offload refused.",
    "fetch": "Privacy/credential keyword detected in URL — cloud fetch refused.",
    "agent": "Privacy/credential keyword detected — use TinyVault/TinyProfile instead of goal strings.",
}


def _client(timeout: int = DEFAULT_SYNC_TIMEOUT_S) -> Any:
    from tinyfish import TinyFish  # type: ignore

    return TinyFish(timeout=timeout)


def _to_plain(obj: Any) -> Any:
    """Convert SDK Pydantic/dataclass responses to JSON-safe Python primitives."""
    if obj is None or isinstance(obj, (str, int, float, bool)):
        return obj
    if isinstance(obj, dict):
        return {str(k): _to_plain(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple)):
        return [_to_plain(v) for v in obj]
    if hasattr(obj, "model_dump"):
        return _to_plain(obj.model_dump())
    if hasattr(obj, "dict"):
        return _to_plain(obj.dict())
    return str(obj)


def _guard(tier: str, probe: str) -> dict[str, Any] | None:
    if guard_blocked(probe):
        return {"ok": False, "tier": tier, "blocked_by": "SIR_GHOST", "reason": _GUARD_REASON[tier]}
    return None


def _no_key(tier: str) -> dict[str, Any]:
    return {"ok": False, "tier": tier, "error": "TINYFISH_API_KEY not set in environment"}


def _call(tier: str, meta: dict[str, Any], fn: Callable[[], Any], **usage: int) -> dict[str, Any]:
    """Run one SDK tier call, recording free-tier usage and sanitizing the payload."""
    try:
        plain = _to_plain(fn())
    except Exception as exc:
        return {"ok": False, "tier": tier, **classify_api_error(exc)}
    if usage:
        record_free_usage(**usage)
    return {"ok": True, "tier": tier, **meta, "result": sanitize_payload(plain)}


def search_web(query: str, **opts: Any) -> dict[str, Any]:
    """Tier-1 FREE web/news/papers discovery via TinySearch."""
    if (blocked := _guard("search", query)) or not has_api_key():
        return blocked or _no_key("search")
    kwargs = {k: v for k, v in opts.items() if v is not None}
    return _call("search", {"cost_tier": "FREE", "trust_boundary": "UNTRUSTED_WEB", "query": query},
                 lambda: _client().search.query(query, **kwargs), search_delta=1)


def fetch_urls(urls: list[str], **opts: Any) -> dict[str, Any]:
    """Tier-2 FREE JS-rendered page extraction via TinyFetch (up to 10 URLs per batch)."""
    clean = [u.strip() for u in urls if u and u.strip()]
    if not clean:
        return {"ok": False, "tier": "fetch", "error": "No URLs provided"}
    if len(clean) > MAX_FETCH_BATCH_URLS:
        return {"ok": False, "tier": "fetch",
                "error": f"TinyFetch accepts at most {MAX_FETCH_BATCH_URLS} URLs per call (got {len(clean)})"}
    if blocked := _guard("fetch", " ".join(clean)):
        return blocked
    if not has_api_key():
        return _no_key("fetch")
    kwargs = {"format": "markdown", **{k: v for k, v in opts.items() if v is not None}}
    return _call("fetch", {"cost_tier": "FREE", "trust_boundary": "UNTRUSTED_WEB", "urls": clean},
                 lambda: _client().fetch.get_contents(clean, **kwargs), fetch_url_delta=len(clean))


def run_web_goal(url: str, goal: str, *, output_schema: dict[str, Any] | None = None,
                 max_steps: int = DEFAULT_MAX_STEPS, **opts: Any) -> dict[str, Any]:
    """Tier-3 METERED interactive TinyAgent run with strict schema & step-cap guardrails."""
    if blocked := _guard("agent", f"{url} {goal}"):
        return blocked
    if output_schema is not None:
        valid, err = validate_output_schema(output_schema)
        if not valid:
            return {"ok": False, "tier": "agent", "error": f"Invalid output_schema: {err}"}
    if not has_api_key():
        return _no_key("agent")
    budget_ok, budget = check_and_reserve_agent_budget(max_steps)
    if not budget_ok:
        return {"ok": False, "tier": "agent", "blocked_by": "BUDGET_CIRCUIT_BREAKER",
                "reason": "Daily metered TinyAgent step ceiling reached — refusing call to protect wallet.",
                "budget": budget}
    kwargs: dict[str, Any] = {"url": url, "goal": goal, **{k: v for k, v in opts.items() if v is not None}}
    if output_schema is not None:
        kwargs["output_schema"] = output_schema
    if max_steps > 0:
        kwargs["agent_config"] = {"max_steps": int(max_steps)}
    return _call("agent", {"cost_tier": "METERED", "trust_boundary": "UNTRUSTED_WEB", "url": url,
                           "max_steps": max_steps}, lambda: _client().agent.run(**kwargs))


def wallet_and_runs(limit: int = 5) -> dict[str, Any]:
    """Read-only TinyFish wallet balance and recent runs telemetry."""
    if not has_api_key():
        return {"ok": False, "error": "TINYFISH_API_KEY not set in environment"}
    try:
        client = _client(timeout=30)
        return {"ok": True, "wallet": _to_plain(client.wallet.get()),
                "recent_runs": _to_plain(client.runs.list(limit=limit))}
    except Exception as exc:
        return {"ok": False, "error": f"{type(exc).__name__}: {exc}"}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="tinyfish_adapter", description="Camelot-OS TinyFish Global Web Adapter")
    ap.add_argument("--status", action="store_true")
    ap.add_argument("--wallet", action="store_true", help="Read-only wallet balance & recent runs")
    ap.add_argument("--search", default="", help="Free-tier TinySearch query")
    ap.add_argument("--domain-type", default=None, help="web | news | papers")
    ap.add_argument("--recency-minutes", type=int, default=None)
    ap.add_argument("--purpose", default=None)
    ap.add_argument("--fetch", nargs="*", default=None, help="Free-tier TinyFetch URLs (up to 10)")
    ap.add_argument("--url", default="", help="Metered TinyAgent target URL")
    ap.add_argument("--goal", default="", help="Metered TinyAgent natural-language goal")
    ap.add_argument("--max-steps", type=int, default=DEFAULT_MAX_STEPS)
    ap.add_argument("--output-schema", default="", help="JSON string for TinyAgent output_schema")
    ap.add_argument("--json", action="store_true", help="Accepted for compatibility; output is always JSON")
    ap.add_argument("--self-test", action="store_true",
                    help="Round-trip the native stdin/stdout contract (no SDK, no network)")
    args = ap.parse_args(argv)

    if args.self_test:
        proc = subprocess.run([str(resolve_binary()), "--self-test"], capture_output=True, text=True,
                              encoding="utf-8", errors="replace")
        sys.stdout.write(proc.stdout or proc.stderr)
        return proc.returncode
    if args.wallet:
        out = wallet_and_runs()
    elif args.search:
        out = search_web(args.search, domain_type=args.domain_type, recency_minutes=args.recency_minutes,
                         purpose=args.purpose)
    elif args.fetch:
        out = fetch_urls(args.fetch, purpose=args.purpose)
    elif args.url and args.goal:
        out = run_web_goal(args.url, args.goal, max_steps=args.max_steps,
                           output_schema=json.loads(args.output_schema) if args.output_schema else None)
    else:
        out = adapter_status()
    print(json.dumps(out, indent=2, default=str))
    return 0 if out.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
