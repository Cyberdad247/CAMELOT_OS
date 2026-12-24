# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""Thin-node profile for Cybertronia under the Camelot-OS vMAX VPS Hub.

The Hub (KVM563) owns the control plane. Cybertronia is an air-gap-capable
Living Edge Node with a 4 GB RAM cap.
"""

from __future__ import annotations

import os
from typing import Any

from control_plane.infra.mesh_topology import HUB_PUBLIC_IP, HUB_TAILSCALE_IP

NODE_ROLE = "Living Edge Node (thin node, air-gap cache)"
NODE_RAM_CEILING_MB = 4096
HUB_RAM_CEILING_MB = 8192

# Services that stay on the edge node.
KEEP_ON_EDGE: tuple[str, ...] = (
    "offline_bootstrap_bundle",
    "open_notebook_vfs",
    "memcastle_sqlite_vec",
    "offline_outbox",
    "cybertronia_reforge_sync",
)

# Services owned by the Hub. The edge node is a client only.
HUB_ONLY_SERVICES: tuple[str, ...] = (
    "bifrost_gateway:3001",
    "vps_mobile_mesh_bridge:8095",
    "qdrant:6333",
    "bifrost_go_sidecar:8011",
    "omniroute:20128",
    "cli_proxy_api:8080",
    "gemini_live:8765",
)

# Services that must not run in the edge profile.
REMOVED_ON_EDGE: tuple[str, ...] = (
    "local_qdrant",
    "local_bifrost_gateway",
    "notebooklm_direct_writer",
    "ollama_weights",
    "android_sdk",
    "java_jdk",
)

# Boot-phase tokens that match Hub-only phases for the living-node profile.
EDGE_SKIP_TOKENS: frozenset[str] = frozenset(
    {
        "bifrost sidecar",
        "vps hermes_prime",
        "local lt memory",
        "omniroute",
    }
)

# CloudBrain memory cascade ownership for the edge node.
WORLDTREE_ROOT_UUID = "a0a4bfb9-e847-4c38-be39-7aee398f0795"
ANYA_NOTEBOOK_UUID = "140101e0-bc2a-41c8-87c0-cd512f130387"
HUB_OUTBOX_INGEST_PATH = "/api/v1/outbox/ingest"

CLOUDBRAIN_TIERS: tuple[dict[str, str], ...] = (
    {
        "tier": "L1_flash_hot_cache",
        "substrate": "Redis + Go Bifrost sidecar (:8011)",
        "owner": "hub",
    },
    {
        "tier": "L2_vector_semantic",
        "substrate": "Qdrant (:6333) on the Hub",
        "owner": "hub",
    },
    {
        "tier": "L2_local_knn",
        "substrate": "MemCastle SQLite-vec KNN",
        "owner": "edge",
    },
    {
        "tier": "L3_living_tissue",
        "substrate": "Open-Notebook VFS + Graphiti tissue",
        "owner": "edge",
    },
    {
        "tier": "L4_sovereign_cloudbrain",
        "substrate": "WorldTree NotebookLM mesh (single writer: Hub)",
        "owner": "hub",
    },
)


def ensure_thin_node_env() -> dict[str, str]:
    """Bound Go/BLAS concurrency for the 4 GB node cap. Returns the applied env."""
    limits = {
        "GOMAXPROCS": "2",
        "GOMEMLIMIT": "384MiB",
        "OMP_NUM_THREADS": "2",
    }
    for key, value in limits.items():
        os.environ.setdefault(key, value)
    return {key: os.environ[key] for key in limits}


def profile_snapshot() -> dict[str, Any]:
    """Describe the thin-node contract for status surfaces."""
    return {
        "node_role": NODE_ROLE,
        "ram_ceiling_mb": NODE_RAM_CEILING_MB,
        "hub_ram_ceiling_mb": HUB_RAM_CEILING_MB,
        "hub_tailscale_ip": HUB_TAILSCALE_IP,
        "hub_public_ip": HUB_PUBLIC_IP,
        "keep_on_edge": list(KEEP_ON_EDGE),
        "hub_only_services": list(HUB_ONLY_SERVICES),
        "removed_on_edge": list(REMOVED_ON_EDGE),
        "single_writer": "vps_hub_kvm563",
        "cloudbrain": {
            "worldtree_root_uuid": WORLDTREE_ROOT_UUID,
            "anya_notebook_uuid": ANYA_NOTEBOOK_UUID,
            "tiers": [dict(tier) for tier in CLOUDBRAIN_TIERS],
            "hub_outbox_ingest_path": HUB_OUTBOX_INGEST_PATH,
            "offline_buffer": "03_VAULT/runtime_state/offline_outbox.jsonl",
            "direct_notebooklm_writes": False,
            "anya_gate": "control_plane.core.anya_gate.AnyaGate",
        },
    }
