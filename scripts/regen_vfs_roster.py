#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Regenerate the Sovereign Knight Roster table in vfs/AGENTS.md.

Source of truth: 01_KERNEL/memory/cloudbrain_connector.KNIGHT_NOTEBOOKS
(knight -> CloudBrain notebook UUID). The markdown table previously
hand-maintained its own UUIDs and drifted (retired/rebound knights kept
pointing at dead notebooks). This script rewrites the table between the
GENERATED ROSTER markers; Domain/Model columns are preserved from the
existing table where present, else derived from connector comments /
NOTEBOOK_DOMAIN_TAGS. tests/test_vfs_roster_parity.py fails on drift.

Usage: .venv\\Scripts\\python.exe scripts/regen_vfs_roster.py [--check]
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "01_KERNEL"))
sys.path.insert(0, str(REPO_ROOT))

from memory.cloudbrain_connector import KNIGHT_NOTEBOOKS, NOTEBOOK_DOMAIN_TAGS  # noqa: E402

AGENTS_MD = REPO_ROOT / "vfs" / "AGENTS.md"
CONNECTOR_SRC = REPO_ROOT / "01_KERNEL" / "memory" / "cloudbrain_connector.py"
BEGIN = "<!-- BEGIN GENERATED ROSTER (scripts/regen_vfs_roster.py - do not hand-edit) -->"
END = "<!-- END GENERATED ROSTER -->"

_ROW_RE = re.compile(r"^\|\s*\*\*(.+?)\*\*\s*\|\s*(.+?)\s*\|\s*(.+?)\s*\|\s*`([^`]+)`\s*\|")
_COMMENT_RE = re.compile(r'^\s*"([^"]+)":\s*"[^"]+",\s*#\s*(.+?)\s*$')


def _existing_rows(text: str) -> tuple[list[str], dict[str, tuple[str, str]]]:
    order: list[str] = []
    rows: dict[str, tuple[str, str]] = {}
    for line in text.splitlines():
        m = _ROW_RE.match(line.strip())
        if m:
            kid, domain, model = m.group(1), m.group(2), m.group(3)
            order.append(kid)
            rows[kid] = (domain, model)
    return order, rows


def _connector_comments() -> dict[str, str]:
    comments: dict[str, str] = {}
    for line in CONNECTOR_SRC.read_text(encoding="utf-8").splitlines():
        m = _COMMENT_RE.match(line)
        if m:
            comments[m.group(1)] = m.group(2)
    return comments


def render_table(old_order: list[str], old_rows: dict[str, tuple[str, str]]) -> str:
    comments = _connector_comments()
    keys = [k for k in old_order if k in KNIGHT_NOTEBOOKS]
    keys += [k for k in KNIGHT_NOTEBOOKS if k not in keys]
    lines = [
        BEGIN,
        "| Knight ID | Domain / Core Specialization | Primary Model / Substrate | CloudBrain Node UUID |",
        "| :--- | :--- | :--- | :--- |",
    ]
    for kid in keys:
        if kid in old_rows:
            domain, model = old_rows[kid]
        else:
            tags = NOTEBOOK_DOMAIN_TAGS.get(kid)
            domain = comments.get(kid) or (", ".join(tags[:4]) if tags else "WorldTree-tethered CloudBrain node")
            model = "NotebookLM CloudBrain"
        domain = domain.replace("|", "/").strip()
        model = model.replace("|", "/").strip()
        lines.append(f"| **{kid}** | {domain} | {model} | `{KNIGHT_NOTEBOOKS[kid]}` |")
    lines.append(END)
    return "\n".join(lines)


def regenerate(text: str) -> str:
    old_order, old_rows = _existing_rows(text)
    table = render_table(old_order, old_rows)
    if BEGIN in text and END in text:
        start = text.index(BEGIN)
        end = text.index(END) + len(END)
        return text[:start] + table + text[end:]
    # First run: replace the contiguous roster table (header row to last row).
    lines = text.splitlines()
    start = next(i for i, ln in enumerate(lines) if ln.strip().startswith("| Knight ID"))
    end = start
    while end + 1 < len(lines) and lines[end + 1].strip().startswith("|"):
        end += 1
    return "\n".join(lines[:start] + table.splitlines() + lines[end + 1 :]) + "\n"


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    check_only = "--check" in sys.argv
    original = AGENTS_MD.read_text(encoding="utf-8")
    updated = regenerate(original)
    if updated == original:
        print(f"vfs/AGENTS.md roster in sync ({len(KNIGHT_NOTEBOOKS)} knights)")
        return 0
    if check_only:
        print("vfs/AGENTS.md roster DRIFTED from KNIGHT_NOTEBOOKS - run scripts/regen_vfs_roster.py")
        return 1
    AGENTS_MD.write_text(updated, encoding="utf-8")
    print(f"Regenerated vfs/AGENTS.md roster from KNIGHT_NOTEBOOKS ({len(KNIGHT_NOTEBOOKS)} knights)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
