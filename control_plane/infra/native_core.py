#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Shared resolver for the native (Rust) cores the Python shims shell out to.

Every helper binary is published to `target/{release,debug}`. A binary is only
trusted while it is at least as new as its crate sources; otherwise this module
runs `cargo build -p <crate>` once. Without that check a stale debug binary
keeps serving an older stdin/stdout contract and the shim dies with a confusing
`unknown op` instead of a build error.
"""

from __future__ import annotations

import json
import os
import shutil
import subprocess
from pathlib import Path
from typing import Any


def newest_source_mtime(crate_dir: Path) -> float:
    """Return the newest mtime across a crate manifest and its Rust sources."""
    newest = 0.0
    candidates = [crate_dir / "Cargo.toml"]
    src = crate_dir / "src"
    if src.is_dir():
        candidates.extend(src.rglob("*.rs"))
    for path in candidates:
        try:
            newest = max(newest, path.stat().st_mtime)
        except OSError:
            continue
    return newest


def _is_fresh(binary: Path, newest_source: float) -> bool:
    try:
        return binary.stat().st_mtime >= newest_source
    except OSError:
        return False


def call_native(repo_root: Path, crate: str, env_var: str, op: str, **payload: Any) -> dict[str, Any]:
    """Run one native crate operation over its JSON stdin/stdout contract."""
    proc = subprocess.run(
        [str(resolve_native(repo_root, crate, env_var))],
        input=json.dumps({"op": op, **payload}), capture_output=True, text=True,
        encoding="utf-8", errors="replace")
    if proc.returncode != 0 or not proc.stdout.strip():
        raise RuntimeError(f"{crate} core {op} failed (rc={proc.returncode}): {proc.stderr.strip()}")
    return json.loads(proc.stdout)


def resolve_native(repo_root: Path, crate: str, env_var: str) -> Path:
    """Return a built binary for `crate`, rebuilding the debug profile when stale."""
    override = os.environ.get(env_var, "").strip()
    if override:
        return Path(override)
    binary_name = f"{crate}.exe" if os.name == "nt" else crate
    candidates = [repo_root / "target" / profile / binary_name for profile in ("release", "debug")]
    newest_source = newest_source_mtime(repo_root / "crates" / crate)
    for candidate in candidates:
        if candidate.exists() and _is_fresh(candidate, newest_source):
            return candidate
    cargo = shutil.which("cargo")
    if not cargo:
        for candidate in candidates:
            if candidate.exists():
                return candidate  # stale but usable beats refusing to run
        raise RuntimeError(
            f"{crate} is not built and cargo is unavailable; run `cargo build -p {crate}` or set {env_var}"
        )
    subprocess.run([cargo, "build", "-q", "-p", crate], cwd=repo_root, check=True)
    binary = repo_root / "target" / "debug" / binary_name
    if not binary.exists():
        raise RuntimeError(f"cargo build produced no binary at {binary}")
    return binary
