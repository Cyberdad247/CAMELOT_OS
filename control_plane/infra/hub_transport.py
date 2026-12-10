#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Tailscale Hub transport for the Cybertronia reforge pipeline.

One place for everything that moves bytes to or from the KVM563 Main Source Hub: the
`x-camelot-token` auth ladder (`CAMELOT_HUB_TOKEN` -> `MESH_BRIDGE_TOKEN` ->
`BIFROST_API_TOKEN`), the lease header, GET/JSON-POST with every failure folded to
status 0, the non-blocking liveness probe, and the offline outbox flush.

The outbox parse is native (`crates/camelot-reforge`); the reconciler owns the state
machine, this module owns the wire.
"""

from __future__ import annotations

import json
import os
import urllib.error
import urllib.request
from pathlib import Path
from typing import Any

from control_plane.infra.native_core import call_native

REPO_ROOT = Path(__file__).resolve().parents[2]
DEFAULT_HUB_BIFROST_URL = "http://100.110.180.18:3001"
DEFAULT_HUB_MESH_URL = "http://100.110.180.18:8095"


def _node_token_path() -> Path:
    """Node-local Hub credential, alongside the other `~/.camelot/` secrets."""
    home = os.environ.get("CAMELOT_HOME") or str(Path.home() / ".camelot")
    return Path(home) / "hub.token"


def _credential_token() -> str:
    """Read this node's Hub token from disk; empty when absent or unreadable.

    Env still wins, so a rotation can be exercised without rewriting the file and a
    unit that injects the token keeps working unchanged.
    """
    try:
        return _node_token_path().read_text(encoding="ascii").strip()
    except (FileNotFoundError, PermissionError, UnicodeDecodeError, IsADirectoryError):
        return ""


def auth_headers() -> dict[str, str]:
    """Build the Hub auth header set from the environment token ladder or the node file."""
    headers = {"Accept": "application/json"}
    token = (os.environ.get("CAMELOT_HUB_TOKEN") or os.environ.get("MESH_BRIDGE_TOKEN")
             or os.environ.get("BIFROST_API_TOKEN") or "").strip() or _credential_token()
    if token:
        headers["x-camelot-token"] = token
    if lease := (os.environ.get("CAMELOT_LEASE_ID") or "").strip():
        headers["X-Camelot-Lease-ID"] = lease
    return headers


def http_request(url: str, payload: dict[str, Any] | None = None, timeout_s: float = 2.0) -> tuple[int, bytes]:
    """Authenticated GET (or JSON POST); any failure folds to `(0, b"")`."""
    headers = auth_headers()
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    if data:
        headers["Content-Type"] = "application/json"
    request = urllib.request.Request(url, data=data, headers=headers, method="POST" if data else "GET")
    try:
        with urllib.request.urlopen(request, timeout=timeout_s) as response:
            return int(response.status), response.read()
    except urllib.error.HTTPError as exc:
        return int(exc.code), b""
    except Exception:
        return 0, b""


def probe_hub(
    bifrost_url: str = DEFAULT_HUB_BIFROST_URL,
    mesh_url: str = DEFAULT_HUB_MESH_URL,
    timeout_s: float = 2.0,
) -> dict[str, Any]:
    """Non-blocking Tailscale HTTP liveness probe against the KVM563 Hub."""
    bifrost_status, _ = http_request(f"{bifrost_url.rstrip('/')}/health", timeout_s=timeout_s)
    mesh_status, _ = http_request(f"{mesh_url.rstrip('/')}/health", timeout_s=timeout_s)
    return {"online": bifrost_status in (200, 401) or mesh_status in (200, 401),
            "bifrost_status": bifrost_status, "mesh_status": mesh_status,
            "bifrost_url": bifrost_url, "mesh_url": mesh_url}


def drain_offline_outbox(
    home: Path, *, mesh_url: str = DEFAULT_HUB_MESH_URL, dry_run: bool = False,
) -> dict[str, Any]:
    """Flush queued offline telemetry/crystal events to VPS Hub :8095."""
    outbox = home / "03_VAULT" / "runtime_state" / "offline_outbox.jsonl"
    lines = [ln for ln in outbox.read_text(encoding="utf-8").splitlines() if ln.strip()] if outbox.is_file() else []
    if not lines:
        return {"ok": True, "drained": 0, "remaining": 0}
    entries = call_native(REPO_ROOT, "camelot-reforge", "REFORGE_BIN", "outbox_plan", lines=lines)["entries"]
    endpoint, remaining, drained = f"{mesh_url.rstrip('/')}/api/v1/outbox/ingest", [], 0
    for entry in entries:
        if dry_run or 200 <= http_request(endpoint, entry["event"], timeout_s=3.0)[0] < 300:
            drained += 1
        else:
            remaining.append(entry["raw"])
    if not dry_run:
        tmp = outbox.with_suffix(".jsonl.tmp")
        tmp.write_text(("\n".join(remaining) + "\n") if remaining else "", encoding="utf-8")
        os.replace(tmp, outbox)
    return {"ok": len(remaining) == 0, "drained": drained, "remaining": len(remaining)}
