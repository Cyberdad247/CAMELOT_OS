#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Direct Termux SSH Bridge for Samsung Galaxy S26 Ultra (100.106.246.126:8022).

Provides non-interactive liveness probing, direct command dispatch over the
`s26-termux` SSH alias, and one-line Termux onboarding command generation.
Never serializes private keys or secrets.
"""

from __future__ import annotations

import argparse
import json
import socket
import subprocess
import sys
from pathlib import Path
from typing import Any

S26_TAILSCALE_IP = "100.106.246.126"
S26_SSH_PORT = 8022
S26_SSH_ALIAS = "s26-termux"
EXCALIBUR_CMD_HTTPS = "https://cybertronia.tailcd0c29.ts.net:3010"


def _read_local_pubkey() -> str:
    pub = Path.home() / ".ssh" / "id_ed25519.pub"
    if pub.is_file():
        return pub.read_text(encoding="utf-8").strip()
    return ""


def _tcp_open(host: str, port: int, timeout_s: float = 2.0) -> bool:
    try:
        with socket.create_connection((host, port), timeout=timeout_s):
            return True
    except OSError:
        return False


def probe_s26(host: str = S26_TAILSCALE_IP, port: int = S26_SSH_PORT) -> dict[str, Any]:
    """Probe S26 Ultra Termux SSH port and non-interactive key auth."""
    tcp_ok = _tcp_open(host, port, timeout_s=2.0)
    result: dict[str, Any] = {
        "host": host,
        "port": port,
        "ssh_alias": S26_SSH_ALIAS,
        "tcp_open": tcp_ok,
        "ssh_auth_ok": False,
        "remote_identity": None,
        "excalibur_cmd_url": EXCALIBUR_CMD_HTTPS,
    }
    if not tcp_ok:
        result["hint"] = (
            "Termux sshd is not listening on :8022 yet. Open Termux on S26 Ultra and run the setup command."
        )
        return result

    cmd = [
        "ssh",
        "-o", "BatchMode=yes",
        "-o", "ConnectTimeout=5",
        S26_SSH_ALIAS,
        "printf '%s@%s' \"$(whoami)\" \"$(uname -m)\"",
    ]
    try:
        proc = subprocess.run(cmd, capture_output=True, text=True, timeout=8, check=False)
        if proc.returncode == 0:
            result["ssh_auth_ok"] = True
            result["remote_identity"] = proc.stdout.strip()
        else:
            result["ssh_error"] = (proc.stderr or proc.stdout).strip()[:240]
    except Exception as exc:
        result["ssh_error"] = str(exc)
    return result


def exec_s26(remote_cmd: str, timeout_s: int = 15) -> dict[str, Any]:
    """Execute a command directly on S26 Ultra via Termux SSH."""
    cmd = [
        "ssh",
        "-o", "BatchMode=yes",
        "-o", "ConnectTimeout=5",
        S26_SSH_ALIAS,
        remote_cmd,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=timeout_s, check=False)
    return {
        "ok": proc.returncode == 0,
        "returncode": proc.returncode,
        "stdout": proc.stdout,
        "stderr": proc.stderr,
    }


def termux_one_liner() -> str:
    """Return a single copy-paste command for Termux on S26 Ultra."""
    pubkey = _read_local_pubkey()
    key_step = (
        f"mkdir -p ~/.ssh && chmod 700 ~/.ssh && "
        f"grep -Fq '{pubkey}' ~/.ssh/authorized_keys 2>/dev/null || "
        f"echo '{pubkey}' >> ~/.ssh/authorized_keys && chmod 600 ~/.ssh/authorized_keys && "
        if pubkey
        else ""
    )
    return (
        f"pkg update -y && pkg install -y openssh && "
        f"{key_step}"
        f"termux-wake-lock; pkill sshd 2>/dev/null || true; sshd && "
        f"echo \"S26 TERMUX SSH LIVE: $(whoami)@{S26_TAILSCALE_IP}:{S26_SSH_PORT}\""
    )


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        prog="s26_ssh_bridge",
        description="Direct Termux SSH bridge for Samsung Galaxy S26 Ultra.",
    )
    ap.add_argument("--probe", action="store_true", help="Probe S26 Ultra :8022 & SSH auth")
    ap.add_argument("--exec", dest="remote_cmd", default="", help="Run command on S26 via Termux SSH")
    ap.add_argument("--setup-cmd", action="store_true", help="Print one-line Termux setup command")
    ap.add_argument("--json", action="store_true", help="Emit JSON output")
    args = ap.parse_args(argv)

    if args.setup_cmd:
        cmd = termux_one_liner()
        if args.json:
            print(json.dumps({"setup_cmd": cmd}, indent=2))
        else:
            print(cmd)
        return 0

    if args.remote_cmd:
        res = exec_s26(args.remote_cmd)
        if args.json:
            print(json.dumps(res, indent=2))
        else:
            if res["stdout"]:
                print(res["stdout"], end="")
            if res["stderr"]:
                print(res["stderr"], file=sys.stderr, end="")
        return 0 if res["ok"] else 1

    res = probe_s26()
    if args.json:
        print(json.dumps(res, indent=2))
    else:
        status = "ONLINE" if res["ssh_auth_ok"] else ("TCP_OPEN_AUTH_NEEDED" if res["tcp_open"] else "SSHD_STOPPED")
        print(f"[S26_TERMUX_SSH] {status} ({res['host']}:{res['port']} via alias '{res['ssh_alias']}')")
        if res.get("remote_identity"):
            print(f"  Identity: {res['remote_identity']}")
        if res.get("hint"):
            print(f"  Hint: {res['hint']}")
    return 0 if res["ssh_auth_ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
