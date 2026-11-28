# SPDX-License-Identifier: MIT
"""
Headed Playwright Google NotebookLM Authentication & Session Capturer
====================================================================
Launches a persistent browser session pointing to:
  C:\\Users\\vizio\\.notebooklm\\profiles\\default\\browser_profile

Auto-navigates to https://notebooklm.google.com/ and if redirected to
https://notebook.google.com/trynow, automatically clicks 'Try NotebookLM'
or 'Sign in' to complete the handshake into the NotebookLM app dashboard.

Extracts live session cookies:
  - SID / __Secure-1PSID
  - __Secure-1PSIDTS / __Secure-3PSIDTS

Saves to:
  1. C:\\Users\\vizio\\.notebooklm\\profiles\\default\\storage_state.json
  2. C:\\Users\\vizio\\.notebooklm\\storage_state.json
"""

import asyncio
import json
import time
from pathlib import Path
from playwright.async_api import async_playwright

STORAGE_DEFAULT = Path.home() / ".notebooklm" / "profiles" / "default" / "storage_state.json"
STORAGE_ROOT = Path.home() / ".notebooklm" / "storage_state.json"
PROFILE = Path.home() / ".notebooklm" / "profiles" / "default" / "browser_profile"


async def main():
    STORAGE_DEFAULT.parent.mkdir(parents=True, exist_ok=True)
    STORAGE_ROOT.parent.mkdir(parents=True, exist_ok=True)

    async with async_playwright() as p:
        print(f"Launching persistent browser with profile:\n  {PROFILE}\n")
        ctx = await p.chromium.launch_persistent_context(
            str(PROFILE),
            headless=False,
            args=["--no-sandbox", "--disable-gpu"],
            slow_mo=300,
        )
        page = ctx.pages[0] if ctx.pages else await ctx.new_page()
        print("Navigating to https://notebooklm.google.com/ ...")
        await page.goto("https://notebooklm.google.com/", timeout=60000)

        print("\n" + "=" * 70)
        print("ACTION REQUIRED IN THE OPEN BROWSER WINDOW:")
        print("1. If prompted on 'Try NotebookLM' or account list, click through to your dashboard.")
        print("2. The script will also attempt to auto-click the 'Try' button if present.")
        print("3. As soon as your notebooks list loads, cookies will be captured automatically!")
        print("=" * 70 + "\n")

        deadline = time.time() + 240  # 4 minutes
        authenticated = False

        while time.time() < deadline:
            url = page.url

            # Auto-click "Try" button on trynow landing page if present
            if "trynow" in url or "about" in url:
                for selector in [
                    "a:has-text('Try NotebookLM')",
                    "button:has-text('Try NotebookLM')",
                    "a:has-text('Try now')",
                    "button:has-text('Try now')",
                    "a:has-text('Sign in')",
                    "button:has-text('Sign in')",
                    "a[href*='notebooklm']"
                ]:
                    try:
                        elem = await page.query_selector(selector)
                        if elem and await elem.is_visible():
                            print(f"  [AUTO-CLICK] Clicking '{selector}' on landing page...")
                            await elem.click()
                            await asyncio.sleep(3)
                            break
                    except Exception:
                        pass

            cookies = await ctx.cookies()
            cookie_names = {c["name"] for c in cookies}
            has_sid = "SID" in cookie_names or "__Secure-1PSID" in cookie_names
            has_psidts = "__Secure-1PSIDTS" in cookie_names or "__Secure-3PSIDTS" in cookie_names

            # Check if we are inside NotebookLM app and have session cookies
            if has_sid and (has_psidts or ("notebooklm.google.com" in url and "trynow" not in url and "accounts.google.com" not in url)):
                print(f"\n[AUTH SUCCESS] Captured required cookies: {sorted(cookie_names & {'SID', '__Secure-1PSID', '__Secure-1PSIDTS', '__Secure-3PSIDTS', 'HSID', 'SSID'})}")
                authenticated = True
                break

            await asyncio.sleep(2)
            print(f"  Waiting for NotebookLM dashboard... Current URL: {page.url[:65]}")

        if not authenticated:
            print("\n[TIMEOUT] Timed out waiting for authentication cookies.")
            await ctx.close()
            return

        print("\nWriting authenticated session to storage_state.json...")
        try:
            await page.wait_for_load_state("networkidle", timeout=8000)
        except Exception:
            pass

        await ctx.storage_state(path=str(STORAGE_DEFAULT))
        await ctx.storage_state(path=str(STORAGE_ROOT))
        sz = STORAGE_DEFAULT.stat().st_size
        print(f"Successfully saved:\n  - {STORAGE_DEFAULT} ({sz:,} bytes)\n  - {STORAGE_ROOT}")
        await ctx.close()
        print("\nBrowser closed. Authentication complete!")


if __name__ == "__main__":
    asyncio.run(main())
