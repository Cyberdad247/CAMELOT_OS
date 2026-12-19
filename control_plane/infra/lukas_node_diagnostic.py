#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Lukas Ω — Cybertronia Node Lead Knight Boot Diagnostic & Architecture Diff.

Runs during universal ``//boot``: posts every Round Table Knight, snapshots the
Cybertronia directory architecture and diffs this boot against the previous one.

Pantheon parsing, tissue resolution, post evaluation, caller detection, the
architecture SHA-256, the boot-over-boot diff, the report and the summary line are
native in ``crates/camelot-node-diagnostic``; Python keeps the filesystem scan, the
socket probes, artifact rotation and the CLI.
"""

from __future__ import annotations

import argparse
import json
import os
import socket
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from control_plane.infra.native_core import call_native

REPO_ROOT = Path(__file__).resolve().parents[2]
LATEST_ARTIFACT_REL = Path("03_VAULT") / "runtime_state" / "cybertronia_lukas_diagnostic_latest.json"
PREV_ARTIFACT_REL = Path("03_VAULT") / "runtime_state" / "cybertronia_lukas_diagnostic_prev.json"
_SELF_ARTIFACT_NAMES = frozenset({LATEST_ARTIFACT_REL.name, PREV_ARTIFACT_REL.name,
                                  f"{LATEST_ARTIFACT_REL.name}.tmp", f"{PREV_ARTIFACT_REL.name}.tmp"})
_EXCLUDED_DIRS = frozenset({".git", "node_modules", ".venv", ".venv_camelot", "target", "__pycache__",
                            ".next", ".turbo", ".worktrees", ".camelot", "dist", "build",
                            ".pytest_cache", ".mypy_cache", ".ruff_cache",
                            # graft/ is a git-ignored local cache (467MB+ churn per
                            # build); counting it made every boot read as drift.
                            "graft"})
_GOVERNANCE_ANCHORS = ("AGENTS.md", "GEMINI.md", ".agent/AGENTS.md", "bin/awaken.py",
                       "PROVENANCE_LEDGER.md", "control_plane/infra/boot_sequence.py",
                       "control_plane/infra/lukas_node_diagnostic.py")
_CALLER_ENV_KEYS = ("CAMELOT_CALLER_AGENT", "CAMELOT_ACTIVE_KNIGHT", "CLAUDECODE", "CODEX_HOME",
                    "CODEX_SANDBOX", "ANTIGRAVITY_CLI", "AGY_SESSION")
_KNIGHT_PORT_POSTS: dict[str, tuple[str, int]] = {
    "CLIProxyAPI": ("127.0.0.1", 8080), "Edge_PWA": ("127.0.0.1", 3000),
    "Excalibur_CMD": ("127.0.0.1", 3010), "Morgana_Bridge": ("127.0.0.1", 8001),
    "Bifrost_Sidecar": ("127.0.0.1", 8011), "Kitten_TTS": ("127.0.0.1", 8300),
    "SIR_OCTAVIAN": ("127.0.0.1", 8400), "OmniRoute": ("127.0.0.1", 20128),
    "OpenCodex": ("127.0.0.1", 10100),
}


def _core(op: str, **payload: Any) -> dict[str, Any]:
    """Run one native node-diagnostic operation over the stdin/stdout contract."""
    return call_native(REPO_ROOT, "camelot-node-diagnostic", "NODE_DIAGNOSTIC_BIN", op, **payload)


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _probe_local_port(host: str, port: int, timeout: float = 0.25) -> bool:
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.settimeout(timeout)
            return sock.connect_ex((host, port)) == 0
    except OSError:
        return False


def verify_knight_posts(home: Path) -> dict[str, Any]:
    """Verify all Round Table Knights are posted at their Cybertronia positions."""
    pantheon = home / ".agent" / "AGENTS.md"
    text = pantheon.read_text(encoding="utf-8", errors="replace") if pantheon.is_file() else ""
    knights = _core("parse_pantheon", text=text)["knights"]
    tissue_dir = home / "03_VAULT" / "runtime_state" / "open_notebook"
    cartridge_dir = home / "03_VAULT" / "training" / "configs" / "cartridges"
    available = sorted(p.name for p in tissue_dir.iterdir() if p.is_file()) if tissue_dir.exists() else []
    tissues = _core("resolve_tissues", knights=knights, available=available)["tissues"]
    port_status = {name: _probe_local_port(host, port) for name, (host, port) in _KNIGHT_PORT_POSTS.items()}
    tissue_files = len(list(tissue_dir.glob("*tissue*.json"))) if tissue_dir.exists() else 0
    cartridges = len(list(cartridge_dir.glob("*.yaml"))) if cartridge_dir.exists() else 0
    return _core("evaluate_posts", knights=knights, tissues=tissues, ports=port_status,
                 tissue_files=tissue_files, cartridges=cartridges)


def snapshot_cybertronia_architecture(home: Path, *, max_depth: int = 2) -> dict[str, Any]:
    """Capture a fast, deterministic depth-bounded snapshot of Cybertronia."""
    directories: dict[str, dict[str, int]] = {}
    top_level_dirs: list[str] = []
    queue: list[tuple[Path, str, int]] = [(home, "", 0)]
    while queue:
        current, rel_prefix, depth = queue.pop(0)
        try:
            entries = list(os.scandir(current))
        except OSError:
            continue
        stats = {"files": 0, "subdirs": 0, "bytes": 0}
        for entry in entries:
            try:
                if entry.is_dir(follow_symlinks=False):
                    if entry.name in _EXCLUDED_DIRS:
                        continue
                    stats["subdirs"] += 1
                    child_rel = f"{rel_prefix}/{entry.name}" if rel_prefix else entry.name
                    if depth == 0:
                        top_level_dirs.append(entry.name)
                    if depth < max_depth:
                        queue.append((Path(entry.path), child_rel, depth + 1))
                elif entry.is_file(follow_symlinks=False):
                    if entry.name in _SELF_ARTIFACT_NAMES:
                        continue
                    stats["files"] += 1
                    stats["bytes"] += entry.stat(follow_symlinks=False).st_size
            except OSError:
                continue
        directories[rel_prefix or "."] = stats
    top_level_dirs.sort()
    ordered = dict(sorted(directories.items()))
    return {
        "root": str(home),
        "max_depth": max_depth,
        "top_level_dirs": top_level_dirs,
        "directories": ordered,
        "governance_anchors": {anchor: (home / anchor).exists() for anchor in _GOVERNANCE_ANCHORS},
        "totals": {
            "directories": len(ordered),
            "files": sum(meta["files"] for meta in ordered.values()),
            "bytes": sum(meta["bytes"] for meta in ordered.values()),
        },
        "architecture_sha256": _core("architecture_digest", directories=ordered)["sha256"],
    }


def _atomic_write_json(path: Path, payload: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(payload, indent=2), encoding="utf-8")
    os.replace(tmp, path)


def run_lukas_node_diagnostic(
    home: Path, *, caller: str | None = None, persist: bool = True,
) -> dict[str, Any]:
    """Execute full Lukas Ω Cybertronia Node Diagnostic and boot-over-boot diff."""
    latest_path = home / LATEST_ARTIFACT_REL
    prev_path = home / PREV_ARTIFACT_REL
    previous: dict[str, Any] | None = None
    if latest_path.exists():
        try:
            previous = json.loads(latest_path.read_text(encoding="utf-8", errors="replace"))
        except (OSError, json.JSONDecodeError):
            previous = None

    knights = verify_knight_posts(home)
    architecture = snapshot_cybertronia_architecture(home)
    report = _core(
        "build_report", home=str(home), hostname=socket.gethostname().lower(), caller=caller,
        env={key: os.environ[key] for key in _CALLER_ENV_KEYS if key in os.environ},
        knights=knights, architecture=architecture, now=_utc_now(),
        comparison=_core("compare", previous=previous, architecture=architecture, knights=knights),
        latest=str(latest_path), previous_path=str(prev_path))

    if persist:
        if previous is not None:
            _atomic_write_json(prev_path, previous)
        _atomic_write_json(latest_path, report)
    return report


def _format_summary(report: dict[str, Any]) -> str:
    return _core("format_summary", knights=report["knights"], architecture=report["architecture"],
                 comparison=report["comparison"])["summary"]


def boot_lukas_node_diagnostic(home: Path) -> tuple[bool, str]:
    """Universal //BOOT phase handler for Lukas Ω Cybertronia Node Diagnostic."""
    try:
        return True, _format_summary(run_lukas_node_diagnostic(home, persist=True))
    except Exception as exc:
        return False, f"Lukas Node Diagnostic error: {type(exc).__name__}: {exc}"


def main(argv: list[str] | None = None) -> int:
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    ap = argparse.ArgumentParser(description="Lukas Ω Cybertronia Node Diagnostic")
    ap.add_argument("--home", default=os.environ.get("CAMELOT_OS_HOME", str(REPO_ROOT)))
    ap.add_argument("--caller", default=None, help="Explicit interfacing agentic caller name")
    ap.add_argument("--json", action="store_true", help="Emit full JSON diagnostic report")
    ap.add_argument("--no-persist", action="store_true", help="Do not rotate/write runtime_state artifacts")
    args = ap.parse_args(argv)
    report = run_lukas_node_diagnostic(
        Path(args.home).resolve(), caller=args.caller, persist=not args.no_persist)
    print(json.dumps(report, indent=2) if args.json else _format_summary(report))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
