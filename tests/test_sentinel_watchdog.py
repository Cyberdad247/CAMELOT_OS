# SPDX-License-Identifier: MIT
"""
Tests for Mobile Sentinel Watchdog (control_plane/mesh/sentinel_watchdog.py)
"""

import json
import tempfile
from pathlib import Path
from unittest.mock import MagicMock

import pytest

from control_plane.mesh.android_sms_transceiver import QueuedSms
from control_plane.mesh.sentinel_watchdog import SentinelWatchdog


@pytest.fixture
def temp_watchdog_env():
    with tempfile.TemporaryDirectory() as tmpdir:
        tmp_path = Path(tmpdir)
        status_file = tmp_path / "mobile_sentinel_status.json"
        yield tmp_path, status_file


def test_probe_online_and_healthy(temp_watchdog_env):
    _, status_file = temp_watchdog_env
    mock_transceiver = MagicMock()
    mock_transceiver.gateway_host = "100.106.246.126"
    mock_transceiver.gateway_port = 8080
    mock_transceiver.outbox = {}
    mock_transceiver.check_reachability.return_value = (True, "Reachable at 100.106.246.126:8080")
    mock_transceiver.get_device_health.return_value = {
        "online": True,
        "health": {
            "version": "1.78.2",
            "checks": {
                "battery:level": {"observedValue": 85},
                "battery:charging": {"observedValue": 1},
                "connection:cellular": {"status": "pass"},
            },
        },
    }

    watchdog = SentinelWatchdog(transceiver=mock_transceiver, status_file=status_file)
    res = watchdog.probe()

    assert res["reachable"] is True
    assert res["status"] == "ONLINE"
    assert res["battery_level"] == 85
    assert res["is_charging"] is True
    assert res["cellular_connected"] is True
    assert status_file.exists()


def test_probe_offline_standby(temp_watchdog_env):
    _, status_file = temp_watchdog_env
    mock_transceiver = MagicMock()
    mock_transceiver.gateway_host = "100.106.246.126"
    mock_transceiver.gateway_port = 8080
    mock_transceiver.outbox = {}
    mock_transceiver.check_reachability.return_value = (False, "TCP connect error 10061")

    watchdog = SentinelWatchdog(transceiver=mock_transceiver, status_file=status_file)
    res = watchdog.probe()

    assert res["reachable"] is False
    assert res["status"] == "OFFLINE_STANDBY"
    assert res["battery_level"] is None


def test_probe_critical_battery_alert(temp_watchdog_env):
    _, status_file = temp_watchdog_env
    mock_transceiver = MagicMock()
    mock_transceiver.gateway_host = "100.106.246.126"
    mock_transceiver.gateway_port = 8080
    mock_transceiver.outbox = {}
    mock_transceiver.check_reachability.return_value = (True, "Reachable")
    mock_transceiver.get_device_health.return_value = {
        "online": True,
        "health": {
            "checks": {
                "battery:level": {"observedValue": 12},  # 12% battery!
                "battery:charging": {"observedValue": 0},  # Not charging
                "connection:cellular": {"status": "pass"},
            },
        },
    }

    watchdog = SentinelWatchdog(transceiver=mock_transceiver, status_file=status_file)
    res = watchdog.probe()

    assert res["status"] == "WARN_BATTERY_CRITICAL"
    assert res["battery_level"] == 12
    assert res["is_charging"] is False


def test_auto_flush_on_reconnect(temp_watchdog_env):
    _, status_file = temp_watchdog_env
    mock_transceiver = MagicMock()
    mock_transceiver.gateway_host = "100.106.246.126"
    mock_transceiver.gateway_port = 8080
    # Simulate 2 queued outbox messages
    mock_transceiver.outbox = {
        "msg1": QueuedSms("msg1", "+111", "test 1", 0, 0, 1, "QUEUED"),
        "msg2": QueuedSms("msg2", "+222", "test 2", 0, 0, 1, "QUEUED"),
    }
    mock_transceiver.check_reachability.return_value = (True, "Reachable")
    mock_transceiver.get_device_health.return_value = {"online": True, "health": {}}
    mock_transceiver.flush_outbox.return_value = [{"success": True}, {"success": True}]

    watchdog = SentinelWatchdog(transceiver=mock_transceiver, status_file=status_file)
    res = watchdog.probe()

    assert res["flushed_messages"] == 2
    mock_transceiver.flush_outbox.assert_called_once()
