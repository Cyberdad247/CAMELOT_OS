#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Camelot-OS Deterministic Anti-Slop UI/UX Linter (0 LLM Tokens, Global Law 3 Compliant).

Assimilated from: anti-slop, oil-ui, scroll-craft, and logo-design-skill (https://youtu.be/s1tQjSXNCOU).
Audits TSX/JSX/HTML/CSS/SVG files for:
  1. Cliché AI copy ("Revolutionize your workflow", "Unlock the power of", "Lorem ipsum", etc.)
  2. Generic AI SaaS template gradients (purple/pink/indigo slop gradients)
  3. Inline <svg> missing explicit `viewBox` geometry attribute (logo-design-skill)
  4. <img> tags missing `alt` attribute (accessibility / CLS)
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from pathlib import Path
from typing import Any

SCAN_EXTS = frozenset({".tsx", ".jsx", ".html", ".css", ".svg"})
IGNORE_DIRS = frozenset({"node_modules", "dist", ".next", "build", "out", ".turbo", ".git", "coverage"})

_SLOP_COPY_RE = re.compile(
    r"(revolutionize your workflow|unlock the power of|seamless experience|elevate your\s+\w+|lorem ipsum|game[- ]changing\s+ai)",
    re.IGNORECASE,
)
_SLOP_GRADIENT_RE = re.compile(
    r"(from-(?:purple|indigo|violet)-[456]00\s+(?:via-(?:purple|pink|fuchsia)-[456]00\s+)?to-(?:pink|fuchsia|purple)-[456]00)",
    re.IGNORECASE,
)
_SVG_OPEN_RE = re.compile(r"<svg\b([^>]*)>", re.IGNORECASE)
_IMG_OPEN_RE = re.compile(r"<img\b([^>]*)>", re.IGNORECASE)


def audit_text(text: str, rel_path: str) -> list[dict[str, Any]]:
    findings: list[dict[str, Any]] = []
    for idx, line in enumerate(text.splitlines(), start=1):
        m_copy = _SLOP_COPY_RE.search(line)
        if m_copy:
            findings.append(
                {
                    "file": rel_path,
                    "line": idx,
                    "rule": "ANTI_SLOP_COPY",
                    "severity": "error",
                    "match": m_copy.group(0),
                    "message": "Generic AI cliché copy detected — replace with concrete technical/brand copy.",
                }
            )
        m_grad = _SLOP_GRADIENT_RE.search(line)
        if m_grad:
            findings.append(
                {
                    "file": rel_path,
                    "line": idx,
                    "rule": "ANTI_SLOP_GRADIENT",
                    "severity": "error",
                    "match": m_grad.group(0),
                    "message": "Banned generic purple/pink AI gradient — use Luxora Gold #D4AF37 / Obsidian tokens.",
                }
            )
        for m_svg in _SVG_OPEN_RE.finditer(line):
            attrs = m_svg.group(1)
            if "viewbox=" not in attrs.lower():
                findings.append(
                    {
                        "file": rel_path,
                        "line": idx,
                        "rule": "LOGO_SVG_VIEWBOX",
                        "severity": "warn",
                        "match": "<svg>",
                        "message": "Inline <svg> missing explicit viewBox geometry attribute (logo-design-skill).",
                    }
                )
        for m_img in _IMG_OPEN_RE.finditer(line):
            attrs = m_img.group(1)
            if "alt=" not in attrs.lower():
                findings.append(
                    {
                        "file": rel_path,
                        "line": idx,
                        "rule": "A11Y_IMG_ALT",
                        "severity": "warn",
                        "match": "<img>",
                        "message": "<img> tag missing alt attribute.",
                    }
                )
    return findings


def scan_paths(paths: list[Path]) -> dict[str, Any]:
    files_scanned = 0
    all_findings: list[dict[str, Any]] = []

    for base in paths:
        if base.is_file():
            targets = [base]
        elif base.is_dir():
            targets = [
                p
                for p in base.rglob("*")
                if p.is_file()
                and p.suffix.lower() in SCAN_EXTS
                and not any(part in IGNORE_DIRS for part in p.parts)
            ]
        else:
            continue

        for fpath in targets:
            files_scanned += 1
            try:
                content = fpath.read_text(encoding="utf-8", errors="replace")
            except Exception:
                continue
            all_findings.extend(audit_text(content, str(fpath)))

    errors = sum(1 for f in all_findings if f["severity"] == "error")
    warnings = sum(1 for f in all_findings if f["severity"] == "warn")
    repo_root = Path(__file__).resolve().parents[1]
    design_md_present = (repo_root / "DESIGN.md").exists()
    return {
        "ok": errors == 0 and design_md_present,
        "design_md_present": design_md_present,
        "files_scanned": files_scanned,
        "error_count": errors,
        "warning_count": warnings,
        "findings": all_findings[:100],
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="check_ui_antislop", description="Camelot-OS Anti-Slop UI Linter")
    ap.add_argument("paths", nargs="*", default=["apps/excalibur-s26-orb", "apps/excalibur-cmd-1/src"])
    ap.add_argument("--strict", action="store_true", help="Exit non-zero if any error-level slop finding exists")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)

    result = scan_paths([Path(p) for p in args.paths])
    print(json.dumps(result, indent=2))
    if args.strict and not result["ok"]:
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
