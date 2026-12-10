# SPDX-License-Identifier: MIT
"""Canonical graph-delta log resolution (Glass Fabric telemetry).

The Rust WorldTree watcher writes deltas to
``03_VAULT/runtime_state/telemetry/graph_deltas.jsonl`` — deliberately
OUTSIDE every watched root so the watcher never observes its own output
(the pre-2026-12-10 log inside ``open_notebook/`` amplified itself to
99% self-events and was archived to ``telemetry/archive/``).

Resolution order: ``CAMELOT_GRAPH_DELTAS_PATH`` env override, then the
telemetry log if present, then the legacy ``open_notebook`` path
(migration window only).
"""

from __future__ import annotations

import os
from pathlib import Path

ENV_VAR = "CAMELOT_GRAPH_DELTAS_PATH"
_RUNTIME = Path("03_VAULT") / "runtime_state"


def repo_root() -> Path:
    return Path(__file__).resolve().parents[2]


def telemetry_dir(home: Path | None = None) -> Path:
    return (home or repo_root()) / _RUNTIME / "telemetry"


def graph_deltas_path(home: Path | None = None) -> Path:
    override = os.environ.get(ENV_VAR, "")
    if override:
        return Path(override)
    root = home or repo_root()
    current = root / _RUNTIME / "telemetry" / "graph_deltas.jsonl"
    if current.exists():
        return current
    legacy = root / _RUNTIME / "open_notebook" / "graph_deltas.jsonl"
    return legacy if legacy.exists() else current


def legacy_graph_deltas_path(home: Path | None = None) -> Path:
    return (home or repo_root()) / _RUNTIME / "open_notebook" / "graph_deltas.jsonl"


def crystal_deltas_path(home: Path | None = None) -> Path:
    """Crystal-finalization delta stream (scripts/finalize_open_notebook_crystal.py)."""
    return (home or repo_root()) / _RUNTIME / "volatile" / "graph_deltas.crystal.jsonl"


def karen_audit_dir(home: Path | None = None) -> Path:
    return telemetry_dir(home) / "karen_audit"


def karen_artifact_path(home: Path | None = None) -> Path:
    return (home or repo_root()) / _RUNTIME / "glass_fabric_latest.json"


def karen_state_path(home: Path | None = None) -> Path:
    return (home or repo_root()) / _RUNTIME / "glass_karen_state.json"


def karen_fold_state_path(home: Path | None = None) -> Path:
    return (home or repo_root()) / _RUNTIME / "glass_karen_fold.json"
