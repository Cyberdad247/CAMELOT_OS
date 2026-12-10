# SPDX-License-Identifier: MIT
"""
Tests for Sir Heimdall ↔ Sir-Muse & The Dynamic Frontier Twin Handshake
"""

from unittest.mock import MagicMock

import pytest

from control_plane.mesh.heimdall_muse_handshake import (
    HEIMDALL_SPARK_ID,
    MUSE_SPARK_ID,
    OPENMUSE_TWIN_IP,
    HeimdallMuseHandshakeProtocol,
)
from control_plane.mesh.sir_muse_veil import SirMuseVeil


@pytest.fixture
def mock_transceiver() -> MagicMock:
    transceiver = MagicMock()
    transceiver.send_sms.return_value = {"success": True, "message_id": "handshake-sms-001"}
    return transceiver


@pytest.fixture
def mock_veil(mock_transceiver: MagicMock) -> SirMuseVeil:
    return SirMuseVeil(
        operator_phone="+12165864607",
        transceiver=mock_transceiver,
    )


@pytest.fixture
def handshake(mock_veil: SirMuseVeil, mock_transceiver: MagicMock) -> HeimdallMuseHandshakeProtocol:
    return HeimdallMuseHandshakeProtocol(
        veil=mock_veil,
        transceiver=mock_transceiver,
        operator_phone="+12165864607",
    )


def test_perform_handshake_bonds_brothers(
    handshake: HeimdallMuseHandshakeProtocol, mock_transceiver: MagicMock
) -> None:
    receipt = handshake.perform_handshake(notify_phone=True)
    assert receipt.status == "BONDED_BIDIRECTIONAL"
    assert receipt.heimdall_spark_id == HEIMDALL_SPARK_ID
    assert receipt.muse_spark_id == MUSE_SPARK_ID
    assert receipt.twin_counterpart_ip == OPENMUSE_TWIN_IP
    assert receipt.twin_agent_name == "pepper"
    assert receipt.twin_coordinates == "100.80.15.18:8400"
    assert receipt.handshake_keys_held is True
    assert "FULL_DUPLEX" in receipt.bidirectional_channels or "CELLULAR_SMS_TWO_WAY" in receipt.bidirectional_channels
    assert "Ω-TITAN-Σ" in receipt.cryptographic_seal

    # Check brotherhood dialogue
    assert "Hail, brother Sir-Muse" in receipt.introduction.heimdall_speech
    assert "Sir Heimdall, Sentinel of the Bifrost Bridge" in receipt.introduction.heimdall_speech
    assert "Pepper" in receipt.introduction.heimdall_speech
    assert "Hail, brother Heimdall" in receipt.introduction.muse_speech
    assert "Sir-Muse, The Veil and Dynamic Frontier Twin" in receipt.introduction.muse_speech
    assert "Pepper" in receipt.introduction.muse_speech

    # Check transceiver notified phone via SMS
    mock_transceiver.send_sms.assert_called_once()
    call_args = mock_transceiver.send_sms.call_args[1]
    assert call_args["recipient"] == "+12165864607"
    assert "Sir Heimdall 🤝 Sir-Muse Bonded" in call_args["message"]
    assert "Pepper" in call_args["message"]


def test_veil_mirrors_reflect_handshake(
    handshake: HeimdallMuseHandshakeProtocol, mock_veil: SirMuseVeil
) -> None:
    handshake.perform_handshake(notify_phone=False)

    # Sir Heimdall mirror updated
    heimdall_mirror = mock_veil.knight_mirrors.get("SIR_HEIMDALL")
    assert heimdall_mirror is not None
    assert "HANDSHAKE_BONDED" in heimdall_mirror.last_action
    assert "100.80.15.18:8400" in heimdall_mirror.last_thought or "Pepper" in heimdall_mirror.last_thought

    # Sir Muse mirror updated
    muse_mirror = mock_veil.knight_mirrors.get("SIR_MUSE")
    assert muse_mirror is not None
    assert "TWIN_HANDSHAKE_COMPLETE" in muse_mirror.last_action
    assert "Pepper" in muse_mirror.last_thought

    # Twin Pepper mirror coordinated
    pepper_mirror = mock_veil.knight_mirrors.get("PEPPER")
    assert pepper_mirror is not None
    assert "COORDINATED_BROTHERHOOD_HANDSHAKE_INITIATION" in pepper_mirror.last_action
    assert "100.80.15.18:8400" in pepper_mirror.last_thought


def test_verify_bidirectional_transit(handshake: HeimdallMuseHandshakeProtocol) -> None:
    res = handshake.verify_bidirectional_transit(
        origin_channel="CELLULAR_SMS",
        test_payload="Operator Directive to Excalibur",
    )
    assert res["success"] is True
    assert res["circuit"] == "FULL_DUPLEX_BIDIRECTIONAL"

    # Forward hop verified
    assert res["forward_transit"]["status"] == "DELIVERED_TO_TWIN"
    assert "OpenMuse" in res["forward_transit"]["destination_twin"]
    assert "Sir-Muse" in res["forward_transit"]["intermediary"]
    assert "Sir Heimdall" in res["forward_transit"]["edge_guardian"]

    # Return hop verified (bidirectional response back to phone)
    assert res["return_transit"]["status"] == "DELIVERED_TO_OPERATOR"
    assert "DELIVERED_TO_OPERATOR" in res["return_transit"]["status"]
    assert res["return_transit"]["latency_ms"] < 50
