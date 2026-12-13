# SPDX-License-Identifier: MIT
"""vfs/AGENTS.md roster must mirror cloudbrain_connector.KNIGHT_NOTEBOOKS.

Regression guard for roster drift (retired/rebound knight UUIDs lingering
in markdown). Regenerate with: scripts/regen_vfs_roster.py
"""

import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "01_KERNEL"))
sys.path.insert(0, str(REPO_ROOT))

from memory.cloudbrain_connector import KNIGHT_NOTEBOOKS  # noqa: E402

_ROW_RE = re.compile(r"^\|\s*\*\*(.+?)\*\*\s*\|.*\|.*\|\s*`([^`]+)`\s*\|")


def _roster_rows() -> dict[str, str]:
    text = (REPO_ROOT / "vfs" / "AGENTS.md").read_text(encoding="utf-8")
    rows: dict[str, str] = {}
    for line in text.splitlines():
        m = _ROW_RE.match(line.strip())
        if m:
            assert m.group(1) not in rows, f"duplicate roster row: {m.group(1)}"
            rows[m.group(1)] = m.group(2)
    return rows


def test_vfs_roster_matches_knight_notebooks():
    rows = _roster_rows()
    assert rows == KNIGHT_NOTEBOOKS, (
        "vfs/AGENTS.md roster drifted from KNIGHT_NOTEBOOKS; "
        "run: .venv\\Scripts\\python.exe scripts/regen_vfs_roster.py"
    )


def test_worldtree_root_present():
    rows = _roster_rows()
    root = "a0a4bfb9-e847-4c38-be39-7aee398f0795"
    assert rows.get("WORLD_TREE") == root
    assert rows.get("SIR_BORIS") == root  # rebound from retired f7707daa
