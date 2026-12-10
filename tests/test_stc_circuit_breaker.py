# SPDX-License-Identifier: MIT
"""
Unit Tests for Deterministic STC=3 Circuit Breaker & Heimdall FSM
"""

from __future__ import annotations

import json
from pathlib import Path

import pytest

from control_plane.security.stc_circuit_breaker import (
    BreakerState,
    HeimdallNodeState,
    STCCircuitBreaker,
    ViolationType,
)


@pytest.fixture
def temp_breaker(tmp_path: Path):
    state_file = tmp_path / "test_stc_nodes.json"
    audit_file = tmp_path / "test_stc_chain.jsonl"
    return STCCircuitBreaker(
        hmac_key=b"test_secret_key_12345",
        state_file=state_file,
        audit_file=audit_file,
    )


def test_initial_state(temp_breaker):
    node = temp_breaker.get_or_create_node("node-edge-01")
    assert node.stc_budget == 3
    assert node.node_state == HeimdallNodeState.HEALTHY
    assert node.breaker_state == BreakerState.CLOSED
    assert temp_breaker.is_route_allowed("node-edge-01") is True


def test_stc_decrement_and_state_transitions(temp_breaker):
    origin = "node-edge-01"

    # 1. First violation: Failed signature (3 -> 2: observed)
    state, breaker = temp_breaker.record_violation(
        origin_id=origin,
        violation_type=ViolationType.FAILED_SIGNATURE,
        detail="Invalid mTLS client certificate signature",
    )
    assert state == HeimdallNodeState.OBSERVED
    assert breaker == BreakerState.CLOSED
    assert temp_breaker.nodes[origin].stc_budget == 2
    assert temp_breaker.is_route_allowed(origin) is True

    # 2. Second violation: Schema violation (2 -> 1: suspect)
    state, breaker = temp_breaker.record_violation(
        origin_id=origin,
        violation_type=ViolationType.SCHEMA_VIOLATION,
        detail="Malformed JSON body in webhook payload",
    )
    assert state == HeimdallNodeState.SUSPECT
    assert breaker == BreakerState.CLOSED
    assert temp_breaker.nodes[origin].stc_budget == 1
    assert temp_breaker.is_route_allowed(origin) is True

    # 3. Third violation: Guard rejection (1 -> 0: quarantine & circuit breaker trips OPEN)
    state, breaker = temp_breaker.record_violation(
        origin_id=origin,
        violation_type=ViolationType.GUARD_REJECTION,
        detail="Unauthorized Iron Gate access attempt",
    )
    assert state == HeimdallNodeState.QUARANTINE
    assert breaker == BreakerState.OPEN
    assert temp_breaker.nodes[origin].stc_budget == 0
    # Route is now severed!
    assert temp_breaker.is_route_allowed(origin) is False


def test_hmac_sha256_audit_chain(temp_breaker):
    origin = "node-edge-02"

    for _ in range(3):
        temp_breaker.record_violation(
            origin_id=origin,
            violation_type=ViolationType.FAILED_SIGNATURE,
            detail="Signature mismatch",
        )

    # Read audit chain entries
    assert temp_breaker.audit_file.exists()
    with open(temp_breaker.audit_file, "r", encoding="utf-8") as f:
        entries = [json.loads(line) for line in f if line.strip()]

    assert len(entries) == 3
    # Verify cryptographic chain linking
    for i in range(1, len(entries)):
        assert entries[i]["prev_hash"] == entries[i - 1]["chain_hash"]
        assert len(entries[i]["chain_hash"]) == 64  # SHA256 hex string


def test_operator_recovery_reset(temp_breaker):
    origin = "node-edge-03"

    # Trip breaker
    for _ in range(3):
        temp_breaker.record_violation(
            origin_id=origin,
            violation_type=ViolationType.GUARD_REJECTION,
            detail="Guard trip",
        )
    assert temp_breaker.is_route_allowed(origin) is False

    # Sovereign operator reset
    res = temp_breaker.reset_origin(origin, operator_signature="OPERATOR_AUTH_VIZION_0x9B")
    assert res is True
    assert temp_breaker.nodes[origin].stc_budget == 3
    assert temp_breaker.nodes[origin].node_state == HeimdallNodeState.RECOVERED
    assert temp_breaker.nodes[origin].breaker_state == BreakerState.CLOSED
    assert temp_breaker.is_route_allowed(origin) is True
