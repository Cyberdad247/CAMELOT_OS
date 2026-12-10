# SPDX-License-Identifier: MIT
"""Live KVM563 Hub verification for the Cybertronia reforge reconciler.

Skips unless `CAMELOT_HUB_TOKEN` is set. This is the only test that exercises the
real Hub's HTTP contract end to end: manifest fetch, the 5-gate Crucible over a
manifest this repository did not produce, the per-file delta pull, SHA-256
verification, atomic promotion and the offline outbox flush.

It never touches the checkout: the reconciliation home is a temporary workspace
mirroring Cybertronia's canonical files, so a live run cannot promote Hub content
into this repository's working tree.

    CAMELOT_HUB_TOKEN=... .venv/Scripts/python.exe -m pytest tests/test_reforge_live_hub.py -q
"""

from __future__ import annotations

import json
import os
import shutil
from pathlib import Path

import pytest

from control_plane.infra import cybertronia_reforge_sync as reforge
from control_plane.infra.hub_transport import (
    DEFAULT_HUB_BIFROST_URL,
    DEFAULT_HUB_MESH_URL,
    probe_hub,
)

REPO_ROOT = Path(__file__).resolve().parent.parent

pytestmark = pytest.mark.skipif(
    not os.environ.get("CAMELOT_HUB_TOKEN", "").strip(),
    reason="live Hub test: set CAMELOT_HUB_TOKEN to run it",
)

CANONICAL_FILES = {
    "03_VAULT/runtime_state/vps_hub_mesh_topology.json": {"topology_id": "CYBERTRONIA_LOCAL", "governor": "HERMES_PRIME"},
    "03_VAULT/runtime_state/vps_hermes_prime_latest.json": {"node_id": "cybertronia", "tailscale_ip": "100.118.224.52"},
    "03_VAULT/runtime_state/open_notebook/vkg_nav_index.json": {"crystals": []},
    "03_VAULT/training/configs/sovereign_models.json": {"offline_default": "jev_omega:smollm3-3b-1.58bit"},
}


def _seed_home(tmp_path: Path) -> Path:
    """Cybertronia's workspace shape, isolated from the checkout."""
    home = tmp_path / "cybertronia"
    for rel, payload in CANONICAL_FILES.items():
        target = home / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(payload), encoding="utf-8")
    # `reconcile_once` loads the staging script from the home it is given.
    shutil.copytree(REPO_ROOT / "scripts", home / "scripts", dirs_exist_ok=True)
    return home


def test_the_live_hub_is_reachable() -> None:
    probe = probe_hub()

    assert probe["online"] is True, probe
    assert 200 in (probe["bifrost_status"], probe["mesh_status"]), probe


def test_the_reconciler_converges_against_the_live_hub(tmp_path: Path) -> None:
    home = _seed_home(tmp_path)

    first = reforge.reconcile_once(home, bifrost_url=DEFAULT_HUB_BIFROST_URL, mesh_url=DEFAULT_HUB_MESH_URL)

    # Reaching the manifest is the whole point: an auth or routing failure surfaces
    # as ISLAND_MODE / HUB_ONLINE_NO_MANIFEST, never as a silent pass.
    assert first["hub_probe"]["online"] is True, first["hub_probe"]
    assert first["state"] in {"REFORGED", "IN_SYNC"}, first
    if first["state"] == "REFORGED":
        assert first["ok"] is True
        assert first["delta_count"] >= 1
        assert first["local_bundle"]["ok"] is True

    second = reforge.reconcile_once(home, bifrost_url=DEFAULT_HUB_BIFROST_URL, mesh_url=DEFAULT_HUB_MESH_URL)

    assert second["state"] == "IN_SYNC", second
    assert second["delta_count"] == 0
    assert second["ok"] is True
