# SPDX-License-Identifier: MIT
"""
Pytest suite for Native Rust World Tree Watcher (notify).
"""

import subprocess
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
TARGET_DEBUG = ROOT / "target" / "debug"
BINARY_CANDIDATES = [
    TARGET_DEBUG / "worldtree-watcher-rs.exe",
    TARGET_DEBUG / "worldtree-watcher-rs",
    ROOT / "crates" / "camelot-worldtree-watcher" / "worldtree-watcher-rs.exe",
]


def _find_binary():
    for cand in BINARY_CANDIDATES:
        if cand.exists():
            return cand
    return None


def test_rust_worldtree_watcher_binary_exists():
    binary = _find_binary()
    assert binary is not None, f"Expected Rust binary in candidates: {BINARY_CANDIDATES}"


def test_rust_worldtree_watcher_selftest():
    binary = _find_binary()
    assert binary is not None, "Binary not found"
    proc = subprocess.run([str(binary), "--test"], cwd=ROOT, capture_output=True, text=True, timeout=20)
    assert proc.returncode == 0, f"Self-test failed with code {proc.returncode}: {proc.stderr}"
    assert "ALL RUST INVARIANTS SATISFIED" in proc.stdout


def test_rust_worldtree_watcher_dry_run():
    binary = _find_binary()
    assert binary is not None, "Binary not found"
    proc = subprocess.run([str(binary), "--dry-run"], cwd=ROOT, capture_output=True, text=True, timeout=20)
    assert proc.returncode == 0, f"Dry-run failed: {proc.stderr}"
    assert "Active - monitoring" in proc.stdout or "ACTIVE" in proc.stdout


def test_rust_speech_bootstrapper_binary_exists():
    candidates = [
        TARGET_DEBUG / "speech-bootstrapper-rs.exe",
        ROOT / "crates" / "camelot-worldtree-watcher" / "speech-bootstrapper-rs.exe",
    ]
    assert any(c.exists() for c in candidates), "Expected speech-bootstrapper-rs binary"


def test_rust_speech_bootstrapper_selftest():
    binary = TARGET_DEBUG / "speech-bootstrapper-rs.exe"
    if not binary.exists():
        binary = ROOT / "crates" / "camelot-worldtree-watcher" / "speech-bootstrapper-rs.exe"
    proc = subprocess.run([str(binary), "--test"], cwd=ROOT, capture_output=True, text=True, timeout=20)
    assert proc.returncode == 0, f"Self-test failed: {proc.stderr}"
    assert "TEST-BOOTSTRAPPER-RS PASS" in proc.stdout

