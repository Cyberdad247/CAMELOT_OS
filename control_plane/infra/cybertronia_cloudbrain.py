# SPDX-License-Identifier: MIT
"""CloudBrain integration for the Cybertronia thin node.

Cybertronia is a Living Edge Node under the VPS Hub (KVM563). Only the Hub
writes the WorldTree CloudBrain. The edge node sends CloudBrain events to the
Hub outbox and buffers them offline in ``offline_outbox.jsonl``. Every sync
intent passes the Anya gate first and is recorded back with Anya.
"""

from __future__ import annotations

import argparse
import json
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from control_plane.infra.hub_transport import DEFAULT_HUB_MESH_URL, http_request
from control_plane.infra.thin_node_profile import (
    ANYA_NOTEBOOK_UUID,
    CLOUDBRAIN_TIERS,
    HUB_OUTBOX_INGEST_PATH,
    NODE_RAM_CEILING_MB,
    NODE_ROLE,
    WORLDTREE_ROOT_UUID,
)

REPO_ROOT = Path(__file__).resolve().parents[2]
OFFLINE_OUTBOX_REL = Path("03_VAULT") / "runtime_state" / "offline_outbox.jsonl"
ANYA_SNAPSHOT_REL = Path("03_VAULT") / "runtime_state" / "cybertronia_anya_sync.json"


def cloudbrain_contract() -> dict[str, Any]:
    """Describe the CloudBrain tier ownership and write path for this edge node."""
    return {
        "node": "cybertronia",
        "node_role": NODE_ROLE,
        "ram_ceiling_mb": NODE_RAM_CEILING_MB,
        "single_writer": "vps_hub_kvm563",
        "worldtree_root_uuid": WORLDTREE_ROOT_UUID,
        "tiers": [dict(tier) for tier in CLOUDBRAIN_TIERS],
        "write_path": {
            "mode": "hub_outbox",
            "ingest_path": HUB_OUTBOX_INGEST_PATH,
            "offline_buffer": OFFLINE_OUTBOX_REL.as_posix(),
            "direct_notebooklm_writes": False,
        },
        "anya_gate": {
            "role": "I/O middleware",
            "gate": "control_plane.core.anya_gate.AnyaGate",
            "notebook_uuid": ANYA_NOTEBOOK_UUID,
        },
    }


def _append_offline_event(outbox: Path, event: dict[str, Any]) -> int:
    outbox.parent.mkdir(parents=True, exist_ok=True)
    with outbox.open("a", encoding="utf-8") as handle:
        handle.write(json.dumps(event, ensure_ascii=False) + "\n")
    return sum(1 for line in outbox.read_text(encoding="utf-8").splitlines() if line.strip())


def submit_cloudbrain_event(
    kind: str,
    summary: str,
    *,
    home: Path = REPO_ROOT,
    mesh_url: str = DEFAULT_HUB_MESH_URL,
    offline: bool = False,
) -> dict[str, Any]:
    """Send one CloudBrain event to the Hub outbox; buffer it offline on failure."""
    event = {
        "kind": kind,
        "node": "cybertronia",
        "worldtree_root": WORLDTREE_ROOT_UUID,
        "summary": summary,
        "queued_utc": datetime.now(timezone.utc).isoformat(),
    }
    outbox = home / OFFLINE_OUTBOX_REL
    status = 0
    if not offline:
        status, _ = http_request(
            f"{mesh_url.rstrip('/')}{HUB_OUTBOX_INGEST_PATH}", event, timeout_s=3.0
        )
        if 200 <= status < 300:
            return {
                "ok": True,
                "delivered": True,
                "http_status": status,
                "offline_outbox": False,
                "offline_buffer": OFFLINE_OUTBOX_REL.as_posix(),
            }
    pending = _append_offline_event(outbox, event)
    return {
        "ok": True,
        "delivered": False,
        "http_status": status,
        "offline_outbox": True,
        "offline_buffer": OFFLINE_OUTBOX_REL.as_posix(),
        "pending": pending,
    }


def sync_with_anya(
    intent: str,
    *,
    home: Path = REPO_ROOT,
    mesh_url: str = DEFAULT_HUB_MESH_URL,
    offline: bool = False,
) -> dict[str, Any]:
    """Gate a sync intent through Anya and record the Anya sync snapshot."""
    from control_plane.core.anya_gate import AnyaGate

    gate = AnyaGate()
    triage = gate.triage(intent)
    result = gate.process(intent)
    snapshot_path = home / ANYA_SNAPSHOT_REL
    snapshot_path.parent.mkdir(parents=True, exist_ok=True)
    record: dict[str, Any] = {
        "node": "cybertronia",
        "synced_utc": datetime.now(timezone.utc).isoformat(),
        "intent": intent,
        "anya_notebook_uuid": ANYA_NOTEBOOK_UUID,
        "worldtree_root_uuid": WORLDTREE_ROOT_UUID,
        "route_knight": result.route_knight,
        "route_engine": result.route_engine,
        "iron_gate": result.validation.iron_gate,
        "hitl_tier": getattr(triage, "hitl_tier", None),
        "risk_entropy": getattr(triage, "risk_entropy", None),
        "directive": result.titan.directive,
        "snapshot_path": ANYA_SNAPSHOT_REL.as_posix(),
    }
    snapshot_path.write_text(json.dumps(record, indent=2), encoding="utf-8")
    record["cloudbrain"] = submit_cloudbrain_event(
        "anya_sync",
        f"Anya sync from cybertronia: {result.titan.directive}",
        home=home,
        mesh_url=mesh_url,
        offline=offline,
    )
    return record


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(prog="cybertronia_cloudbrain")
    parser.add_argument("--contract", action="store_true", help="Print the CloudBrain contract")
    parser.add_argument("--intent", default="", help="Sync this intent with Anya")
    parser.add_argument("--offline", action="store_true", help="Buffer the event offline")
    parser.add_argument("--json", action="store_true", help="Emit JSON")
    args = parser.parse_args(argv)

    if args.intent:
        payload: dict[str, Any] = sync_with_anya(args.intent, offline=args.offline)
    else:
        payload = cloudbrain_contract()
    if args.json:
        print(json.dumps(payload, indent=2))
    else:
        print(f"[CYBERTRONIA_CLOUDBRAIN] single_writer={payload.get('single_writer', 'vps_hub_kvm563')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
