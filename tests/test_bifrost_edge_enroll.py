# SPDX-License-Identifier: MIT
"""
Unit Tests for Bifrost Edge Device Enrollment & Mesh Registry Engine
"""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import MagicMock, patch

import pytest

from control_plane.mesh.bifrost_edge_enroll import (
    BifrostDevice,
    BifrostEdgeEnrollmentEngine,
)


@pytest.fixture
def temp_registry(tmp_path: Path) -> Path:
    reg_file = tmp_path / "test_device_registry.json"
    init_data = {
        "version": "1.0.0",
        "updated_at": "2026-11-16T00:00:00Z",
        "active_devices": {
            "dev-primary": {
                "device_id": "DEV_PRIMARY_01",
                "model": "Samsung S26 Ultra",
                "phone_number": "+12165864607",
                "tailscale_ip": "100.106.246.126",
                "local_port": 8080,
                "priority": 1,
                "status": "ONLINE",
            },
            "dev-secondary": {
                "device_id": "DEV_SEC_02",
                "model": "Moto G Power",
                "phone_number": "+12165550199",
                "tailscale_ip": "100.89.129.105",
                "local_port": 8092,
                "priority": 2,
                "status": "STANDBY",
            },
        },
    }
    with open(reg_file, "w", encoding="utf-8") as f:
        json.dump(init_data, f)
    return reg_file


def test_load_registry(temp_registry: Path):
    engine = BifrostEdgeEnrollmentEngine(registry_file=temp_registry)
    assert len(engine.devices) == 2
    assert "dev-primary" in engine.devices
    assert engine.devices["dev-primary"].priority == 1
    assert engine.devices["dev-secondary"].priority == 2


def test_resolve_best_device(temp_registry: Path):
    engine = BifrostEdgeEnrollmentEngine(registry_file=temp_registry)
    best = engine.resolve_best_device()
    assert best is not None
    assert best.name == "dev-primary"


def test_enroll_new_device(temp_registry: Path):
    engine = BifrostEdgeEnrollmentEngine(registry_file=temp_registry)
    with patch.object(engine, "probe_device", return_value=(True, "Online")):
        dev = engine.enroll_device(
            name="rpi-modem",
            device_id="RPI_GSM_03",
            model="Raspberry Pi 5 + SIM7600G",
            phone_number="+12165550188",
            tailscale_ip="100.80.15.99",
            priority=3,
        )
        assert dev.name == "rpi-modem"
        assert dev.status == "ONLINE"
        assert "rpi-modem" in engine.devices

        # Verify disk persistence
        engine_reloaded = BifrostEdgeEnrollmentEngine(registry_file=temp_registry)
        assert "rpi-modem" in engine_reloaded.devices
        assert engine_reloaded.devices["rpi-modem"].device_id == "RPI_GSM_03"


def test_probe_device_offline(temp_registry: Path):
    engine = BifrostEdgeEnrollmentEngine(registry_file=temp_registry)
    with patch("socket.socket") as mock_sock:
        mock_instance = MagicMock()
        mock_instance.connect_ex.return_value = 111  # Connection refused
        mock_sock.return_value = mock_instance

        is_online, msg = engine.probe_device("127.0.0.1", 9999)
        assert is_online is False
        assert "refused" in msg.lower() or "error" in msg.lower()


def test_register_cloud_webhook(temp_registry: Path):
    engine = BifrostEdgeEnrollmentEngine(registry_file=temp_registry)
    fake_resp = MagicMock()
    fake_resp.read.return_value = b'{"id": "hook_123", "url": "https://example.com"}'
    fake_resp.__enter__.return_value = fake_resp

    with patch("urllib.request.urlopen", return_value=fake_resp):
        res = engine.register_cloud_webhook(
            cloud_user="test_user",
            cloud_pass="test_pass",
            webhook_url="https://example.com/webhook",
            device_id="DEV_001",
        )
        assert res["success"] is True
        assert res["webhook"]["id"] == "hook_123"
