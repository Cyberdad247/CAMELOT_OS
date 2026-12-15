#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
r"""
Forge Cybertronia Thin-Node EntireMap Snapshot.

Cybertronia is a Living Edge Node (air-gap cache, 4 GB cap) under the
Camelot-OS vMAX VPS Hub (KVM563). It is not the master orchestrator.
The Hub owns the control plane, Qdrant, and the only write path to the
verification ledger and WorldTree CloudBrain.
"""

import hashlib
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Tuple

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

REPO_ROOT = Path(__file__).resolve().parents[1]
SNAPSHOT_DIR = REPO_ROOT / "03_VAULT" / "runtime_state" / "snapshots"
POINTER_PATH = REPO_ROOT / "03_VAULT" / "offline_bootstrap" / "pointer.json"
PROBE_PATH = REPO_ROOT / "03_VAULT" / "runtime_state" / "cybertronia_thin_node_probe.json"
WORLDTREE_HOME_ID = "a0a4bfb9-e847-4c38-be39-7aee398f0795"

if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from control_plane.infra.mesh_topology import (  # noqa: E402
    ABSENT_MESH_NODES,
    HUB_PUBLIC_IP,
    HUB_TAILSCALE_IP,
    MESH_NODES,
)


def _max_version() -> str:
    """Read the sovereign max version from the repo VERSION file."""
    try:
        return (REPO_ROOT / "VERSION").read_text(encoding="utf-8").strip()
    except OSError:
        return "Living Camelot-OS v1000 MAX Compendium"


def _load_pointer() -> dict:
    """Read the offline bootstrap pointer for snapshot contract fields."""
    try:
        data = json.loads(POINTER_PATH.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            return data
    except (OSError, ValueError):
        pass
    return {}


def _load_probe() -> dict:
    """Read the last Hub link probe state, if recorded."""
    try:
        data = json.loads(PROBE_PATH.read_text(encoding="utf-8"))
        if isinstance(data, dict):
            return data
    except (OSError, ValueError):
        pass
    return {}


def build_cybertronia_entiremap() -> str:
    now_utc = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S UTC")
    max_version = _max_version()
    pointer = _load_pointer()
    probe = _load_probe()
    probe_state = probe.get("sync_state", "UNPROBED")
    probe_time = probe.get("probe_time_utc", "never")

    generation = pointer.get("current", "unknown")
    previous = pointer.get("previous", "unknown")
    bundle_sha256 = pointer.get("bundle_sha256", "unknown")
    schema_version = pointer.get("schema_version", "unknown")
    source_hub_sha = pointer.get("source_hub_sha", "unknown")
    bootstrap_updated = pointer.get("updated_utc", "unknown")

    mesh_rows = []
    for node in MESH_NODES:
        if node.id == "cybertronia":
            role = "Living Edge Node (thin node, air-gap cache, offline outbox) — under VPS Hub"
        elif node.id == "vps_camelot_hub":
            role = f"VMAX VPS Hub & Control Plane (KVM563 / public {HUB_PUBLIC_IP}) — MASTER"
        else:
            role = node.role
        mesh_rows.append(
            f"| **{node.name}** | `{node.ip}` | {role} | **{node.status}** |"
        )
    for node in ABSENT_MESH_NODES:
        mesh_rows.append(
            f"| **{node.name}** | `{node.ip}` | {node.role} | **{node.status}** |"
        )

    lines = [
        "# ♜ CYBERTRONIA · CAMELOT-OS WORLDTREE ENTIRE MAP · THIN NODE SNAPSHOT ♜",
        "=" * 88,
        "**Node Identity:** `cybertronia` (`100.118.224.52` / Living Edge Node)",
        "**Node Role:** Thin node under the Camelot-OS vMAX VPS Hub (`vps-camelot-hub` / KVM563)",
        "**Operating System:** Windows 11 Pro / x86_64",
        "**Authoritative Operator:** King Arthur (VaShawn O. Head / Vizion)",
        f"**Max Camelot-OS Version:** `{max_version}`",
        "**WorldTree Home Anchor:** `a0a4bfb9-e847-4c38-be39-7aee398f0795`",
        "**RAM Ceiling:** 4,096 MB (Node Cap) · Hub: 8,192 MB (Server Cap)",
        f"**Sync State:** `{probe_state}` (offline bootstrap + reforge sync + offline outbox)",
        f"**Generated Timestamp:** {now_utc}",
        "=" * 88,
        "",
        "## 0. THIN NODE SNAPSHOT CONTRACT",
        "",
        "| Field | Value |",
        "|---|---|",
        "| Role | Living Edge Node — not master |",
        "| Control plane owner | VPS Hub KVM563 (Bifrost `:3001`, Mesh Bridge `:8095`) |",
        f"| Hub Tailnet IP | `{HUB_TAILSCALE_IP}` |",
        f"| Hub Public IP | `{HUB_PUBLIC_IP}` |",
        f"| Active generation | `{generation}` |",
        f"| Previous generation | `{previous}` |",
        f"| Bundle SHA-256 | `{bundle_sha256}` |",
        f"| Schema version | `{schema_version}` |",
        f"| Source hub SHA | `{source_hub_sha}` |",
        f"| Bootstrap updated (UTC) | `{bootstrap_updated}` |",
        f"| Snapshot generated (UTC) | `{now_utc}` |",
        f"| Hub link probe time (UTC) | `{probe_time}` |",
        f"| Hub link state | `{probe_state}` |",
        "",
        "---",
        "",
        "## 1. SOVEREIGN TAILSCALE MESH TOPOLOGY",
        "",
        "The Hub is one machine with one tailnet address. Public reachability",
        "lives in `HUB_PUBLIC_IP`, not in a second hub row.",
        "",
        "| Node Name | Tailscale IP | Role & Operating System | Status |",
        "|---|---|---|---|",
        *mesh_rows,
        "",
        "Source: `control_plane/infra/mesh_topology.py` (single source of truth).",
        "",
        "---",
        "",
        "## 2. THIN NODE SERVICE BOUNDARY",
        "",
        "### Stays on Cybertronia (inside 4 GB cap)",
        "",
        "- `scripts/stage_offline_bootstrap.py` — atomic `gen-N` / `gen-N-1` bundle boot.",
        "- `03_VAULT/offline_bootstrap/` — local generation payload and pointer.",
        "- `03_VAULT/runtime_state/open_notebook/` — Open-Notebook VFS crystals (L3).",
        "- MemCastle / SQLite-vec local L2 KNN cache.",
        "- `offline_outbox.jsonl` — bounded events queued for Hub ingest.",
        "- `control_plane/infra/cybertronia_reforge_sync.py` — delta reforge and outbox flush.",
        "- Optional local inference only when needed, under `GOMAXPROCS=2` / `GOMEMLIMIT=384MiB`.",
        "",
        "### Runs on VPS Hub only (Cybertronia is a client)",
        "",
        "- Bifrost Gateway `:3001` and Hermes Mesh Bridge `:8095`.",
        "- Qdrant `:6333` and the Bifrost Go sidecar `:8011`.",
        "- Verification ledger writes and WorldTree CloudBrain sync queue.",
        "- Canonical bundle publishing via `/api/v1/bootstrap/manifest`.",
        "",
        "### Not part of the edge runtime",
        "",
        "- Android SDK, Java JDK, Ollama weights, PortableAI runtimes, and upstream build repos.",
        "- Direct NotebookLM writes from this node. Events go to the Hub outbox instead.",
        "",
        "---",
        "",
        "## 3. CAMELOT-OS REPOSITORY ROOT TOPOLOGY (`C:\\Users\\vizio\\CAMELOT_OS\\`)",
        "",
        "```text",
        "CAMELOT_OS/",
        "├── 01_KERNEL/                  # Core runtime, memory, senses, titan (code is synced from Hub)",
        "├── 02_FORGE/                   # Forge apps and tooling (not executed on edge by default)",
        "├── 03_VAULT/                   # Ledgers, runtime state, offline generation payloads",
        "│   ├── Missions/               # Verification ledger (written by Hub)",
        "│   ├── offline_bootstrap/      # gen-N payloads + pointer.json",
        "│   └── runtime_state/          # Open-Notebook tissues, snapshots, manifests",
        "├── 04_KINETIC/                 # Kinetic tools (Hub-driven)",
        "├── apps/                       # pwa, bifrost, mobile-node (Bifrost is a Hub service)",
        "├── bin/                        # awaken.py, knight_session.py, camelot.py",
        "├── control_plane/              # Routing, governance, reforge sync client",
        "├── docs/                       # Architecture, SEPTEM REGNA, thin-node checklist",
        "├── squires/                    # CLARITY_CORE codebase intelligence",
        "└── vfs/                        # WorldTree manifest, Open-Notebook tissue storage",
        "```",
        "",
        "---",
        "",
        "## 4. CYBERTRONIA HOST WORKSPACE MAP (`C:\\Users\\vizio\\`)",
        "",
        "```text",
        "C:\\Users\\vizio\\",
        "├── .agents/                    # Shared skills, workflows, MCP configs",
        "├── .claude/ .gemini/ .hive/    # Agent runtime state and transcripts",
        "├── .notebooklm/                # NotebookLM session cookies (never bundled)",
        "├── .omniroute/                 # OmniRoute client configuration",
        "├── CAMELOT_OS/                 # Live sovereign repository workspace",
        "├── 02_ASSIMILATE/ 02_FORGE/    # Upstream repos and shadow work (off-edge by default)",
        "├── 99_ARCHIVE/                 # Immutable historical backups",
        "└── Projects/                   # Non-edge development repositories",
        "```",
        "",
        "---",
        "",
        "## 5. WORLDTREE INTEGRATION & TETHER INVARIANTS",
        "",
        "1. **Anya Law Arch-Sovereignty:** Intents originate from King Arthur (`VaShawn O. Head / Vizion`), pass `ANYA_OMEGA`, and are synthesized back to him.",
        "2. **Single Writer:** Only the VPS Hub writes the verification ledger and syncs to WorldTree CloudBrain.",
        "3. **Memory Order:** Redis L1 and Qdrant L2 live on the Hub. Cybertronia keeps Open-Notebook L3 and local MemCastle L2. WorldTree NotebookLM L4 is the memory surface, not the source of truth.",
        "4. **Sync Order (v701):** local doc/manifest -> ledger -> CloudBrain queue -> sync. The repo is the executable source of truth.",
        "5. **Offline First:** When the Hub is unreachable, Cybertronia runs from `gen-N` and queues events in `offline_outbox.jsonl`.",
        "",
        "=" * 88,
        "*END OF CYBERTRONIA THIN NODE ENTIRE MAP · GENERATED FROM MESH TOPOLOGY*",
        ""
    ]
    return "\n".join(lines)


def create_cybertronia_snapshot(version_tag: str = "Living Camelot-OS v1000 MAX Compendium") -> Tuple[str, Path, Path]:
    snapshot_timestamp = datetime.now(timezone.utc).strftime("%Y%m%d_%H%M%S")
    snapshot_id = f"cybertronia_cicd_{snapshot_timestamp}"

    content = build_cybertronia_entiremap()
    content_hash = hashlib.sha256(content.encode("utf-8")).hexdigest()
    pointer = _load_pointer()

    # 1. Write root entiremap.md
    root_out = REPO_ROOT / "entiremap.md"
    root_out.write_text(content, encoding="utf-8")

    # 2. Write docs mirror
    docs_out = REPO_ROOT / "docs" / "SEPTEM_REGNA" / "L7_ETHEREAL" / "entiremap.md"
    docs_out.parent.mkdir(parents=True, exist_ok=True)
    docs_out.write_text(content, encoding="utf-8")

    # 3. Write architecture mirror
    arch_out = REPO_ROOT / "docs" / "architecture" / "entiremap.md"
    arch_out.parent.mkdir(parents=True, exist_ok=True)
    arch_out.write_text(content, encoding="utf-8")

    # 4. Create snapshot metadata
    SNAPSHOT_DIR.mkdir(parents=True, exist_ok=True)
    snapshot_meta = {
        "snapshot_id": snapshot_id,
        "version_tag": version_tag,
        "timestamp_utc": datetime.now(timezone.utc).isoformat() + "Z",
        "operator": "King_Arthur_Vizion",
        "target_node": "cybertronia (100.118.224.52)",
        "node_role": "THIN_NODE",
        "hub_tailscale_ip": HUB_TAILSCALE_IP,
        "hub_public_ip": HUB_PUBLIC_IP,
        "worldtree_home": WORLDTREE_HOME_ID,
        "active_generation": pointer.get("current", "unknown"),
        "bundle_sha256": pointer.get("bundle_sha256", "unknown"),
        "schema_version": pointer.get("schema_version", "unknown"),
        "ram_ceiling_mb": 4096,
        "sync_state": "THIN_NODE",
        "sha256": content_hash,
        "surfaces": [
            "entiremap.md",
            "docs/architecture/entiremap.md",
            "docs/SEPTEM_REGNA/L7_ETHEREAL/entiremap.md"
        ],
        "status": "RATIFIED_IMMUTABLE"
    }

    snapshot_meta_path = SNAPSHOT_DIR / f"{snapshot_id}.json"
    snapshot_meta_path.write_text(json.dumps(snapshot_meta, indent=2), encoding="utf-8")

    latest_pointer = SNAPSHOT_DIR / "latest_cybertronia_snapshot.json"
    latest_pointer.write_text(json.dumps(snapshot_meta, indent=2), encoding="utf-8")

    # 5. Provenance Ledger Logging
    try:
        import os
        if "MEMPALACE_SECRET" not in os.environ:
            import secrets
            os.environ["MEMPALACE_SECRET"] = secrets.token_hex(32)
        if str(REPO_ROOT) not in sys.path:
            sys.path.insert(0, str(REPO_ROOT))
        from control_plane.infra.provenance import ProvenanceManager, VerificationRun
        pm = ProvenanceManager()
        run = VerificationRun(
            run_id=snapshot_id,
            operator="King_Arthur_Vizion",
            command="//squire colony snapshot cybertronia entiremap.md",
            results={
                "snapshot_id": snapshot_id,
                "version_tag": version_tag,
                "target_node": "cybertronia (100.118.224.52)",
                "node_role": "THIN_NODE",
                "worldtree_home": WORLDTREE_HOME_ID,
                "sha256": content_hash,
                "surfaces_written": 3,
                "status": "CYBERTRONIA_ENTIREMAP_SNAPSHOT_SEALED"
            },
            success=True
        )
        pm.log_verification(run)
    except Exception as e:
        print(f"[WARN] Provenance logging skipped: {e}")

    return snapshot_id, root_out, snapshot_meta_path


def main():
    version_tag = _max_version()
    snapshot_id, map_path, snap_path = create_cybertronia_snapshot(version_tag)
    print(f"[CYBERTRONIA FORGE] Generated Cybertronia EntireMap: {map_path.relative_to(REPO_ROOT)}")
    print(f"[CYBERTRONIA CI/CD] Created Snapshot: {snap_path.relative_to(REPO_ROOT)} (ID: {snapshot_id})")


if __name__ == "__main__":
    main()
