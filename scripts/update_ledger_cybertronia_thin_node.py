# SPDX-License-Identifier: MIT

"""Append one provenance row for the Cybertronia thin-node migration."""

import re
from datetime import datetime, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
LEDGER_PATH = REPO_ROOT / "PROVENANCE_LEDGER.md"


def update_ledger() -> None:
    content = LEDGER_PATH.read_text(encoding="utf-8")
    lines = content.splitlines()

    ids = [int(i) for i in re.findall(r"^\|\s*(\d+)\s*\|", content, re.MULTILINE)]
    new_id = max(ids, default=1000) + 1

    insert_at = next(
        (
            i
            for i, line in enumerate(lines)
            if re.match(r"^\|\s*\d+\s*\|", line)
        ),
        len(lines),
    )

    ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    row = (
        f"| {new_id} | **Cybertronia Thin-Node Migration: Edge Profile, Hub Link Probe & Entiremap Reforge** "
        "| SIR_BORIS / SIR_HELIOS | ✅ IMPLEMENTED "
        "| (1) Rewrote scripts/forge_cybertronia_entiremap.py to build a thin-node entiremap from mesh_topology.py, "
        "offline_bootstrap/pointer.json and probe state; regenerated entiremap.md and both mirrors, "
        "(2) Added docs/architecture/CYBERTRONIA_THIN_NODE_MIGRATION_CHECKLIST.md, "
        "(3) Added scripts/probe_vps_hub_link.py (read-only TCP/HTTP probe) and recorded "
        "03_VAULT/runtime_state/cybertronia_thin_node_probe.json: KVM563 hub 100.110.180.18 likely "
        "ports 3001/8095/80/22 OPEN, public 162.35.107.134 80/22 OPEN, http://162.35.107.134/ 200, "
        "http://100.110.180.18:3001/health 200, sync_state SYNCED, "
        "(4) Fixed stale hub IP to 100.110.180.18 in vfs/worldtree_vkg_sync.py and "
        "HYBRID_WORLDTREE_OPEN_NOTEBOOK_ARCHITECTURE.md, "
        "(5) Added control_plane/infra/thin_node_profile.py (KEEP_ON_EDGE, HUB_ONLY_SERVICES, REMOVED_ON_EDGE, "
        "EDGE_SKIP_TOKENS, ensure_thin_node_env with GOMAXPROCS=2/GOMEMLIMIT=384MiB/OMP_NUM_THREADS=2), "
        "(6) Wired boot_sequence.py living-node profile to skip hub-only tokens and apply memory limits, "
        "(7) Updated Cybertronia role label to Living Edge Node & Local VFS Cache in mesh_topology.py, "
        "apps/bifrost/src/server.ts, TailscaleMeshPanel.tsx, TwinBrainNodeManager.tsx, worldtree_manifest.json "
        "and worldtree_reconciled.json, "
        "(8) Added tests/test_thin_node_profile.py; 54 tests passed (thin_node_profile, entiremap_cicd, "
        "mesh_topology_single_source, boot_stability), "
        "(9) Operator-only items remain open (host service moves, heavy toolchain removal, CAMELOT_CLOUDBRAIN_URL, "
        "graph count unification, 4 GB watchdog verify). "
        f"— {ts}"
    )

    final_lines = lines[:insert_at] + [row] + lines[insert_at:]
    LEDGER_PATH.write_text("\n".join(final_lines) + "\n", encoding="utf-8")
    print(f"[OK] Ledger updated with entry {new_id} at row {insert_at}.")


if __name__ == "__main__":
    update_ledger()
