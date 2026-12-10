# SPDX-License-Identifier: MIT

from __future__ import annotations

import pytest

from control_plane.mesh.cellular_oob_mesh import (
    DataSmsOpcode,
    compute_node_hash,
    decode_packet,
    encode_packet,
    packet_from_base64,
    packet_to_base64,
)


def test_encode_decode_heartbeat_ping():
    sender = "cybertronia"
    payload = "PING:CYBERTRONIA:RAM_OK"
    frame = encode_packet(
        opcode=DataSmsOpcode.HEARTBEAT_PING,
        sequence=42,
        sender_node_id=sender,
        payload=payload,
    )

    assert frame[0] == 0xCA  # Magic
    assert frame[1] == 0x01  # Version
    assert frame[2] == 0x01  # Opcode

    packet = decode_packet(frame)
    assert packet.opcode == DataSmsOpcode.HEARTBEAT_PING
    assert packet.sequence == 42
    assert packet.sender_hash == compute_node_hash(sender)
    assert packet.payload_text == payload


def test_base64_roundtrip_for_android_ktor():
    sender = "vashawns-s26-ultra"
    payload = b"\xDE\xAD\xBE\xEF\x00\xFF"
    frame = encode_packet(
        opcode=DataSmsOpcode.DEAD_MAN_TRIGGER,
        sequence=1001,
        sender_node_id=sender,
        payload=payload,
    )

    b64 = packet_to_base64(frame)
    assert isinstance(b64, str)

    packet = packet_from_base64(b64)
    assert packet.opcode == DataSmsOpcode.DEAD_MAN_TRIGGER
    assert packet.payload == payload


def test_checksum_corruption_detection():
    frame = bytearray(
        encode_packet(
            opcode=DataSmsOpcode.EMERGENCY_ISOLATE,
            sequence=1,
            sender_node_id="fothers-camelot",
            payload="LOCKDOWN",
        )
    )

    # Corrupt payload byte
    frame[11] ^= 0xFF

    with pytest.raises(ValueError, match="CRC16 checksum mismatch"):
        decode_packet(bytes(frame))


def test_payload_length_boundary():
    sender = "lakesha"
    oversized = b"A" * 129
    with pytest.raises(ValueError, match="Payload exceeds maximum"):
        encode_packet(DataSmsOpcode.TELEMETRY_BURST, 1, sender, oversized)
