# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.

import json
from pathlib import Path

from control_plane.infra.sir_octavian import _collect_wasm_sandbox
from control_plane.sandbox.wasmtime_runner import (
    NetWasmCollectorStrategy,
    WasmtimeSandboxRunner,
)


def test_netwasm_bump_allocator_execution(tmp_path: Path):
    runner = WasmtimeSandboxRunner(sandbox_state_dir=tmp_path)
    
    envelope = runner.execute_netwasm_component(
        task_id="task_netwasm_bump_001",
        payload={"query": "solve_proof_fast", "params": {"depth": 3}},
        strategy=NetWasmCollectorStrategy.BUMP.value,
    )
    
    assert envelope.status == "SUCCESS"
    assert envelope.error_message is None
    assert envelope.output_data is not None
    assert envelope.output_data["result"]["allocation_strategy"] == "Bump"
    assert envelope.output_data["result"]["zero_gc"] is True
    assert envelope.output_data["result"]["footprint_kb"] == 43.8
    assert envelope.output_data["result"]["cold_start_latency_ms"] < 1.0
    assert envelope.transcript_hash.startswith("sha256:")
    assert len(envelope.evidence_envelopes) == 1
    assert envelope.evidence_envelopes[0]["payload_redacted"]["zero_gc_active"] is True



def test_netwasm_compact_gc_execution(tmp_path: Path):
    runner = WasmtimeSandboxRunner(sandbox_state_dir=tmp_path)
    
    envelope = runner.execute_netwasm_component(
        task_id="task_netwasm_compact_002",
        payload={"query": "continuous_worker", "iterations": 10},
        strategy=NetWasmCollectorStrategy.COMPACT.value,
    )
    
    assert envelope.status == "SUCCESS"
    assert envelope.output_data["result"]["allocation_strategy"] == "Compact"
    assert envelope.output_data["result"]["zero_gc"] is False
    assert envelope.output_data["result"]["footprint_kb"] == 47.8


def test_netwasm_telemetry_aggregation(tmp_path: Path):
    runner = WasmtimeSandboxRunner(sandbox_state_dir=tmp_path)
    
    # Run bump
    runner.execute_netwasm_component(task_id="t1", payload={}, strategy="Bump")
    # Run compact
    runner.execute_netwasm_component(task_id="t2", payload={}, strategy="Compact")
    
    telemetry_file = tmp_path / "netwasm_telemetry.json"
    assert telemetry_file.exists()
    data = json.loads(telemetry_file.read_text(encoding="utf-8"))
    assert data["executions"] == 2
    assert data["strategies"]["Bump"] == 1
    assert data["strategies"]["Compact"] == 1
    assert len(data["recent_runs"]) == 2


def test_sir_octavian_wasm_sandbox_collector():
    metrics = _collect_wasm_sandbox()
    assert metrics["netwasm_enabled"] is True
    assert "runtime" in metrics
    assert "executions" in metrics
