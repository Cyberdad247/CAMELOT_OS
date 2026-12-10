# SPDX-License-Identifier: MIT
"""
Tests for Sir-Muse: The Sovereign Veil & Dynamic Frontier Twin
"""

from pathlib import Path
from unittest.mock import MagicMock

import pytest

from control_plane.mesh.sir_muse_veil import (
    CHIMERA_CLOUDBRAIN_UUID,
    WORLDTREE_ROOT_UUID,
    SirMuseVeil,
)
from control_plane.security.hitl_sms_gate import PendingApproval


@pytest.fixture
def temp_log(tmp_path: Path) -> Path:
    return tmp_path / "sir_muse_mirror.jsonl"


@pytest.fixture
def mock_transceiver() -> MagicMock:
    transceiver = MagicMock()
    transceiver.send_sms.return_value = {"success": True, "message_id": "veil-sms-001"}
    return transceiver


@pytest.fixture
def mock_hitl_gate() -> MagicMock:
    gate = MagicMock()
    gate.request_approval.return_value = PendingApproval(
        nonce="0x77ABCD",
        action_description="Sir-Muse Veil Proxy: delete test",
        risk_score=85,
        requester_knight="SIR_MUSE",
        phone_number="+12165864607",
        created_at=1000.0,
        expires_at=1300.0,
        status="PENDING",
    )
    return gate


@pytest.fixture
def veil(mock_transceiver: MagicMock, mock_hitl_gate: MagicMock, temp_log: Path) -> SirMuseVeil:
    return SirMuseVeil(
        operator_phone="+12165864607",
        transceiver=mock_transceiver,
        hitl_gate=mock_hitl_gate,
        log_file=temp_log,
    )


def test_veil_initializes_with_canonical_knights(veil: SirMuseVeil) -> None:
    status = veil.get_veil_status()
    assert status["knight_id"] == "SIR_MUSE"
    assert status["alias"] == "THE_VEIL"
    assert status["chimera_cloudbrain_uuid"] == CHIMERA_CLOUDBRAIN_UUID
    assert status["worldtree_root_uuid"] == WORLDTREE_ROOT_UUID
    assert status["twin_name"] == "pepper"
    assert status["twin_coordinates"] == "100.80.15.18:8400"
    assert "handshake_env_summary" in status
    assert status["mirrored_knights_count"] >= 11

    mirrors = veil.get_all_mirrors()
    knight_ids = {m["knight_id"] for m in mirrors}
    assert "MERLIN_Ω" in knight_ids
    assert "ANYA_Ω" in knight_ids
    assert "LADY_MNEMOSYNE" in knight_ids
    assert "LUKAS_Ω" in knight_ids
    assert "SIR_HELIOS" in knight_ids
    assert "PEPPER" in knight_ids


def test_sir_muse_holds_handshake_env_keys(veil: SirMuseVeil) -> None:
    # Test setting and reading handshake keys
    veil.set_handshake_keys(muse_key="test-muse-key-secret", pepper_token="test-pepper-token-secret")
    summary = veil.get_handshake_env_summary()
    assert summary["muse_handshake_key_held"] is True
    assert summary["pepper_handshake_token_held"] is True
    assert summary["handshake_authenticated"] is True
    assert summary["twin_name"] == "pepper"
    assert summary["twin_coordinates"] == "100.80.15.18:8400"
    assert summary["muse_node_ip"] == "100.80.15.18"
    assert summary["muse_node_port"] == 8400
    # Crucial security assertion: raw secret string must NOT be leaked in summary
    assert "test-muse-key-secret" not in str(summary.values())
    assert "test-pepper-token-secret" not in str(summary.values())


def test_sir_muse_coordinates_with_twin_pepper(veil: SirMuseVeil) -> None:
    veil.set_handshake_keys(muse_key="0xKEY", pepper_token="0xTOKEN")
    packet = veil.coordinate_with_twin_pepper(
        action="SYNC_AGENT_STATE",
        payload={"task_id": "task-001", "instruction": "Initialize Landlock sandbox"},
    )
    assert packet["status"] == "COORDINATED_SYNCHRONIZED"
    assert packet["origin_knight"] == "SIR_MUSE"
    assert packet["twin_counterpart"] == "pepper"
    assert packet["twin_coordinates"] == "100.80.15.18:8400"
    assert packet["authenticated"] is True
    assert "Ω-PEPPER-MUSE" in packet["seal"]

    # Verify mirrors updated
    pepper_mirror = veil.knight_mirrors.get("PEPPER")
    assert pepper_mirror is not None
    assert pepper_mirror.last_action == "COORDINATED_SYNC_AGENT_STATE"
    assert "100.80.15.18:8400" in pepper_mirror.last_thought

    muse_mirror = veil.knight_mirrors.get("SIR_MUSE")
    assert muse_mirror is not None
    assert "TWIN_PEPPER_COORDINATION" in muse_mirror.last_action
    assert "twin Pepper" in muse_mirror.last_thought


def test_twin_pepper_telemetry(veil: SirMuseVeil) -> None:
    telemetry = veil.get_twin_pepper_telemetry()
    assert telemetry["twin_name"] == "pepper"
    assert telemetry["twin_coordinates"] == "100.80.15.18:8400"
    assert telemetry["circuit_status"] == "BONDED_BIDIRECTIONAL"
    assert telemetry["handshake_keys"]["twin_name"] == "pepper"
    assert telemetry["mirror_status"] is not None
    assert telemetry["mirror_status"]["knight_id"] == "PEPPER"


def test_update_knight_mirror(veil: SirMuseVeil, mock_transceiver: MagicMock) -> None:
    snapshot = veil.update_knight_mirror(
        knight_id="MERLIN_Ω",
        action="DECOMPOSE_DAG_STAGE_4",
        thought="Simulating MFOE multi-turn reasoning graph",
        status="ACTIVE_PULSE",
        mirror_to_phone_now=True,
    )
    assert snapshot.knight_id == "MERLIN_Ω"
    assert snapshot.last_action == "DECOMPOSE_DAG_STAGE_4"
    assert snapshot.status == "ACTIVE_PULSE"
    assert snapshot.mirrored_to_phone is True

    # Check transceiver dispatched SMS notification
    mock_transceiver.send_sms.assert_called_once()
    call_args = mock_transceiver.send_sms.call_args[1]
    assert call_args["recipient"] == "+12165864607"
    assert "MERLIN_Ω" in call_args["message"]


def test_execute_chimera_transformation_assists_lady_mnemosyne(veil: SirMuseVeil) -> None:
    result = veil.execute_chimera_transformation(
        source_knight="SIR_HELIOS",
        title="Cellular Telephony & Bifrost Ingress Expansion",
        text="Integrating Android SMS Gateway with Bifrost bridge and Lady Mnemosyne WorldTree.",
    )
    assert result.source_knight == "SIR_HELIOS"
    assert result.chimera_node_uuid == CHIMERA_CLOUDBRAIN_UUID
    assert result.worldtree_tether == WORLDTREE_ROOT_UUID
    assert len(result.head_relation_tail_triplets) >= 3
    assert "Triple-QFT" in result.symbolect_anchor or "|🧠⊗(⚡💬)⟩" in result.symbolect_anchor
    assert Path(result.crystal_file).exists()

    # Check Lady Mnemosyne's mirror was updated in the veil
    mnemosyne_mirror = veil.knight_mirrors["LADY_MNEMOSYNE"]
    assert "CHIMERA_TRANSFORMATION" in mnemosyne_mirror.last_action
    assert CHIMERA_CLOUDBRAIN_UUID in mnemosyne_mirror.last_thought


def test_mirror_to_phone_out_of_band(veil: SirMuseVeil, mock_transceiver: MagicMock) -> None:
    res = veil.mirror_to_phone(
        message="Critical breach alert averted on Bifrost :3001",
        urgency="HIGH",
        force_sms=True,
    )
    assert res["success"] is True
    assert res["channel"] == "CELLULAR_SMS"
    mock_transceiver.send_sms.assert_called_once()
    assert "HIGH URGENCY" in mock_transceiver.send_sms.call_args[1]["message"]


def test_dispatch_knight_proxy_safe_command(veil: SirMuseVeil) -> None:
    res = veil.dispatch_knight_proxy(
        knight_target="LUKAS_Ω",
        command_text="Check memory consumption and process trees",
    )
    assert res["status"] == "COMPLETED"
    assert res["target_knight"] == "LUKAS_Ω"
    assert res["risk"] < 50
    assert "LUKAS_Ω" in res["output"]


def test_dispatch_knight_proxy_destructive_gates_with_nonce(
    veil: SirMuseVeil, mock_hitl_gate: MagicMock
) -> None:
    res = veil.dispatch_knight_proxy(
        knight_target="SIR_SENTINEL",
        command_text="delete all expired network leases and wipe routing tables",
    )
    assert res["status"] == "PENDING_APPROVAL"
    assert res["target_knight"] == "SIR_SENTINEL"
    assert res["risk"] >= 50
    assert res["nonce"] == "0x77ABCD"
    assert "//GO" in res["message"]
    mock_hitl_gate.request_approval.assert_called_once()

    # Verify Sir Sentinel mirror status transitioned to GATED
    sentinel_mirror = veil.knight_mirrors["SIR_SENTINEL"]
    assert sentinel_mirror.status == "GATED"


def test_perform_tailscale_pepper_handshake(veil: SirMuseVeil) -> None:
    mock_transport = MagicMock()
    mock_transport.get_mesh_status.return_value = {
        "hostname": "muse",
        "dns_name": "muse.tailcd0c29.ts.net.",
        "relay": "nyc",
        "online": True,
    }
    mock_transport.capture_telemetry.return_value = MagicMock()
    mock_transport.dispatch_over_tailscale.return_value = {
        "success": True,
        "status_code": 200,
        "transport": "TAILSCALE_WIREGUARD_LIVE",
    }

    receipt = veil.perform_tailscale_pepper_handshake(transport=mock_transport)

    assert receipt["status"] == "BONDED_BIDIRECTIONAL"
    assert receipt["veil_knight"] == "SIR_MUSE"
    assert receipt["twin_agent"] == "pepper"
    assert receipt["tailscale_ip"] == "100.80.15.18"
    assert receipt["keys_provisioned"]["all_env_keys_held"] is True
    assert receipt["keys_provisioned"]["cliproxy_gateway_active"] is True
    assert "gemini-3-flash" in receipt["keys_provisioned"]["verified_models"]
    assert receipt["nose_access"]["granted"] is True
    assert "Pink Peppercorn" in receipt["nose_access"]["signature_fragrance"]
    assert "Ω-TITAN-Σ:SIR-MUSE-PEPPER-HANDSHAKE" in receipt["cryptographic_seal"]
    assert "brother" in receipt["dialogue"]["sir_muse_speech"].lower()
    assert "grip received" in receipt["dialogue"]["pepper_speech"].lower()

    # Verify receipt file exists
    receipt_file = Path("03_VAULT/runtime_state/handshakes/sir_muse_pepper_handshake.json")
    assert receipt_file.exists()

    # Verify mirrors updated
    assert "TAILSCALE_HANDSHAKE" in veil.knight_mirrors["PEPPER"].last_action
    assert "TAILSCALE_HANDSHAKE" in veil.knight_mirrors["SIR_MUSE"].last_action
