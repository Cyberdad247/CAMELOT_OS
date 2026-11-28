#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""
Inject Google Cookies into NotebookLM Storage State
===================================================
Converts a raw Cookie string (from Chrome DevTools -> Network tab -> Cookie header)
or individual SID / __Secure-1PSIDTS values into valid Playwright storage_state.json.

Saves to:
  - C:\\Users\\vizio\\.notebooklm\\profiles\\default\\storage_state.json
  - C:\\Users\\vizio\\.notebooklm\\storage_state.json
"""

import argparse
import json
import sys
import time
from pathlib import Path

STORAGE_DEFAULT = Path.home() / ".notebooklm" / "profiles" / "default" / "storage_state.json"
STORAGE_ROOT = Path.home() / ".notebooklm" / "storage_state.json"


def parse_cookie_header(cookie_str: str) -> list[dict]:
    cookies = []
    expires = int(time.time()) + 30 * 86400  # 30 days ahead

    parts = [p.strip() for p in cookie_str.split(";") if p.strip()]
    for p in parts:
        if "=" not in p:
            continue
        k, v = p.split("=", 1)
        k = k.strip()
        v = v.strip()
        if not k:
            continue

        is_secure = k.startswith("__Secure-") or k.startswith("__Host-") or k in ("SID", "HSID", "SSID", "SAPISID")
        is_http_only = k in ("SID", "HSID", "SSID", "__Secure-1PSID", "__Secure-3PSID", "__Secure-1PSIDTS", "__Secure-3PSIDTS")

        cookies.append({
            "name": k,
            "value": v,
            "domain": ".google.com",
            "path": "/",
            "expires": expires,
            "httpOnly": is_http_only,
            "secure": is_secure,
            "sameSite": "None" if is_secure else "Lax"
        })
    return cookies


def inject_and_save(cookie_str: str) -> bool:
    cookies = parse_cookie_header(cookie_str)
    names = {c["name"] for c in cookies}
    print(f"Parsed {len(cookies)} cookies: {sorted(names)}")

    if "SID" not in names and "__Secure-1PSID" not in names:
        print("WARNING: Neither 'SID' nor '__Secure-1PSID' found in provided string.")
    if "__Secure-1PSIDTS" not in names and "__Secure-3PSIDTS" not in names:
        print("WARNING: Neither '__Secure-1PSIDTS' nor '__Secure-3PSIDTS' found in provided string.")

    state = {
        "cookies": cookies,
        "origins": [
            {
                "origin": "https://notebooklm.google.com",
                "localStorage": []
            }
        ]
    }

    STORAGE_DEFAULT.parent.mkdir(parents=True, exist_ok=True)
    STORAGE_ROOT.parent.mkdir(parents=True, exist_ok=True)

    with open(STORAGE_DEFAULT, "w", encoding="utf-8") as f:
        json.dump(state, f, indent=2)
    with open(STORAGE_ROOT, "w", encoding="utf-8") as f:
        json.dump(state, f, indent=2)

    print(f"Successfully wrote {len(cookies)} cookies to:\n  - {STORAGE_DEFAULT}\n  - {STORAGE_ROOT}")
    return True


if __name__ == "__main__":
    if len(sys.argv) > 1:
        raw = " ".join(sys.argv[1:])
        inject_and_save(raw)
    else:
        print("Usage: python scripts/inject_cookies_from_header.py \"<RAW_COOKIE_STRING>\"")
