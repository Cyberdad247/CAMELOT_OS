#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Sweep orphaned atomic-write temp files from the Open-Notebook tissue dir.

Writers use mkstemp(prefix=".", suffix=".tmp"); killed processes orphan
them. Delegates to HybridMemoryRouter's _sweep_stale_tissue_tmp (same code
path runs at router startup). Runtime-state only (gitignored tree).

Usage: .venv\\Scripts\\python.exe scripts/sweep_tissue_tmp.py [--max-age-seconds N] [--dry-run]
"""

from __future__ import annotations

import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT / "01_KERNEL"))
sys.path.insert(0, str(REPO_ROOT))

from memory.hybrid_worldtree_architecture import _sweep_stale_tissue_tmp  # noqa: E402

OPEN_NOTEBOOK_DIR = REPO_ROOT / "03_VAULT" / "runtime_state" / "open_notebook"


def main() -> int:
    max_age = 3600.0
    if "--max-age-seconds" in sys.argv:
        max_age = float(sys.argv[sys.argv.index("--max-age-seconds") + 1])
    dry = "--dry-run" in sys.argv
    if dry:
        import time

        now = time.time()
        stale = [
            f for f in OPEN_NOTEBOOK_DIR.glob(".*.tmp")
            if f.is_file() and now - f.stat().st_mtime > max_age
        ]
        print(f"DRY-RUN: {len(stale)} stale .tmp files would be deleted")
        return 0
    deleted = _sweep_stale_tissue_tmp(OPEN_NOTEBOOK_DIR, max_age)
    print(f"Swept {deleted} stale .tmp files from {OPEN_NOTEBOOK_DIR}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
