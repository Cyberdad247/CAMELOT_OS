# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
"""Unit tests for Telephony ALPN, AudioSocket Bridge, and Cellular OOB Fabric layers.

Assimilated from AiPBX and Android SMS Gateway into:
- Cybertronia Reya Fabric Layer (02_FORGE/assimilation/reya/reya_fabric_layer.py)
- VPS Hermes Fabric Layer (control_plane/dispatch/vps_fabric_toggle.py)
- Sir Hermes Commander Fabric (control_plane/infra/hermes_commander_fabric.py)
"""

import base64
import struct
from pathlib import Path
import pytest

from control_plane.dispatch.vps_fabric_toggle import DynamicTopologyManager, TopologyMode
from control_plane.infra.hermes_commander_fabric import build_hermes_commander_fabric


import importlib.util
import sys

_fabric_path = Path(__file__).resolve().parents[1] / "02_FORGE" / "assimilation" / "reya" / "reya_fabric_layer.py"
_spec = importlib.util.spec_from_file_location("reya_fabric_layer", str(_fabric_path))
_reya_fabric_mod = importlib.util.module_from_spec(_spec)
sys.modules[_spec.name] = _reya_fabric_mod
_spec.loader.exec_module(_reya_fabric_mod)
ReyaUniversalFabric = _reya_fabric_mod.ReyaUniversalFabric


@pytest.fixture
def reya_fabric():
    return ReyaUniversalFabric()


@pytest.fixture
def vps_manager(tmp_path: Path):
    state_file = tmp_path / "vps_fabric_state.json"
    return DynamicTopologyManager(state_file=state_file)


# ------------------------------------------------------------------------------
# 1. CYBERTRONIA REYA FABRIC: LUHN & PII SCRUBBING TESTS
# ------------------------------------------------------------------------------

def test_luhn_checksum_validation(reya_fabric):
    # Valid Visa card number test vectors
    assert reya_fabric._luhn_checksum_valid("4532015112830366") is True
    # Invalid card number
    assert reya_fabric._luhn_checksum_valid("4532015112830367") is False
    # Non-card lengths
    assert reya_fabric._luhn_checksum_valid("12345") is False


def test_redact_pii_and_cards(reya_fabric):
    text_with_card = "Please charge credit card 4532-0151-1283-0366 for the subscription fee."
    redacted = reya_fabric.redact_pii_and_cards(text_with_card)
    assert "[REDACTED-CARD]" in redacted
    assert "4532-0151-1283-0366" not in redacted

    text_with_ssn = "Customer social security number is 123-45-6789."
    redacted_ssn = reya_fabric.redact_pii_and_cards(text_with_ssn)
    assert "[REDACTED-SSN]" in redacted_ssn
    assert "123-45-6789" not in redacted_ssn


# ------------------------------------------------------------------------------
# 2. CYBERTRONIA REYA FABRIC: BARGE-IN & SPEECH INTERRUPTION TESTS
# ------------------------------------------------------------------------------

def test_detect_speech_interruption(reya_fabric):
    # Silence frame (all zeros)
    silence_frame = b"\x00" * 320
    assert reya_fabric.detect_speech_interruption(silence_frame, energy_threshold=1200) is False

    # High energy speech frame (loud audio samples)
    loud_samples = [15000] * 160
    loud_frame = struct.pack("<160h", *loud_samples)
    assert reya_fabric.detect_speech_interruption(loud_frame, energy_threshold=1200) is True


# ------------------------------------------------------------------------------
# 3. CYBERTRONIA REYA FABRIC: KINETIC TELEPHONY ACTIONS
# ------------------------------------------------------------------------------

def test_execute_audiosocket_bridge_action(reya_fabric):
    loud_samples = [10000] * 160
    pcm_bytes = struct.pack("<160h", *loud_samples)
    pcm_b64 = base64.b64encode(pcm_bytes).decode("ascii")

    res = reya_fabric.execute_fabric_action(
        "audiosocket_bridge",
        {
            "call_uuid": "test_call_1234",
            "sample_rate": 8000,
            "pcm_base64": pcm_b64,
            "transcript": "My card is 4532015112830366 verify please.",
        },
    )
    assert res["status"] == "SUCCESS"
    assert res["action"] == "audiosocket_bridge"
    payload = res["result"]["telephony_payload"]
    assert payload["call_uuid"] == "test_call_1234"
    assert payload["sample_rate"] == 8000
    assert payload["barge_in_detected"] is True
    assert "[REDACTED-CARD]" in payload["scrubbed_transcript"]


def test_execute_cellular_sms_dispatch_action(reya_fabric):
    res = reya_fabric.execute_fabric_action(
        "cellular_sms_dispatch",
        {
            "recipient": "+15551234567",
            "message": "Authorization code for card 4532015112830366 is 9876",
            "sim_slot": 1,
        },
    )
    assert res["status"] == "SUCCESS"
    payload = res["result"]["telephony_payload"]
    assert payload["recipient"] == "+15551234567"
    assert payload["sim_slot"] == 1
    assert payload["cellular_carrier_ack"] is True
    assert "[REDACTED-CARD]" in payload["scrubbed_message"]


def test_execute_hitl_sms_verify_action(reya_fabric):
    res = reya_fabric.execute_fabric_action(
        "hitl_sms_verify",
        {"nonce": "NONCE_7F8A9B2C"},
    )
    assert res["status"] == "SUCCESS"
    payload = res["result"]["telephony_payload"]
    assert payload["nonce"] == "NONCE_7F8A9B2C"
    assert payload["gate_unlocked"] is True


def test_reya_fabric_status_includes_telephony_capabilities(reya_fabric):
    status = reya_fabric.get_status()
    caps = status.get("telephony_capabilities", [])
    assert "audiosocket_bridge" in caps
    assert "cellular_sms_dispatch" in caps
    assert "hitl_sms_verify" in caps
    assert "luhn_pii_scythe" in caps


# ------------------------------------------------------------------------------
# 4. VPS HERMES FABRIC: TOPOLOGY ROUTING & TELEPHONY STATUS
# ------------------------------------------------------------------------------

def test_vps_telephony_stream_routing(vps_manager: DynamicTopologyManager):
    # In default VPS_FOREFRONT mode, stream routes to vps_hub_kvm563
    route = vps_manager.route_telephony_stream(
        call_id="call_vps_001",
        caller="+15559876543",
        destination="hermes_apex_persona",
    )
    assert route["call_id"] == "call_vps_001"
    assert route["telephony_target_node"] == "vps_hub_kvm563"
    assert route["audiosocket_port"] == 8791
    assert route["alpn_port"] == 443
    assert route["luhn_redaction_enforced"] is True

    # When shifted to LOCAL_FOREFRONT, stream routes to cybertronia
    vps_manager.set_topology_mode(TopologyMode.LOCAL_FOREFRONT)
    route_local = vps_manager.route_telephony_stream(
        call_id="call_local_002",
        caller="+15559876543",
        destination="sonus_voice_persona",
    )
    assert route_local["telephony_target_node"] == "cybertronia"


def test_vps_telephony_fabric_status(vps_manager: DynamicTopologyManager):
    status = vps_manager.get_telephony_fabric_status()
    assert status["telephony_fabric_enabled"] is True
    assert status["alpn_port"] == 443
    assert status["audiosocket_port"] == 8791
    assert "coturn_relay:5349" in status["alpn_routes"]["non_alpn_turns"]
    assert "bifrost_gateway:3001" in status["alpn_routes"]["http_and_h2"]


# ------------------------------------------------------------------------------
# 5. SIR HERMES COMMANDER FABRIC TELEPHONY REGISTRATION
# ------------------------------------------------------------------------------

def test_hermes_commander_fabric_has_telephony_capabilities(tmp_path: Path):
    fabric = build_hermes_commander_fabric(root=tmp_path)
    caps = fabric.get("commander_capabilities", [])
    assert "telephony_alpn_multiplex" in caps
    assert "audiosocket_bridge" in caps
    assert "cellular_oob_gateway" in caps
    assert "luhn_privacy_scythe" in caps

    for knight_id, link in fabric["knight_links"].items():
        assert "telephony_fabric" in link
        assert link["telephony_fabric"]["alpn_port"] == 443
        assert link["telephony_fabric"]["luhn_redaction_enabled"] is True


# ------------------------------------------------------------------------------
# 6. ANDROID SMS TRANSCEIVER REAL DISPATCH & OFFLINE QUEUE
# ------------------------------------------------------------------------------

def test_android_sms_transceiver_offline_queue(tmp_path: Path):
    from control_plane.mesh.android_sms_transceiver import AndroidSmsTransceiver
    # Point transceiver to a mock unreachable port to verify queueing
    tx = AndroidSmsTransceiver(gateway_host="127.0.0.1", gateway_port=59999)
    res = tx.send_sms_direct(
        recipient="+12165864607",
        message="test sovereign message",
        queue_if_offline=True,
    )
    assert res["success"] is False
    assert res["status"] == "QUEUED_OFFLINE"
    assert res["queued"] is True
    assert res["recipient"] == "+12165864607"
    assert res["msg_id"] in tx.outbox
