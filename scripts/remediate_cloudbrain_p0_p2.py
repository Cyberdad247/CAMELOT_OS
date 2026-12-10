#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Execute P0, P1, and P2 CloudBrain Architecture Remediations (Non-Destructive).

P0: Ingest Squire Colony index into SQUIRE_COLONY and LADY_APIS Graphiti DBs.
P1: Checkpoint all SQLite WAL journals in 03_VAULT/memory/graphiti/, merge
    unique facts from sir_helio_graphiti.db -> sir_helios_graphiti.db, and
    consolidate lady_mnemosyne_ω_tissue.json -> lady_mnemosyne_tissue.json.
P2: Write canonical ~/.camelot-config.yaml pinning WorldTree Root UUID and
    Excalibur CMD :3010 endpoint (zero secrets).
"""

from __future__ import annotations

import json
import sqlite3
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT))

from squires.graphiti_ingest import (  # noqa: E402
    _detect_fact_table,
    ingest_colony_to_graphiti,
    upsert_graphiti_fact,
)

WORLDTREE_ROOT_UUID = "a0a4bfb9-e847-4c38-be39-7aee398f0795"
EXCALIBUR_BRIDGE_URL = "https://cybertronia.tailcd0c29.ts.net:3010"


def checkpoint_all_graphiti_dbs(graphiti_dir: Path) -> dict[str, Any]:
    checked = 0
    errors: list[str] = []
    for db in sorted(graphiti_dir.glob("*.db")):
        try:
            conn = sqlite3.connect(str(db), timeout=5.0)
            conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            conn.close()
            checked += 1
        except Exception as exc:
            errors.append(f"{db.name}: {exc}")
    return {"checked": checked, "errors": errors}


def merge_sir_helio_into_sir_helios(graphiti_dir: Path) -> dict[str, Any]:
    src = graphiti_dir / "sir_helio_graphiti.db"
    dst = graphiti_dir / "sir_helios_graphiti.db"
    if not (src.is_file() and dst.is_file()):
        return {"merged": 0, "skipped": "source or destination missing"}

    conn = sqlite3.connect(str(src), timeout=5.0)
    try:
        table, cols = _detect_fact_table(conn)
        if not table:
            return {"merged": 0, "skipped": "no fact table in sir_helio_graphiti.db"}
        obj_col = "object" if "object" in cols else ("object_" if "object_" in cols else None)
        subj_col = "subject" if "subject" in cols else ("head" if "head" in cols else None)
        pred_col = "predicate" if "predicate" in cols else ("relation" if "relation" in cols else None)
        if not (subj_col and pred_col and obj_col):
            return {"merged": 0, "skipped": f"unrecognized columns: {cols}"}

        rows = conn.execute(f"SELECT {subj_col}, {pred_col}, {obj_col} FROM {table}").fetchall()
    finally:
        conn.close()

    merged = 0
    for s, p, o in rows:
        if upsert_graphiti_fact(dst, str(s), str(p), str(o), source="merged_from_sir_helio"):
            merged += 1
    return {"source_rows": len(rows), "merged_unique": merged}


def consolidate_mnemosyne_tissues(open_nb_dir: Path) -> dict[str, Any]:
    canonical = open_nb_dir / "lady_mnemosyne_tissue.json"
    omega = open_nb_dir / "lady_mnemosyne_\u03c9_tissue.json"
    if not (canonical.is_file() and omega.is_file()):
        return {"consolidated": 0, "skipped": "one or both files missing"}

    base = json.loads(canonical.read_text(encoding="utf-8"))
    extra = json.loads(omega.read_text(encoding="utf-8"))
    if not isinstance(base, list):
        base = [base]
    if not isinstance(extra, list):
        extra = [extra]

    existing_ids = {str(item.get("knight_id", "")) for item in base if isinstance(item, dict)}
    added = 0
    for item in extra:
        if isinstance(item, dict) and str(item.get("knight_id", "")) not in existing_ids:
            item_copy = dict(item)
            item_copy["consolidated_from"] = "lady_mnemosyne_omega_tissue.json"
            item_copy["consolidated_utc"] = datetime.now(timezone.utc).isoformat()
            base.append(item_copy)
            existing_ids.add(str(item.get("knight_id", "")))
            added += 1

    if added > 0:
        canonical.write_text(json.dumps(base, indent=2) + "\n", encoding="utf-8")
    return {"canonical_entries": len(base), "added_from_omega": added}


def write_canonical_camelot_config() -> dict[str, Any]:
    cfg_path = Path.home() / ".camelot-config.yaml"
    content = (
        "# Camelot-OS Sovereign Config (Zero Secrets — Boolean/Endpoint Coordinates Only)\n"
        "notebook:\n"
        f"  id: \"{WORLDTREE_ROOT_UUID}\"\n"
        "  title: \"Camelot-OS WorldTree Root CloudBrain\"\n"
        "excalibur:\n"
        f"  bridge_url: \"{EXCALIBUR_BRIDGE_URL}\"\n"
        f"  health_url: \"{EXCALIBUR_BRIDGE_URL}/api/health\"\n"
        "endpoints:\n"
        f"  CAMELOT_EXCALIBUR_BRIDGE_URL: \"{EXCALIBUR_BRIDGE_URL}\"\n"
        f"  CAMELOT_EXCALIBUR_HEALTH_URL: \"{EXCALIBUR_BRIDGE_URL}/api/health\"\n"
    )
    cfg_path.write_text(content, encoding="utf-8")
    return {"config_path": str(cfg_path), "worldtree_root": WORLDTREE_ROOT_UUID}


def backfill_graphiti_entities(graphiti_dir: Path) -> dict[str, int]:
    """Populate missing entity rows from existing facts across key Knight DBs."""
    targets = (
        "sir_helios_graphiti.db",
        "lady_mnemosyne_graphiti.db",
        "lady_apis_graphiti.db",
        "squire_colony_graphiti.db",
    )
    now = datetime.now(timezone.utc).isoformat()
    added_map: dict[str, int] = {}
    for name in targets:
        db = graphiti_dir / name
        if not db.is_file():
            continue
        conn = sqlite3.connect(str(db), timeout=5.0)
        try:
            table, cols = _detect_fact_table(conn)
            if not table:
                continue
            obj_col = "object" if "object" in cols else ("object_" if "object_" in cols else None)
            subj_col = "subject" if "subject" in cols else ("head" if "head" in cols else None)
            if not (subj_col and obj_col):
                continue
            ent_cols = [r[1] for r in conn.execute("PRAGMA table_info(entities)").fetchall()]
            if "name" not in ent_cols:
                continue
            existing = {r[0] for r in conn.execute("SELECT name FROM entities").fetchall()}
            rows = conn.execute(f"SELECT {subj_col}, {obj_col} FROM {table}").fetchall()
            added = 0
            for s, o in rows:
                for val in (str(s), str(o)):
                    if val and val not in existing:
                        e_cols = ["name"]
                        e_vals: list[Any] = [val]
                        if "category" in ent_cols:
                            e_cols.append("category")
                            e_vals.append("GRAPHITI_ENTITY")
                        for ts_col in ("created_at", "updated_at"):
                            if ts_col in ent_cols:
                                e_cols.append(ts_col)
                                e_vals.append(now)
                        conn.execute(
                            f"INSERT INTO entities ({', '.join(e_cols)}) VALUES ({', '.join('?' for _ in e_cols)})",
                            e_vals,
                        )
                        existing.add(val)
                        added += 1
            conn.commit()
            conn.execute("PRAGMA wal_checkpoint(TRUNCATE)")
            added_map[name] = added
        finally:
            conn.close()
    return added_map


def main() -> int:
    graphiti_dir = REPO_ROOT / "03_VAULT" / "memory" / "graphiti"
    open_nb_dir = REPO_ROOT / "03_VAULT" / "runtime_state" / "open_notebook"

    report = {
        "p0_squire_ingest": ingest_colony_to_graphiti(REPO_ROOT),
        "p1_wal_checkpoints": checkpoint_all_graphiti_dbs(graphiti_dir),
        "p1_helios_merge": merge_sir_helio_into_sir_helios(graphiti_dir),
        "r2_entity_backfill": backfill_graphiti_entities(graphiti_dir),
        "p1_mnemosyne_tissue": consolidate_mnemosyne_tissues(open_nb_dir),
        "p2_camelot_config": write_canonical_camelot_config(),
    }
    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    sys.exit(main())
