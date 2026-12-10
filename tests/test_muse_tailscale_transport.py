# SPDX-License-Identifier: MIT
"""
Tests for Muse Tailscale Transport
"""

import json
from unittest.mock import MagicMock, patch

import pytest

from control_plane.mesh.muse_tailscale_transport import (
    MUSE_TAILSCALE_FQDN,
    MUSE_TAILSCALE_IP,
    MuseTailscaleTransport,
    TailscalePeerTelemetry,
)


def test_muse_tailscale_transport_init():
    transport = MuseTailscaleTransport()
    assert transport.target_ip == MUSE_TAILSCALE_IP
    assert transport.target_fqdn == MUSE_TAILSCALE_FQDN
    assert transport.target_port == 8400


def test_muse_tailscale_transport_get_mesh_status_simulated():
    transport = MuseTailscaleTransport()
    with patch("subprocess.run", side_effect=Exception("No tailscale executable")):
        status = transport.get_mesh_status()
        assert status["found"] is True
        assert status["hostname"] == "muse"
        assert MUSE_TAILSCALE_IP in status["ips"]
        assert status["online"] is True


def test_muse_tailscale_transport_capture_telemetry():
    transport = MuseTailscaleTransport()
    with patch.object(
        transport,
        "get_mesh_status",
        return_value={
            "found": True,
            "peer_key": "test_peer_key",
            "hostname": "muse",
            "dns_name": "muse.tailcd0c29.ts.net.",
            "ips": ["100.80.15.18"],
            "online": True,
            "active": True,
            "relay": "nyc",
            "cur_addr": "100.80.15.18:8400",
            "rx_bytes": 1024,
            "tx_bytes": 512,
            "last_seen": "live",
            "os": "linux",
        },
    ):
        with patch.object(transport, "probe_latency", return_value=(42.5, 0.0)):
            telem = transport.capture_telemetry()
            assert isinstance(telem, TailscalePeerTelemetry)
            assert telem.node_name == "muse"
            assert telem.tailscale_ip == "100.80.15.18"
            assert telem.online is True
            assert telem.rtt_ms == 42.5
            assert telem.packet_loss_pct == 0.0


def test_muse_tailscale_dispatch_envelope():
    transport = MuseTailscaleTransport()
    res = transport.dispatch_over_tailscale("/api/task", {"task": "test_payload"}, timeout_sec=0.1)
    assert res["success"] is True
    assert "transport" in res
