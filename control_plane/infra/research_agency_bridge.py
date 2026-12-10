#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Camelot-OS Global Research Agency Bridge (Lady Apis + TinyFish + NotebookLM WorldTree).

FREE-first research pipeline: TinySearch discovery -> TinyFetch extraction -> sanitized,
fact-checked Research Dossier in the Open-Notebook VFS -> global manifest -> Mnemosyne
routing. The decisions (source extraction, ICM quote fact-checking, dossier layout, the
bounded manifest ring) are native in `crates/camelot-research-agency`; Python keeps the
network tiers, the filesystem writes and the CLI.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import subprocess
import sys
from pathlib import Path
from typing import Any

from control_plane.infra.native_core import resolve_native
from control_plane.infra.tinyfish_adapter import MAX_FETCH_BATCH_URLS, fetch_urls, search_web  # noqa: F401

REPO_ROOT = Path(__file__).resolve().parents[2]
INTAKE_DIR = REPO_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "research_agency_intake"
MANIFEST_PATH = REPO_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "research_agency_manifest.json"
AGENCY = "CAMELOT_GLOBAL_RESEARCH_AGENCY"

RESEARCH_AGENCY_NOTEBOOKS: dict[str, dict[str, str]] = {
    "LADY_APIS": {"notebook_id": "378d6049-ffc3-4ed3-a9e7-47ffc5c0ac3f",
                  "role": "Primary Bio-Kinetic Web Forager & Research Agency Intake", "vfs_path": "vfs://lady_apis/"},
    "ANCESTRAL_CHIMERA_RESEARCH_SWARM_PROTOCOL_V400": {
        "notebook_id": "ba87d454-9335-4f2f-bf9f-f3845a8c6948",
        "role": "Chimera Research Swarm Protocol & Multi-Agent Synthesis",
        "vfs_path": "vfs://worldtree/knights/lady_apis/chimera_v400/"},
    "HERMES_PRIME": {"notebook_id": "28f89cb6-5048-4b5d-9e94-376082d24744",
                    "role": "Always-On VPS Hub Research & Trajectory Synthesis", "vfs_path": "vfs://hermes_prime/"},
    "WORLD_TREE": {"notebook_id": "a0a4bfb9-e847-4c38-be39-7aee398f0795",
                   "role": "Global Sovereign WorldTree Root NotebookLM", "vfs_path": "vfs://world_tree/"},
}


def _core(op: str, **payload: Any) -> dict[str, Any]:
    """Run one native research-agency operation over the stdin/stdout contract."""
    proc = subprocess.run([str(resolve_native(REPO_ROOT, "camelot-research-agency", "RESEARCH_AGENCY_BIN"))],
                          input=json.dumps({"op": op, **payload}), capture_output=True, text=True,
                          encoding="utf-8", errors="replace")
    if proc.returncode != 0 or not proc.stdout.strip():
        raise RuntimeError(f"research-agency core {op} failed (rc={proc.returncode}): {proc.stderr.strip()}")
    return json.loads(proc.stdout)


def extract_sources(search_result: Any, max_urls: int = 5) -> list[dict[str, Any]]:
    """Normalize a TinySearch result into deduped, sanitized `{title, url, snippet}` items."""
    return _core("extract_sources", search_result=search_result, max_urls=int(max_urls))["sources"]


def extract_fetched(fetch_result: Any) -> dict[str, str]:
    """Map URL -> sanitized Markdown from a TinyFetch result."""
    return _core("extract_fetched", fetch_result=fetch_result)["fetched"]


def verify_dossier_claims(sources: list[dict[str, Any]], fetched_map: dict[str, str]) -> dict[str, Any]:
    """ICM Architect Quote Fact-Checker: verify snippets against exact fetched paragraphs."""
    return _core("verify_claims", sources=sources, fetched=fetched_map)


def global_research_config() -> dict[str, Any]:
    """Return canonical global Research Agency NotebookLM routing metadata."""
    return {
        "ok": True,
        "agency": AGENCY,
        "lead_knight": "LADY_APIS",
        "cost_policy": "FREE_FIRST (TinySearch 12k/day -> TinyFetch 1k/day -> HITL-gated TinyAgent/TinyResearch)",
        "intake_dir": str(INTAKE_DIR),
        "manifest_path": str(MANIFEST_PATH),
        "notebooks": RESEARCH_AGENCY_NOTEBOOKS,
    }


def forage_and_stage(
    topic: str,
    *,
    domain_type: str | None = None,
    recency_minutes: int | None = None,
    max_urls: int = 5,
    purpose: str | None = None,
    requester_knight: str = "LADY_APIS",
    target_notebook: str = "LADY_APIS",
    auto_route: bool = True,
    push_live: bool = False,
    max_routed_notebooks: int = 5,
    intake_dir: Path | None = None,
    manifest_path: Path | None = None,
) -> dict[str, Any]:
    """Execute FREE-tier TinySearch -> TinyFetch foraging and stage a NotebookLM dossier."""
    search_resp = search_web(
        topic,
        purpose=purpose or f"Camelot Global Research Agency dossier for {requester_knight}",
        domain_type=domain_type,
        recency_minutes=recency_minutes,
    )
    if not search_resp.get("ok"):
        return {"ok": False, "stage": "search", "topic": topic, "blocked_by": search_resp.get("blocked_by"),
                "error": search_resp.get("error") or search_resp.get("reason")}

    sources = extract_sources(search_resp.get("result"), max_urls=max_urls)
    fetched_map: dict[str, str] = {}
    fetch_ok = False
    if sources:
        fetch_resp = fetch_urls([s["url"] for s in sources],
                                purpose=f"Extract clean research markdown for topic: {topic}", format="markdown")
        fetch_ok = bool(fetch_resp.get("ok"))
        if fetch_ok:
            fetched_map = extract_fetched(fetch_resp.get("result"))

    fact_check = verify_dossier_claims(sources, fetched_map)
    now = dt.datetime.now(dt.timezone.utc)
    notebook = RESEARCH_AGENCY_NOTEBOOKS.get(target_notebook, RESEARCH_AGENCY_NOTEBOOKS["LADY_APIS"])
    plan = _core("plan_dossier", topic=topic, requester_knight=requester_knight,
                 target_notebook=target_notebook, notebook_id=notebook["notebook_id"], sources=sources,
                 fetched=fetched_map, fact_check=fact_check, now=now.isoformat())

    out_dir = intake_dir or INTAKE_DIR
    out_dir.mkdir(parents=True, exist_ok=True)
    dossier_path = out_dir / plan["filename"]
    dossier_path.write_text(plan["markdown"], encoding="utf-8")

    m_path = manifest_path or MANIFEST_PATH
    m_path.parent.mkdir(parents=True, exist_ok=True)
    manifest: dict[str, Any] = {"agency": AGENCY, "notebooks": RESEARCH_AGENCY_NOTEBOOKS, "dossiers": []}
    if m_path.exists():
        try:
            loaded = json.loads(m_path.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                manifest.update(loaded)
        except Exception:
            pass
    entry = {**plan["entry"], "dossier_path": str(dossier_path)}
    merged = _core("merge_manifest", manifest=manifest, entry=entry, now=now.isoformat())
    m_path.write_text(json.dumps(merged["manifest"], indent=2), encoding="utf-8")

    mnemosyne_routing: dict[str, Any] | None = None
    if auto_route:
        try:
            from squires.mnemosyne_squires import MnemosyneSquireGuild

            guild = MnemosyneSquireGuild(
                routed_dir=(out_dir.parent / "routed_sources") if intake_dir else None,
                ledger_path=(m_path.parent / "mnemosyne_routing_ledger.json") if manifest_path else None,
            )
            mnemosyne_routing = guild.ingest_and_route(title=topic, content=plan["markdown"],
                                                       max_targets=max_routed_notebooks, push_live=push_live)
        except Exception as exc:
            mnemosyne_routing = {"ok": False, "error": f"{type(exc).__name__}: {exc}"}

    return {
        "ok": True,
        "cost_tier": "FREE",
        "topic": topic,
        "requester_knight": requester_knight,
        "target_notebook": target_notebook,
        "notebook_id": notebook["notebook_id"],
        "sources_count": len(sources),
        "fetched_count": len(fetched_map),
        "fetch_ok": fetch_ok,
        "dossier_path": str(dossier_path),
        "manifest_path": str(m_path),
        "fact_check": fact_check,
        "mnemosyne_routing": mnemosyne_routing,
        "markdown_preview": plan["markdown"][:1200],
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="research_agency_bridge", description="Camelot Global Research Agency Bridge")
    ap.add_argument("--topic", default="", help="Research topic to forage (FREE TinySearch + TinyFetch)")
    ap.add_argument("--domain-type", default=None, help="web | news | papers")
    ap.add_argument("--recency-minutes", type=int, default=None)
    ap.add_argument("--max-urls", type=int, default=5)
    ap.add_argument("--knight", default="LADY_APIS")
    ap.add_argument("--notebook", default="LADY_APIS", choices=list(RESEARCH_AGENCY_NOTEBOOKS.keys()))
    ap.add_argument("--no-auto-route", action="store_true", help="Disable Lady Mnemosyne auto-routing")
    ap.add_argument("--push-live", action="store_true", help="Push routed packets live to CloudBrain")
    args = ap.parse_args(argv)

    if args.topic:
        out = forage_and_stage(args.topic, domain_type=args.domain_type, recency_minutes=args.recency_minutes,
                               max_urls=args.max_urls, requester_knight=args.knight, target_notebook=args.notebook,
                               auto_route=not args.no_auto_route, push_live=args.push_live)
    else:
        out = global_research_config()
    print(json.dumps(out, indent=2, default=str))
    return 0 if out.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
