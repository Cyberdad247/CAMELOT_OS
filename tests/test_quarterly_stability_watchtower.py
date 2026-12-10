# SPDX-License-Identifier: MIT
"""Systematic quarterly-in-24h (6h) stability & Watchtower/Watchdog Lead-Knight tests."""

from __future__ import annotations

import importlib.util
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path

from control_plane.infra import watchtower

REPO_ROOT = Path(__file__).resolve().parent.parent


def _load_stability_mod():
    spec = importlib.util.spec_from_file_location(
        "verify_continuous_stability_mod",
        REPO_ROOT / "scripts" / "verify_continuous_stability.py",
    )
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_gate_cloudbrain_parity_and_spark_seal_live() -> None:
    mod = _load_stability_mod()
    res = mod.gate_cloudbrain_parity_and_spark_seal()
    assert res["ok"] is True, res
    assert res["blind_nodes_count"] == 0
    assert res["sparks_verified"] >= 25
    assert res["spark_mismatches"] == []
    assert res["nlm_storage_present"] is True


def test_gate_native_pentad_and_lukas_live() -> None:
    mod = _load_stability_mod()
    res = mod.gate_native_pentad_and_lukas()
    assert res["ok"] is True, res
    assert res["native_pentad_gate"] is True
    assert res["lukas_cpp_diag_ok"] is True


def test_emit_watchtower_lead_knight_report_routes_failures(tmp_path: Path) -> None:
    mod = _load_stability_mod()
    receipt = {
        "status": "DEGRADED_FAIL",
        "ok": False,
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "gates": {
            "cloudbrain_parity_and_spark_seal": {"ok": False},
            "native_pentad_and_lukas": {"ok": True},
            "offline_bootstrap_bundle": {"ok": False},
        },
    }
    dispatch = mod.emit_watchtower_lead_knight_report(receipt, repo_root=tmp_path)
    assert dispatch["degraded_lead_knights"] == ["LADY_MNEMOSYNE", "LUKAS_OMEGA"]

    hb_lines = (tmp_path / "03_VAULT" / "runtime_state" / "harness_heartbeat.jsonl").read_text(encoding="utf-8").splitlines()
    assert len(hb_lines) == 1
    assert json.loads(hb_lines[0])["source"] == "watchtower_quarterly_stability"

    dg = json.loads((tmp_path / "logs" / "defense_grid" / "watchtower_quarterly_status.json").read_text(encoding="utf-8"))
    assert dg["degraded_lead_knights"] == ["LADY_MNEMOSYNE", "LUKAS_OMEGA"]


def test_watchtower_check_quarterly_stability_states(tmp_path: Path) -> None:
    # 1. MISSING
    r_missing = watchtower.check_quarterly_stability(home=tmp_path)
    assert r_missing["status"] == "MISSING"
    assert r_missing["ok"] is False

    rt = tmp_path / "03_VAULT" / "runtime_state"
    rt.mkdir(parents=True)
    receipt_path = rt / "continuous_stability_latest.json"

    # 2. STABLE_PASS
    receipt_path.write_text(
        json.dumps(
            {
                "status": "STABLE_PASS",
                "ok": True,
                "timestamp_utc": datetime.now(timezone.utc).isoformat(),
                "gates": {
                    "cloudbrain_parity_and_spark_seal": {"ok": True},
                    "native_pentad_and_lukas": {"ok": True},
                },
            }
        ),
        encoding="utf-8",
    )
    r_ok = watchtower.check_quarterly_stability(home=tmp_path)
    assert r_ok["status"] == "STABLE_PASS"
    assert r_ok["ok"] is True
    assert r_ok["degraded_lead_knights"] == []

    # 3. DEGRADED_FAIL -> exact Lead Knight routing
    receipt_path.write_text(
        json.dumps(
            {
                "status": "DEGRADED_FAIL",
                "ok": False,
                "timestamp_utc": datetime.now(timezone.utc).isoformat(),
                "gates": {
                    "cloudbrain_parity_and_spark_seal": {"ok": False},
                    "native_pentad_and_lukas": {"ok": False},
                },
            }
        ),
        encoding="utf-8",
    )
    r_deg = watchtower.check_quarterly_stability(home=tmp_path)
    assert r_deg["status"] == "DEGRADED_FAIL"
    assert r_deg["degraded_lead_knights"] == ["LADY_MNEMOSYNE", "MERLIN_OMEGA"]

    # 4. STALE_CRON (>7h since last 6-hour quarterly run -> alerts LUKAS_OMEGA)
    stale_ts = (datetime.now(timezone.utc) - timedelta(hours=8)).isoformat()
    receipt_path.write_text(
        json.dumps(
            {
                "status": "STABLE_PASS",
                "ok": True,
                "timestamp_utc": stale_ts,
                "gates": {"native_pentad_and_lukas": {"ok": True}},
            }
        ),
        encoding="utf-8",
    )
    r_stale = watchtower.check_quarterly_stability(home=tmp_path, max_age_hours=7.0)
    assert r_stale["status"] == "STALE_CRON"
    assert r_stale["ok"] is False
    assert "LUKAS_OMEGA" in r_stale["degraded_lead_knights"]
