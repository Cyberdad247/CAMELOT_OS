#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Camelot-OS Hermes Edge Hardware & Tailscale Mesh MCP Server (Stdio JSON-RPC 2.0).

Zero-dependency stdio MCP server designed to run natively inside Hermes (`v0.21.3+`)
on KVM563 (`vps-camelot-hub`) or Cybertronia with <15 MB RAM (honoring Global Law 3).

The security invariants (Tailscale CGNAT guard, action allowlist, SIR_GHOST secret
scan), the MCP tool catalog and the JSON-RPC envelope are native in
`crates/camelot-edge-mcp`; Python keeps the socket probes, `tailscale status`, the
JSONL audit trail and the stdio loop. Every hardware/edge actuation still writes a
receipt to `03_VAULT/runtime_state/hermes_edge_audit.jsonl`.
"""

from __future__ import annotations

import datetime as dt
import json
import os
import socket
import subprocess
import sys
from pathlib import Path
from typing import Any

from control_plane.infra.native_core import call_native

REPO_ROOT = Path(__file__).resolve().parents[2]
S26_TAILSCALE_IP = os.environ.get("EXCALIBUR_S26_TAILSCALE_IP", "100.106.246.126")
CYBERTRONIA_TAILSCALE_IP = os.environ.get("CYBERTRONIA_TAILSCALE_IP", "100.118.224.52")
VPS_TAILSCALE_IP = os.environ.get("VPS_TAILSCALE_IP", "100.110.180.18")


def _core(op: str, **payload: Any) -> dict[str, Any]:
    """Run one native edge-mcp operation over the stdin/stdout contract."""
    return call_native(REPO_ROOT, "camelot-edge-mcp", "EDGE_MCP_BIN", op, **payload)


def _audit_path() -> Path:
    root = Path(os.environ.get("CAMELOT_OS_HOME") or REPO_ROOT)
    return root / "03_VAULT" / "runtime_state" / "hermes_edge_audit.jsonl"


def is_tailscale_ip(host: str) -> bool:
    return bool(_core("tailnet_guard", host=str(host))["tailscale"])


def _tcp_probe(host: str, port: int, timeout: float = 2.0) -> dict[str, Any]:
    guard = _core("guard_probe", host=str(host), port=int(port))
    if not guard["tailnet"]:
        return {"ok": False, "blocked_by": "TAILNET_GUARD", "reason": guard["reason"]}
    if not guard["allowed"]:
        return {"ok": False, "error": guard["error"]}
    try:
        with socket.create_connection((host, int(port)), timeout=timeout):
            return {"ok": True, "host": host, "port": int(port), "tcp_open": True}
    except Exception as exc:
        return {"ok": True, "host": host, "port": int(port), "tcp_open": False, "detail": str(exc)}


def tool_edge_fleet_status() -> dict[str, Any]:
    try:
        proc = subprocess.run(["tailscale", "status", "--json"], capture_output=True, text=True,
                              encoding="utf-8", errors="replace", timeout=6)
        if proc.returncode != 0:
            return {"ok": False, "error": proc.stderr.strip() or f"exit {proc.returncode}"}
        return _core("fleet_summary", data=json.loads(proc.stdout))
    except Exception as exc:
        return {"ok": False, "error": f"{type(exc).__name__}: {exc}"}


def tool_edge_s26_status() -> dict[str, Any]:
    ssh_probe = _tcp_probe(S26_TAILSCALE_IP, 8022, timeout=2.0)
    sidecar_probe = _tcp_probe(S26_TAILSCALE_IP, 8765, timeout=2.0)
    ready = bool(ssh_probe.get("tcp_open"))
    return {
        "ok": True,
        "device": "vashawns-s26-ultra (SM-S948U)",
        "tailscale_ip": S26_TAILSCALE_IP,
        "termux_ssh_8022": ssh_probe.get("tcp_open", False),
        "termux_sidecar_8765": sidecar_probe.get("tcp_open", False),
        "remote_actuation_ready": ready,
        "remediation": None if ready else "Run `bash /sdcard/Download/s26_termux_bootstrap.sh` in Termux on S26 Ultra.",
    }


def tool_edge_dispatch_action(target_host: str, action: str, note: str = "") -> dict[str, Any]:
    guard = _core("guard_action", host=str(target_host), action=str(action), note=str(note))
    if not guard["ok"]:
        return guard

    probe = _tcp_probe(target_host, 8022 if target_host == S26_TAILSCALE_IP else 3010, timeout=2.0)
    receipt = {
        "timestamp_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "actor": "HERMES_PRIME",
        "target_host": target_host,
        "action": action,
        "note": note[:200],
        "reachable": bool(probe.get("tcp_open")),
    }
    try:
        audit = _audit_path()
        audit.parent.mkdir(parents=True, exist_ok=True)
        with audit.open("a", encoding="utf-8") as handle:
            handle.write(json.dumps(receipt, sort_keys=True) + "\n")
    except Exception:
        pass
    return {"ok": True, "receipt": receipt, "probe": probe}


def handle_jsonrpc(req: dict[str, Any]) -> dict[str, Any] | None:
    plan = _core("dispatch", request=req)
    if plan["kind"] == "silent":
        return None
    if plan["kind"] == "response":
        return plan["response"]

    arguments = plan["arguments"]
    if plan["name"] == "edge_fleet_status":
        result = tool_edge_fleet_status()
    elif plan["name"] == "edge_probe_device":
        result = _tcp_probe(str(arguments.get("host", "")), int(arguments.get("port", 0)))
    elif plan["name"] == "edge_s26_status":
        result = tool_edge_s26_status()
    else:
        result = tool_edge_dispatch_action(
            str(arguments.get("target_host", "")), str(arguments.get("action", "")),
            str(arguments.get("note", "")))
    return _core("wrap_result", call_id=plan.get("call_id"), text=json.dumps(result, indent=2))["response"]


def main() -> int:
    if "--self-test" in sys.argv:
        print(json.dumps(_core("server"), indent=2))
        return 0
    for line in sys.stdin:
        line = line.strip()
        if not line:
            continue
        try:
            request = json.loads(line)
        except Exception:
            continue
        response = handle_jsonrpc(request)
        if response is not None:
            sys.stdout.write(json.dumps(response) + "\n")
            sys.stdout.flush()
    return 0


if __name__ == "__main__":
    sys.exit(main())
