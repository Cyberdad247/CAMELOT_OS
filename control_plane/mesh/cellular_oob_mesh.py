# SPDX-License-Identifier: MIT
"""
Out-of-Band (OOB) Cellular Mesh Protocol over Binary Data-SMS (Port 53739)
=========================================================================
Authority: King Arthur (VaShawn O. Head / Vizion)
Knight: SIR_HEIMDALL (Bifrost Boundary & Mesh Sentry)
Carrier: Android SMS Gateway (Excalibur S26 Ultra / Moto G)

Protocol Framing:
[0..1]   Magic Byte: 0xCA (Camelot)
[1..2]   Version: 0x01
[2..3]   Opcode (enum DataSmsOpcode)
[3..5]   Sequence Number: uint16 big-endian
[5..9]   Sender Hash: CRC32(sender_node_id) uint32 big-endian
[9..10]  Payload Length: uint8 (0..128)
[10..10+L] Payload bytes
[10+L..12+L] Checksum: CRC16-CCITT uint16 big-endian
"""

from __future__ import annotations

import base64
import binascii
import enum
import struct
import time
from dataclasses import dataclass
from typing import Any, Dict, Optional, Tuple

MAGIC_BYTE = 0xCA
PROTOCOL_VERSION = 0x01
DEFAULT_DATA_SMS_PORT = 53739
MAX_PAYLOAD_SIZE = 128


class DataSmsOpcode(enum.IntEnum):
    HEARTBEAT_PING = 0x01
    HEARTBEAT_PONG = 0x02
    DEAD_MAN_TRIGGER = 0x03
    EMERGENCY_ISOLATE = 0x04
    TELEMETRY_BURST = 0x05
    HITL_CHALLENGE = 0x06
    HITL_RESPONSE = 0x07


def crc16_ccitt(data: bytes) -> int:
    """Computes CRC16-CCITT (polynomial 0x1021, init 0xFFFF)."""
    crc = 0xFFFF
    for byte in data:
        crc ^= byte << 8
        for _ in range(8):
            if crc & 0x8000:
                crc = ((crc << 1) ^ 0x1021) & 0xFFFF
            else:
                crc = (crc << 1) & 0xFFFF
    return crc


@dataclass
class CellularMeshPacket:
    opcode: DataSmsOpcode
    sequence: int
    sender_hash: int
    payload: bytes
    crc16: int
    raw_bytes: bytes

    @property
    def payload_text(self) -> str:
        try:
            return self.payload.decode("utf-8")
        except UnicodeDecodeError:
            return self.payload.hex()


def compute_node_hash(node_id: str) -> int:
    """Computes a 4-byte CRC32 hash of a node identifier string."""
    return binascii.crc32(node_id.encode("utf-8")) & 0xFFFFFFFF


def encode_packet(
    opcode: int | DataSmsOpcode,
    sequence: int,
    sender_node_id: str,
    payload: bytes | str,
) -> bytes:
    """Encodes a cellular mesh packet into binary format."""
    if isinstance(payload, str):
        payload_bytes = payload.encode("utf-8")
    else:
        payload_bytes = payload

    if len(payload_bytes) > MAX_PAYLOAD_SIZE:
        raise ValueError(f"Payload exceeds maximum binary Data-SMS frame size ({len(payload_bytes)} > {MAX_PAYLOAD_SIZE})")

    op = int(opcode)
    seq = sequence & 0xFFFF
    sender_hash = compute_node_hash(sender_node_id)
    length = len(payload_bytes)

    header = struct.pack(">BBBHI B", MAGIC_BYTE, PROTOCOL_VERSION, op, seq, sender_hash, length)
    body = header + payload_bytes
    checksum = crc16_ccitt(body)
    packet = body + struct.pack(">H", checksum)
    return packet


def decode_packet(raw_bytes: bytes) -> CellularMeshPacket:
    """Decodes and validates a binary Data-SMS mesh packet."""
    if len(raw_bytes) < 12:
        raise ValueError(f"Packet too short to contain valid Camelot cellular frame ({len(raw_bytes)} bytes < 12)")

    magic, version, opcode_val, seq, sender_hash, length = struct.unpack(">BBBHI B", raw_bytes[:10])
    if magic != MAGIC_BYTE:
        raise ValueError(f"Invalid magic byte: 0x{magic:02X} (expected 0x{MAGIC_BYTE:02X})")
    if version != PROTOCOL_VERSION:
        raise ValueError(f"Unsupported protocol version: {version}")

    total_expected = 10 + length + 2
    if len(raw_bytes) != total_expected:
        raise ValueError(f"Frame length mismatch: header specifies {total_expected} bytes, got {len(raw_bytes)}")

    payload = raw_bytes[10 : 10 + length]
    expected_crc = struct.unpack(">H", raw_bytes[10 + length : 10 + length + 2])[0]
    calculated_crc = crc16_ccitt(raw_bytes[: 10 + length])

    if expected_crc != calculated_crc:
        raise ValueError(f"CRC16 checksum mismatch: 0x{expected_crc:04X} != 0x{calculated_crc:04X}")

    try:
        opcode = DataSmsOpcode(opcode_val)
    except ValueError:
        raise ValueError(f"Unknown cellular mesh opcode: {opcode_val}")

    return CellularMeshPacket(
        opcode=opcode,
        sequence=seq,
        sender_hash=sender_hash,
        payload=payload,
        crc16=expected_crc,
        raw_bytes=raw_bytes,
    )


def packet_to_base64(raw_bytes: bytes) -> str:
    """Converts a binary frame to a base64 string for Android Ktor DataMessage consumption."""
    return base64.b64encode(raw_bytes).decode("ascii")


def packet_from_base64(b64_str: str) -> CellularMeshPacket:
    """Decodes a base64 string into a validated CellularMeshPacket."""
    raw = base64.b64decode(b64_str)
    return decode_packet(raw)
