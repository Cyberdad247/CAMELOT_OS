# SPDX-License-Identifier: MIT
"""Bio-Kinetic Squire Colony -> Graphiti Temporal Knowledge Graph Ingestion.

Bridges CLARITY_CORE (.colony/index.json + triage verdicts) into the
SQUIRE_COLONY and LADY_APIS partitioned Graphiti SQLite databases under
03_VAULT/memory/graphiti/.
"""

from __future__ import annotations

import json
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def _detect_fact_table(conn: sqlite3.Connection) -> tuple[str | None, list[str]]:
    tables = [
        r[0]
        for r in conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table'"
        ).fetchall()
    ]
    for candidate in ("facts", "temporal_facts", "edges", "triplets"):
        if candidate in tables:
            cols = [
                r[1] for r in conn.execute(f"PRAGMA table_info({candidate})").fetchall()
            ]
            return candidate, cols
    return None, []


def _detect_entity_table(conn: sqlite3.Connection) -> tuple[str | None, list[str]]:
    tables = [
        r[0]
        for r in conn.execute(
            "SELECT name FROM sqlite_master WHERE type='table'"
        ).fetchall()
    ]
    if "entities" in tables:
        cols = [r[1] for r in conn.execute("PRAGMA table_info(entities)").fetchall()]
        return "entities", cols
    return None, []


def upsert_graphiti_fact(
    db_path: Path,
    subject: str,
    predicate: str,
    obj: str,
    source: str = "squire_colony",
) -> bool:
    """Insert a deduplicated temporal fact triplet into a Graphiti SQLite DB."""
    if not db_path.is_file():
        return False
    conn = sqlite3.connect(str(db_path), timeout=5.0)
    try:
        table, cols = _detect_fact_table(conn)
        if not table:
            return False

        obj_col = "object" if "object" in cols else ("object_" if "object_" in cols else None)
        subj_col = "subject" if "subject" in cols else ("head" if "head" in cols else None)
        pred_col = "predicate" if "predicate" in cols else ("relation" if "relation" in cols else None)
        if not (subj_col and pred_col and obj_col):
            return False

        exists = conn.execute(
            f"SELECT 1 FROM {table} WHERE {subj_col}=? AND {pred_col}=? AND {obj_col}=? LIMIT 1",
            (subject, predicate, obj),
        ).fetchone()
        if exists:
            return False

        insert_cols = [subj_col, pred_col, obj_col]
        insert_vals: list[Any] = [subject, predicate, obj]
        now = _utc_now()
        if "source" in cols:
            insert_cols.append("source")
            insert_vals.append(source)
        for ts_col in ("valid_at", "created_at", "timestamp", "recorded_at"):
            if ts_col in cols:
                insert_cols.append(ts_col)
                insert_vals.append(now)

        placeholders = ", ".join("?" for _ in insert_cols)
        conn.execute(
            f"INSERT INTO {table} ({', '.join(insert_cols)}) VALUES ({placeholders})",
            insert_vals,
        )

        ent_table, ent_cols = _detect_entity_table(conn)
        if ent_table and "name" in ent_cols:
            for name in (subject, obj):
                has_ent = conn.execute(
                    f"SELECT 1 FROM {ent_table} WHERE name=? LIMIT 1", (name,)
                ).fetchone()
                if not has_ent:
                    e_cols = ["name"]
                    e_vals: list[Any] = [name]
                    if "category" in ent_cols:
                        e_cols.append("category")
                        e_vals.append("SQUIRE_CONCEPT")
                    if "entity_type" in ent_cols:
                        e_cols.append("entity_type")
                        e_vals.append("SQUIRE_CONCEPT")
                    elif "type" in ent_cols:
                        e_cols.append("type")
                        e_vals.append("SQUIRE_CONCEPT")
                    for ts_col in ("created_at", "updated_at"):
                        if ts_col in ent_cols:
                            e_cols.append(ts_col)
                            e_vals.append(now)
                    conn.execute(
                        f"INSERT INTO {ent_table} ({', '.join(e_cols)}) VALUES ({', '.join('?' for _ in e_cols)})",
                        e_vals,
                    )

        conn.commit()
        return True
    finally:
        conn.close()


def ingest_colony_to_graphiti(
    root: Path,
    *,
    risk_score: float | None = None,
    risk_label: str | None = None,
) -> dict[str, Any]:
    """Ingest Squire Colony index & triage stats into SQUIRE_COLONY and LADY_APIS Graphiti DBs."""
    base_dir = root if root.is_dir() else root.parent
    index_file = base_dir / ".colony" / "index.json"
    graphiti_dir = base_dir / "03_VAULT" / "memory" / "graphiti"
    if not graphiti_dir.is_dir():
        graphiti_dir = Path(__file__).resolve().parent.parent / "03_VAULT" / "memory" / "graphiti"

    triplets: list[tuple[str, str, str]] = []
    if index_file.is_file():
        try:
            data = json.loads(index_file.read_text(encoding="utf-8"))
            stats = data.get("stats", {})
            triplets.append(("SQUIRE_COLONY", "INDEXED_TOTAL_FILES", str(stats.get("total_files", 0))))
            triplets.append(("SQUIRE_COLONY", "INDEXED_TOTAL_SYMBOLS", str(stats.get("total_symbols", 0))))
            triplets.append(("SQUIRE_COLONY", "INDEXED_TOTAL_LINES", str(stats.get("total_lines", 0))))
            triplets.append(("LADY_APIS", "GOVERNS_RESEARCH_COLONY", "CLARITY_CORE_SQUIRE_COLONY"))
        except Exception:
            pass

    if risk_score is not None and risk_label:
        triplets.append(("SQUIRE_COLONY", "LATEST_TRIAGE_RISK", f"{risk_label}:{risk_score:.1f}"))

    inserted: dict[str, int] = {}
    for db_name in ("squire_colony_graphiti.db", "lady_apis_graphiti.db"):
        db_path = graphiti_dir / db_name
        count = 0
        for s, p, o in triplets:
            if upsert_graphiti_fact(db_path, s, p, o, source="squires.colony"):
                count += 1
        inserted[db_name] = count

    return {"ok": True, "triplets_considered": len(triplets), "inserted": inserted}
