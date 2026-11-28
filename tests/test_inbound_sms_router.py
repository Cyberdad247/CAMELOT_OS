# SPDX-License-Identifier: MIT
"""
Tests for Inbound SMS Router (Excalibur ↔ Knights Communication Vector)
"""

import json
import tempfile
import time
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

from control_plane.mesh.inbound_sms_router import (
    InboundSmsRouter,
    process_webhook_payload,
)
from control_plane.security.hitl_sms_gate import HitlSmsGate, PendingApproval


@pytest.fixture
def temp_env():
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = Path(tmpdir)
        log_file = tmp_path / "inbound_log.jsonl"
        yield tmp_path, log_file


def test_authorization_check(temp_env):
    _, log_file = temp_env
    mock_transceiver = MagicMock()
    mock_transceiver.send_sms.return_value = {"success": True}

    router = InboundSmsRouter(
        transceiver=mock_transceiver,
        authorized_numbers=["+12165864607", "+12165550199"],
        log_file=log_file,
    )

    # Authorized sender
    assert router.is_authorized("+12165864607") is True
    assert router.is_authorized("2165864607") is True

    # Unauthorized sender
    assert router.is_authorized("+19999999999") is False

    res = router.route_incoming_message(
        sender="+19999999999",
        message_text="//STATUS",
        auto_reply=False,
    )
    assert res.handled is False
    assert res.action == "UNAUTHORIZED"


def test_route_ping_and_status(temp_env):
    _, log_file = temp_env
    mock_transceiver = MagicMock()
    mock_transceiver.send_sms.return_value = {"success": True}

    router = InboundSmsRouter(
        transceiver=mock_transceiver,
        authorized_numbers=["+12165864607"],
        log_file=log_file,
    )

    # 1. PING
    res_ping = router.route_incoming_message(
        sender="+12165864607",
        message_text="//PING",
        auto_reply=True,
    )
    assert res_ping.handled is True
    assert res_ping.action == "PING_PONG"
    assert "PONG" in res_ping.reply_text
    assert res_ping.reply_sent is True

    # 2. STATUS
    res_status = router.route_incoming_message(
        sender="+12165864607",
        message_text="//STATUS",
        auto_reply=True,
    )
    assert res_status.handled is True
    assert res_status.action == "SYSTEM_STATUS"
    assert "Node RAM" in res_status.reply_text


def test_route_helios_and_help(temp_env):
    _, log_file = temp_env
    mock_transceiver = MagicMock()
    mock_transceiver.send_sms.return_value = {"success": True}

    router = InboundSmsRouter(
        transceiver=mock_transceiver,
        authorized_numbers=["+12165864607"],
        log_file=log_file,
    )

    # HELP
    res_help = router.route_incoming_message(
        sender="+12165864607",
        message_text="//HELP",
        auto_reply=False,
    )
    assert res_help.handled is True
    assert "//STATUS" in res_help.reply_text

    # HELIOS query
    res_helios = router.route_incoming_message(
        sender="+12165864607",
        message_text="//HELIOS audit telemetry status",
        auto_reply=False,
    )
    assert res_helios.handled is True
    assert res_helios.action == "HELIOS_QUERY"
    assert "audit telemetry status" in res_helios.reply_text


def test_route_hitl_approval_and_rejection(temp_env):
    _, log_file = temp_env
    mock_transceiver = MagicMock()
    mock_transceiver.send_sms.return_value = {"success": True}

    hitl_gate = HitlSmsGate()
    # Create test nonces using _normalize_nonce
    nonce_app = "0x9B4F1A"
    norm_app = hitl_gate._normalize_nonce(nonce_app)
    hitl_gate.approvals[norm_app] = PendingApproval(
        nonce=norm_app,
        action_description="deploy_production_mesh",
        risk_score=75,
        requester_knight="SIR_HELIOS",
        phone_number="+12165864607",
        created_at=time.time(),
        expires_at=time.time() + 300,
        status="PENDING",
    )

    nonce_rej = "0x8C3D2E"
    norm_rej = hitl_gate._normalize_nonce(nonce_rej)
    hitl_gate.approvals[norm_rej] = PendingApproval(
        nonce=norm_rej,
        action_description="wipe_volatile_scratch",
        risk_score=90,
        requester_knight="MERLIN_Ω",
        phone_number="+12165864607",
        created_at=time.time(),
        expires_at=time.time() + 300,
        status="PENDING",
    )

    router = InboundSmsRouter(
        transceiver=mock_transceiver,
        hitl_gate=hitl_gate,
        authorized_numbers=["+12165864607"],
        log_file=log_file,
    )

    # Approve
    res_app = router.route_incoming_message(
        sender="+12165864607",
        message_text=f"//GO {nonce_app}",
        auto_reply=True,
    )
    assert res_app.handled is True
    assert res_app.action == "HITL_APPROVED"
    assert "APPROVED" in res_app.reply_text
    assert hitl_gate.check_status(nonce_app) == "APPROVED"

    # Reject
    res_rej = router.route_incoming_message(
        sender="+12165864607",
        message_text=f"//REJECT {nonce_rej}",
        auto_reply=True,
    )
    assert res_rej.handled is True
    assert res_rej.action == "HITL_REJECTED"
    assert "REJECTED" in res_rej.reply_text
    assert hitl_gate.check_status(nonce_rej) == "REJECTED"


def test_process_webhook_payload():
    mock_transceiver = MagicMock()
    mock_transceiver.send_sms.return_value = {"success": True}

    payload = {
        "event": "sms:received",
        "data": {
            "from": "+12165864607",
            "message": "//PING",
        },
    }

    # Should parse without error
    res = process_webhook_payload(payload)
    assert res is not None
    assert res.sender == "+12165864607"
    assert res.action == "PING_PONG"


def test_route_handshake(temp_env):
    _, log_file = temp_env
    mock_transceiver = MagicMock()
    mock_transceiver.send_sms.return_value = {"success": True}

    router = InboundSmsRouter(
        transceiver=mock_transceiver,
        authorized_numbers=["+12165864607"],
        log_file=log_file,
    )

    res = router.route_incoming_message(
        sender="+12165864607",
        message_text="//HANDSHAKE",
        auto_reply=True,
    )
    assert res.handled is True
    assert res.action == "BROTHERHOOD_HANDSHAKE"
    assert "Sir Heimdall 🤝 Sir-Muse Bonded" in res.reply_text
    assert "100.80.15.18" in res.reply_text
    assert res.reply_sent is True


def test_route_forge_and_factory(temp_env):
    _, log_file = temp_env
    mock_transceiver = MagicMock()
    mock_transceiver.send_sms.return_value = {"success": True}

    router = InboundSmsRouter(
        transceiver=mock_transceiver,
        authorized_numbers=["+12165864607"],
        log_file=log_file,
    )

    # 1. Empty //FORGE
    res_empty = router.route_incoming_message(
        sender="+12165864607",
        message_text="//FORGE",
        auto_reply=False,
    )
    assert res_empty.handled is True
    assert res_empty.action == "SYSTEM_FACTORY_COMMAND"
    assert "Command factory with" in res_empty.reply_text

    # 2. Forge Bifrost target
    res_bifrost = router.route_incoming_message(
        sender="+12165864607",
        message_text="//FORGE bifrost",
        auto_reply=False,
    )
    assert res_bifrost.handled is True
    assert res_bifrost.action == "SYSTEM_FACTORY_COMMAND"
    assert "bifrost" in res_bifrost.reply_text
    assert ("CAMELOT SYSTEM FACTORY" in res_bifrost.reply_text or "CAMELOT IRON GATE" in res_bifrost.reply_text)


def test_route_hermes(temp_env):
    _, log_file = temp_env
    mock_transceiver = MagicMock()
    mock_transceiver.send_sms.return_value = {"success": True}

    router = InboundSmsRouter(
        transceiver=mock_transceiver,
        authorized_numbers=["+12165864607"],
        log_file=log_file,
    )

    # 1. Empty //HERMES
    res_empty = router.route_incoming_message(
        sender="+12165864607",
        message_text="//HERMES",
        auto_reply=False,
    )
    assert res_empty.handled is True
    assert res_empty.action == "HERMES_PRIME_DISPATCH"
    assert "HERMES PRIME // VPS HUB" in res_empty.reply_text
    assert "SIR_MUSE" in res_empty.reply_text

    # 2. Hermes with intent
    res_intent = router.route_incoming_message(
        sender="+12165864607",
        message_text="//HERMES audit the mesh topology",
        auto_reply=False,
    )
    assert res_intent.handled is True
    assert res_intent.action == "HERMES_PRIME_DISPATCH"
    assert "HERMES PRIME ⚡ SIR MUSE HANDSHAKE" in res_intent.reply_text
    assert "S26 Mobile" in res_intent.reply_text


def test_route_reach(temp_env):
    _, log_file = temp_env
    mock_transceiver = MagicMock()
    mock_transceiver.send_sms.return_value = {"success": True}

    router = InboundSmsRouter(
        transceiver=mock_transceiver,
        authorized_numbers=["+12165864607"],
        log_file=log_file,
    )

    # 1. Empty //REACH
    res_empty = router.route_incoming_message(
        sender="+12165864607",
        message_text="//REACH",
        auto_reply=False,
    )
    assert res_empty.handled is True
    assert res_empty.action == "HERMES_AGENT_REACH"
    assert "HERMES REACH // AGENT-REACH" in res_empty.reply_text
    assert "SIR_MUSE" in res_empty.reply_text

    # 2. Mocked //REACH execution
    with patch.object(router, "_execute_agent_reach", return_value="[HERMES REACH // GITHUB] Intel mock"):
        res_mock = router.route_incoming_message(
            sender="+12165864607",
            message_text="//REACH github search camelot-os",
            auto_reply=False,
        )
        assert res_mock.handled is True
        assert res_mock.action == "HERMES_AGENT_REACH"
        assert "[HERMES REACH // GITHUB]" in res_mock.reply_text


