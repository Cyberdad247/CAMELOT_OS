# SPDX-License-Identifier: MIT
"""Regression & continuous stability tests for CloudBrain R2-R5, P0 Squire ingest,
Vercel HTMX/WebGPU/WebMCP/WebLLM parity, and S26 hybrid Termux scripts."""

from __future__ import annotations

import json
import sqlite3
from pathlib import Path

from control_plane.mcp.cloudbrain_mcp_server import _canonical_knight_id
from scripts import s26_ssh_bridge
from squires.graphiti_ingest import ingest_colony_to_graphiti

REPO_ROOT = Path(__file__).resolve().parent.parent


def test_r2_canonical_knight_identity_aliases() -> None:
    assert _canonical_knight_id("SIR_HELIO") == "SIR_HELIOS"
    assert _canonical_knight_id("sir_helio") == "SIR_HELIOS"
    assert _canonical_knight_id("HELIOS") == "SIR_HELIOS"
    assert _canonical_knight_id("ANTIGRAVITY") == "SIR_HELIOS"
    assert _canonical_knight_id("LADY_MNEMOSYNE_\u03a9") == "LADY_MNEMOSYNE"
    assert _canonical_knight_id("LADY_MNEMOSYNE_OMEGA") == "LADY_MNEMOSYNE"
    assert _canonical_knight_id("LADY_APIS") == "LADY_APIS"


def test_p0_squire_colony_graphiti_ingestion_idempotent(tmp_path: Path) -> None:
    colony_dir = tmp_path / ".colony"
    colony_dir.mkdir(parents=True)
    (colony_dir / "index.json").write_text(
        json.dumps({"stats": {"total_files": 123, "total_symbols": 456, "total_lines": 7890}}),
        encoding="utf-8",
    )

    gdir = tmp_path / "03_VAULT" / "memory" / "graphiti"
    gdir.mkdir(parents=True)
    for db_name in ("squire_colony_graphiti.db", "lady_apis_graphiti.db"):
        conn = sqlite3.connect(str(gdir / db_name))
        conn.execute(
            "CREATE TABLE entities (id INTEGER PRIMARY KEY, name TEXT UNIQUE NOT NULL, category TEXT NOT NULL, created_at TEXT)"
        )
        conn.execute(
            "CREATE TABLE temporal_facts (id INTEGER PRIMARY KEY, subject TEXT, predicate TEXT, object TEXT, source TEXT, created_at TEXT)"
        )
        conn.commit()
        conn.close()

    r1 = ingest_colony_to_graphiti(tmp_path, risk_score=12.5, risk_label="LOW")
    assert r1["ok"] is True
    assert r1["inserted"]["squire_colony_graphiti.db"] == 5
    assert r1["inserted"]["lady_apis_graphiti.db"] == 5

    # Second run with identical stats must be 100% idempotent (0 duplicates)
    r2 = ingest_colony_to_graphiti(tmp_path, risk_score=12.5, risk_label="LOW")
    assert r2["inserted"]["squire_colony_graphiti.db"] == 0
    assert r2["inserted"]["lady_apis_graphiti.db"] == 0


def test_vercel_hybrid_pwa_config_and_assets_present() -> None:
    orb_root = REPO_ROOT / "apps" / "excalibur-s26-orb"
    vercel_cfg = json.loads((orb_root / "vercel.json").read_text(encoding="utf-8"))
    sources = [r["source"] for r in vercel_cfg.get("rewrites", [])]
    assert "/hybrid" in sources
    assert "/htmx" in sources
    assert "/orb" in sources

    headers_map = {h["source"]: h["headers"] for h in vercel_cfg.get("headers", [])}
    hybrid_hdrs = {h["key"]: h["value"] for h in headers_map.get("/hybrid/(.*)", [])}
    assert hybrid_hdrs.get("Cross-Origin-Opener-Policy") == "same-origin"
    assert hybrid_hdrs.get("Cross-Origin-Embedder-Policy") == "credentialless"

    for rel in (
        "package.json",
        "api/htmx/hud.js",
        "api/htmx/rune.js",
        "api/htmx/topology.js",
        "dist/hybrid/index.html",
        "dist/hybrid/hybrid-engine.js",
    ):
        assert (orb_root / rel).is_file(), f"Missing {rel}"


def test_s26_hybrid_bootstrap_and_ssh_bridge_integrity() -> None:
    bootstrap = (REPO_ROOT / "scripts" / "s26_termux_bootstrap.sh").read_text(encoding="utf-8")
    assert "127.0.0.1" in bootstrap
    assert "8765" in bootstrap
    assert "start-camelot-s26.sh" in bootstrap
    assert "s26_heartbeat" in bootstrap
    assert "BEGIN OPENSSH PRIVATE KEY" not in bootstrap

    one_liner = s26_ssh_bridge.termux_one_liner()
    assert "openssh" in one_liner
    assert "sshd" in one_liner
    assert "BEGIN OPENSSH PRIVATE KEY" not in one_liner
