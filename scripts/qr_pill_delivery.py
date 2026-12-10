#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Camelot-OS QR Pill Delivery CLI — Mint & Dispatch Rapid Node Onboarding Pills.

Requests a short-lived HMAC-signed Onboarding Pill from Cybertronia (:3010)
and optionally opens the 1-tap Claim Page directly on a connected Android node
via Wireless ADB (`--push-adb <serial>`).
"""

from __future__ import annotations

import argparse
import json
import ssl
import subprocess
import sys
import urllib.parse
import urllib.request
from typing import Any

DEFAULT_BASE_URL = "https://cybertronia.tailcd0c29.ts.net:3010"


def mint_pill(
    node: str = "s26-ultra",
    platform: str = "termux",
    base_url: str = DEFAULT_BASE_URL,
) -> dict[str, Any]:
    qs = urllib.parse.urlencode({"node": node, "platform": platform})
    url = f"{base_url.rstrip('/')}/api/pill/new?{qs}"
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    req = urllib.request.Request(url, headers={"Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=5, context=ctx) as resp:
        return json.loads(resp.read().decode("utf-8"))


def open_pill_on_adb(serial: str, claim_url: str) -> dict[str, Any]:
    cmd = [
        "adb", "-s", serial, "shell", "am", "start",
        "-a", "android.intent.action.VIEW",
        "-d", claim_url,
    ]
    proc = subprocess.run(cmd, capture_output=True, text=True, timeout=10, check=False)
    return {
        "ok": proc.returncode == 0,
        "returncode": proc.returncode,
        "stdout": proc.stdout.strip(),
        "stderr": proc.stderr.strip(),
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="qr_pill_delivery", description="Mint & deliver Camelot-OS QR Onboarding Pills.")
    ap.add_argument("--node", default="s26-ultra", help="Target node name (e.g. s26-ultra, moto-g, macbook)")
    ap.add_argument("--platform", choices=["termux", "linux", "windows"], default="termux")
    ap.add_argument("--base-url", default=DEFAULT_BASE_URL)
    ap.add_argument("--push-adb", default="", help="Optional ADB serial (e.g. 192.168.88.7:40689) to open claim URL")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)

    data = mint_pill(node=args.node, platform=args.platform, base_url=args.base_url)
    pill = data.get("pill", {})
    out: dict[str, Any] = {"ok": bool(data.get("ok")), "pill": pill}

    if args.push_adb and pill.get("claim_url"):
        out["adb_launch"] = open_pill_on_adb(args.push_adb, pill["claim_url"])

    if args.json:
        print(json.dumps(out, indent=2))
    else:
        print(f"[QR_PILL] {pill.get('pill_id')} -> node={pill.get('node_name')} ({pill.get('platform')})")
        print(f"  Claim URL   : {pill.get('claim_url')}")
        print(f"  1-Liner Cmd : {pill.get('install_cmd')}")
        if "adb_launch" in out:
            print(f"  ADB Launch  : ok={out['adb_launch']['ok']} ({out['adb_launch']['stdout']})")
    return 0 if out["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
