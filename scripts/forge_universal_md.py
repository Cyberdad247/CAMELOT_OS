#!/usr/bin/env python3
"""Forge platform-specific instruction adapters from the canonical UNIVERSAL.md.

Usage:
    python scripts/forge_universal_md.py [--check]

Reads UNIVERSAL.md at repo root and regenerates the platform-specific rule files
under .cursor/rules/, .windsurf/rules/, and .kiro/steering/. With --check, verifies
that the generated files are up to date (exit 1 if drift) without writing.
"""
from __future__ import annotations

import argparse
import hashlib
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "UNIVERSAL.md"

ADAPTERS = {
    ".cursor/rules/camelot_universal.mdc": (
        "---\n"
        "description: CAMELOT-OS universal coding-platform instructions (generated from UNIVERSAL.md)\n"
        "globs: **/*\n"
        "alwaysApply: true\n"
        "---\n\n"
        "{body}\n"
    ),
    ".windsurf/rules/camelot_universal.md": "{body}\n",
    ".kiro/steering/camelot_universal.md": "---\ninclusion: always\n---\n\n{body}\n",
    ".agents/rules/universal.md": "{body}\n",
    ".gemini/antigravity/workflows/camelot_universal.md": "{body}\n",
    ".warp/rules/camelot_universal.md": "{body}\n",
}


def render(body: str, template: str) -> str:
    return template.format(body=body.rstrip() + "\n")


def main() -> int:
    if not SOURCE.exists():
        print(f"source missing: {SOURCE}", file=sys.stderr)
        return 2
    body = SOURCE.read_text(encoding="utf-8")
    check = "--check" in sys.argv
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true")
    args = parser.parse_args()

    drift = False
    for rel, template in ADAPTERS.items():
        target = ROOT / rel
        expected = render(body, template)
        if args.check:
            actual = target.read_text(encoding="utf-8") if target.exists() else None
            if actual != expected:
                drift = True
                print(f"DRIFT: {rel}")
        else:
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_text(expected, encoding="utf-8")
            print(f"Forged: {rel}")

    if args.check:
        if drift:
            print("Universal adapters out of date. Run: python scripts/forge_universal_md.py")
            return 1
        print("All universal adapters in sync.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
