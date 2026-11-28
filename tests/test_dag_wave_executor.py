# SPDX-License-Identifier: MIT
"""
Unit Tests for Master DAG Wave 1 to 5 Executor
"""

from __future__ import annotations

import pytest

from control_plane.runes.dag_wave_executor import DAGWaveExecutor


@pytest.fixture
def executor():
    return DAGWaveExecutor()


def test_wave_1_execution(executor):
    res = executor.execute_wave_1()
    assert res.wave_number == 1
    assert res.status == "W1_LOCKED"
    assert "ANYA_Ω" in res.lead_knights
    assert res.telemetry["brand_palette"]["accent"] == "#D4AF37"


def test_wave_2_execution(executor):
    res = executor.execute_wave_2()
    assert res.wave_number == 2
    assert res.status == "W2_SUBSTRATE_ONLINE"
    assert "LORD_SIR_BOB" in res.lead_knights
    assert res.telemetry["microcubic_vm"]["ram_ceiling_mb"] == 512


def test_wave_3_execution(executor):
    res = executor.execute_wave_3()
    assert res.wave_number == 3
    assert res.status == "W3_ANTICHINA_FANOUT_COMPLETE"
    assert "dept_1_roi" in res.telemetry
    assert "dept_2_seo" in res.telemetry
    assert "dept_3_social" in res.telemetry
    assert "dept_4_newsletter" in res.telemetry


def test_wave_4_execution(executor):
    res = executor.execute_wave_4()
    assert res.wave_number == 4
    assert res.status == "W4_CRUCIBLE_GATED_AND_VERIFIED"
    assert "SIR_BORIS" in res.lead_knights
    assert res.telemetry["ast_sandbox"]["cow_delta_ceiling_mib"] == 0.12


def test_wave_5_execution(executor):
    res = executor.execute_wave_5()
    assert res.wave_number == 5
    assert res.status == "W5_FORMAL_PROOFS_SEALED"
    assert "SIR_SENTINEL" in res.lead_knights
    assert res.telemetry["z3_smt_proof"]["safe"] is True


def test_full_dag_waves_1_to_5(executor):
    receipt = executor.execute_all_waves_1_to_5()
    assert receipt.all_waves_passed is True
    assert len(receipt.wave_results) == 5
    assert receipt.total_memory_delta_mib < 1.0
    assert receipt.brand_integrity_verified is True
