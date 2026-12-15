# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""Tests for the Cybertronia thin-node profile."""

from control_plane.infra import mesh_topology as mt
from control_plane.infra.thin_node_profile import (
    EDGE_SKIP_TOKENS,
    HUB_RAM_CEILING_MB,
    NODE_RAM_CEILING_MB,
    ensure_thin_node_env,
    profile_snapshot,
)


def test_profile_contract_values() -> None:
    snap = profile_snapshot()
    assert snap["ram_ceiling_mb"] == NODE_RAM_CEILING_MB == 4096
    assert snap["hub_ram_ceiling_mb"] == HUB_RAM_CEILING_MB == 8192
    assert snap["hub_tailscale_ip"] == mt.HUB_TAILSCALE_IP
    assert snap["single_writer"] == "vps_hub_kvm563"
    assert "offline_outbox" in snap["keep_on_edge"]
    assert any("bifrost_gateway" in s for s in snap["hub_only_services"])


def test_cybertronia_is_thin_node_in_topology() -> None:
    node = mt.node_by_id("cybertronia")
    assert node is not None
    assert "thin node" in node.role.lower()
    assert node.scarcity == "4GB_BOUND"


def test_ensure_thin_node_env_sets_defaults(monkeypatch) -> None:
    for key in ("GOMAXPROCS", "GOMEMLIMIT", "OMP_NUM_THREADS"):
        monkeypatch.delenv(key, raising=False)
    applied = ensure_thin_node_env()
    assert applied == {
        "GOMAXPROCS": "2",
        "GOMEMLIMIT": "384MiB",
        "OMP_NUM_THREADS": "2",
    }


def test_edge_skip_tokens_cover_hub_only_phases() -> None:
    assert "bifrost sidecar" in EDGE_SKIP_TOKENS
    assert "vps hermes_prime" in EDGE_SKIP_TOKENS
    assert "omniroute" in EDGE_SKIP_TOKENS
