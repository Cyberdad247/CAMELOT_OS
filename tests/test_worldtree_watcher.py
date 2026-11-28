# SPDX-License-Identifier: MIT
"""
Pytest suite for Native Go World Tree Watcher (fsnotify).
"""

import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WATCHER_DIR = ROOT / "control_plane" / "worldtree_watcher"


def test_worldtree_watcher_binary_exists():
    binary = WATCHER_DIR / "worldtree_watcher.exe"
    assert binary.exists(), f"Expected binary at {binary}"


def test_worldtree_watcher_selftest():
    binary = WATCHER_DIR / "worldtree_watcher.exe"
    proc = subprocess.run([str(binary), "--test"], cwd=WATCHER_DIR, capture_output=True, text=True, timeout=15)
    assert proc.returncode == 0, f"Self-test failed with code {proc.returncode}: {proc.stderr}"
    assert "ALL INVARIANTS SATISFIED" in proc.stdout


def test_worldtree_watcher_dry_run():
    binary = WATCHER_DIR / "worldtree_watcher.exe"
    proc = subprocess.run([str(binary), "--dry-run"], cwd=WATCHER_DIR, capture_output=True, text=True, timeout=15)
    assert proc.returncode == 0, f"Dry-run failed: {proc.stderr}"
    assert "Actively monitoring" in proc.stdout or "Actively monitoring" in proc.stderr or "ACTIVE" in proc.stdout
