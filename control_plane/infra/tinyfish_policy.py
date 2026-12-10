#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Native-backed policy decisions for the Camelot-OS TinyFish adapter.

SIR_GHOST privacy guard, `output_schema` pre-validation, HTTP error classification,
metered budget arithmetic, the adapter telemetry document and the untrusted-web
sanitizer all come from `crates/camelot-tinyfish`. This module is the only place the
adapter shells out to that core; the tier calls stay in `tinyfish_adapter` because
they need the `tinyfish` SDK and the network.
"""

from __future__ import annotations

import datetime as dt
import json
import os
import subprocess
import sys
from pathlib import Path
from typing import Any

from control_plane.infra.native_core import resolve_native

REPO_ROOT = Path(__file__).resolve().parents[2]
QUOTA_STATE_PATH = REPO_ROOT / "03_VAULT" / "runtime_state" / "tinyfish_quota.json"

DEFAULT_SYNC_TIMEOUT_S = 120
DEFAULT_MAX_STEPS = 8
DEFAULT_MAX_DAILY_AGENT_STEPS = int(os.environ.get("CAMELOT_TINYFISH_MAX_DAILY_AGENT_STEPS", "50"))
MAX_FETCH_BATCH_URLS = 10


def resolve_binary() -> Path:
    """Locate the native TinyFish core, rebuilding it when its sources changed."""
    return resolve_native(REPO_ROOT, "camelot-tinyfish", "TINYFISH_CORE_BIN")


def _core(op: str, **payload: Any) -> dict[str, Any]:
    """Run one native decision over the stdin/stdout JSON contract."""
    proc = subprocess.run([str(resolve_binary())], input=json.dumps({"op": op, **payload}),
                          capture_output=True, text=True, encoding="utf-8", errors="replace")
    if proc.returncode != 0 or not proc.stdout.strip():
        raise RuntimeError(f"tinyfish core {op} failed (rc={proc.returncode}): {proc.stderr.strip()}")
    return json.loads(proc.stdout)


def has_api_key() -> bool:
    """Presence-only credential check: never returns or logs the value itself."""
    if os.environ.get("TINYFISH_API_KEY", "").strip():
        return True
    if sys.platform == "win32":
        try:
            import winreg

            with winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Environment") as k:
                val, _ = winreg.QueryValueEx(k, "TINYFISH_API_KEY")
                if str(val).strip():
                    os.environ["TINYFISH_API_KEY"] = str(val).strip()
                    return True
        except Exception:
            pass
    return False


def guard_blocked(probe: str) -> bool:
    """True when the text carries credential keywords and must not leave the node."""
    return bool(_core("guard", text=probe)["blocked"])


def sanitize_untrusted_web(text: str) -> str:
    """Neutralize injected Camelot runic/system directives inside untrusted web content."""
    return _core("sanitize", text=text)["text"] if text else ""


def sanitize_payload(obj: Any) -> Any:
    """Sanitize every string in a JSON-shaped payload, preserving the shape."""
    return _core("sanitize_payload", payload=obj)["payload"]


def validate_output_schema(schema: dict[str, Any]) -> tuple[bool, str | None]:
    """Pre-validate TinyFish output_schema locally before making a metered TinyAgent call."""
    if not isinstance(schema, dict):
        return False, "output_schema must be a JSON object"
    encoded_bytes = len(json.dumps(schema, ensure_ascii=False).encode("utf-8"))
    result = _core("validate_schema", schema=schema, encoded_bytes=encoded_bytes)
    return bool(result["ok"]), result.get("error")


def classify_api_error(exc: Exception) -> dict[str, Any]:
    """Classify TinyFish HTTP 429 (rate limit) / 402 (wallet depleted) errors cleanly."""
    return _core("classify_error", message=f"{type(exc).__name__}: {exc}")


def _today_utc() -> str:
    return dt.datetime.now(dt.timezone.utc).strftime("%Y-%m-%d")


def _load_quota_state(quota_path: Path | None = None) -> dict[str, Any]:
    path, today = quota_path or QUOTA_STATE_PATH, _today_utc()
    state: dict[str, Any] = {"date_utc": today, "search_calls": 0, "fetch_urls": 0,
                             "agent_steps_reserved": 0, "max_daily_agent_steps": DEFAULT_MAX_DAILY_AGENT_STEPS}
    try:
        loaded = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        if isinstance(loaded, dict) and loaded.get("date_utc") == today:
            state.update(loaded)
    except Exception:
        pass
    return state


def _save_quota_state(state: dict[str, Any], quota_path: Path | None = None) -> None:
    path = quota_path or QUOTA_STATE_PATH
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(state, indent=2), encoding="utf-8")


def check_and_reserve_agent_budget(
    requested_steps: int, *, max_daily_steps: int | None = None, quota_path: Path | None = None
) -> tuple[bool, dict[str, Any]]:
    """Enforce the daily metered TinyAgent step ceiling before incurring wallet spend."""
    result = _core("reserve_budget", state=_load_quota_state(quota_path), requested_steps=int(requested_steps),
                   max_daily_steps=max_daily_steps)
    if result["ok"]:
        _save_quota_state(result["state"], quota_path)
    return bool(result["ok"]), result["state"]


def record_free_usage(*, search_delta: int = 0, fetch_url_delta: int = 0,
                      quota_path: Path | None = None) -> dict[str, Any]:
    """Add free-tier search/fetch counters to the quota state."""
    result = _core("record_free", state=_load_quota_state(quota_path), search_delta=search_delta,
                   fetch_url_delta=fetch_url_delta)
    _save_quota_state(result["state"], quota_path)
    return result["state"]


def adapter_status() -> dict[str, Any]:
    """Adapter telemetry: presence flags only, never credential values."""
    sdk_available, sdk_version = False, None
    try:
        import tinyfish  # type: ignore

        sdk_available, sdk_version = True, getattr(tinyfish, "__version__", "installed")
    except Exception:
        pass
    return _core("status", sdk_available=sdk_available, sdk_version=sdk_version, key_present=has_api_key())
