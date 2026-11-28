# SPDX-License-Identifier: MIT
"""
Tests for Muse Frontier Telephony Bridge (Bifrost ↔ OpenMuse 100.80.15.18 ↔ Excalibur S26 Ultra)
"""

import json
from pathlib import Path
from unittest.mock import MagicMock

import pytest

from control_plane.mesh.inbound_sms_router import InboundSmsRouter
from control_plane.mesh.muse_frontier_bridge import (
    MuseBridgeTask,
    MuseFrontierBridge,
)
from control_plane.security.hitl_sms_gate import HitlSmsGate, PendingApproval


@pytest.fixture
def temp_log(tmp_path: Path) -> Path:
    return tmp_path / "frontier_tasks.jsonl"


@pytest.fixture
def mock_transceiver() -> MagicMock:
    transceiver = MagicMock()
    transceiver.send_sms.return_value = {"success": True, "message_id": "test-sms-1"}
    return transceiver


@pytest.fixture
def mock_hitl_gate() -> MagicMock:
    gate = MagicMock()
    gate.request_approval.return_value = PendingApproval(
        nonce="0xABC123",
        action_description="Muse test action",
        risk_score=85,
        requester_knight="LUKAS_OMEGA",
        phone_number="+12165864607",
        created_at=1000.0,
        expires_at=1300.0,
        status="PENDING",
    )
    return gate


@pytest.fixture
def bridge(mock_transceiver: MagicMock, mock_hitl_gate: MagicMock, temp_log: Path) -> MuseFrontierBridge:
    return MuseFrontierBridge(
        node_ip="100.80.15.18",
        node_port=8400,
        operator_phone="+12165864607",
        transceiver=mock_transceiver,
        hitl_gate=mock_hitl_gate,
        log_file=temp_log,
    )


def test_telemetry_respects_node_ram_ceiling(bridge: MuseFrontierBridge) -> None:
    telemetry = bridge.get_telemetry()
    assert telemetry["online"] is True
    assert telemetry["ip"] == "100.80.15.18"
    assert telemetry["governing_knight"] == "LUKAS_OMEGA"
    assert telemetry["ram_limit_mb"] == 4096  # Global Law 03: 4GB Node limit
    assert telemetry["cartridge_limit_mb"] == 512  # OpenMuse Cartridge allocation
    assert telemetry["ram_used_mb"] <= 512
    assert telemetry["active_tasks_count"] == 0
    assert telemetry["pending_approvals_count"] == 0


def test_safe_task_execution(bridge: MuseFrontierBridge, mock_hitl_gate: MagicMock) -> None:
    res = bridge.dispatch_task("Inspect open ports and list running micro-daemons")
    assert res["status"] == "COMPLETED"
    assert res["risk"] < 50
    assert "Landlock sandbox" in res["output"]
    # Safe tasks do not trigger HitlSmsGate
    mock_hitl_gate.request_approval.assert_not_called()


def test_high_risk_task_triggers_hitl_sms_gate(bridge: MuseFrontierBridge, mock_hitl_gate: MagicMock) -> None:
    res = bridge.dispatch_task("rm -rf /var/log && delete system credentials")
    assert res["status"] == "PENDING_APPROVAL"
    assert res["risk"] >= 50
    assert res["nonce"] == "0xABC123"
    assert res["sms_paged"] is True
    mock_hitl_gate.request_approval.assert_called_once()


def test_resolve_approval_by_nonce(bridge: MuseFrontierBridge) -> None:
    res = bridge.dispatch_task("exec arbitrary shell script to deploy container")
    assert res["status"] == "PENDING_APPROVAL"
    nonce = res["nonce"]

    # Approve
    resolved = bridge.resolve_approval(nonce, allowed=True, resolved_by="sms_operator")
    assert resolved is not None
    assert resolved["status"] == "COMPLETED"
    assert "Landlock sandbox" in resolved["output"]

    # Check telemetry reflects 0 pending
    telemetry = bridge.get_telemetry()
    assert telemetry["pending_approvals_count"] == 0


def test_resolve_approval_rejection(bridge: MuseFrontierBridge) -> None:
    res = bridge.dispatch_task("format root disk partition")
    assert res["status"] == "PENDING_APPROVAL"
    nonce = res["nonce"]

    # Reject
    resolved = bridge.resolve_approval(nonce, allowed=False, resolved_by="sms_operator")
    assert resolved is not None
    assert resolved["status"] == "REJECTED"
    assert "Zero state mutation" in resolved["output"]


def test_inbound_sms_router_routes_muse_commands(
    bridge: MuseFrontierBridge,
    mock_transceiver: MagicMock,
    mock_hitl_gate: MagicMock,
    tmp_path: Path,
) -> None:
    router = InboundSmsRouter(
        transceiver=mock_transceiver,
        hitl_gate=mock_hitl_gate,
        muse_bridge=bridge,
        authorized_numbers=["+12165864607"],
        log_file=tmp_path / "inbound.jsonl",
    )

    # 1. Test low-risk //MUSE dispatch
    res1 = router.route_incoming_message("+12165864607", "//MUSE list workspace status", auto_reply=True)
    assert res1.handled is True
    assert res1.action == "MUSE_DISPATCH"
    assert "OpenMuse" in res1.reply_text
    assert "COMPLETED" in res1.reply_text

    # 2. Test high-risk //MUSE dispatch requiring Iron Gate approval
    res2 = router.route_incoming_message("+12165864607", "//MUSE wipe all temporary containers", auto_reply=True)
    assert res2.handled is True
    assert res2.action == "MUSE_DISPATCH"
    assert "0xABC123" in res2.reply_text
    assert "//GO" in res2.reply_text
