# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.



from control_plane.infra.tailscale_mesh_sentinel import (
    MeshHealthReport,
    PathStatus,
    TailscaleMeshSentinel,
    boot_tailscale_sentinel,
)


def test_path_status_dataclass():
    ps = PathStatus(
        name="TEST_PATH",
        target="127.0.0.1:5555",
        reachable=True,
        latency_ms=2.5,
    )
    assert ps.name == "TEST_PATH"
    assert ps.reachable is True
    assert ps.latency_ms == 2.5


def test_mesh_health_report_structure():
    rep = MeshHealthReport(
        timestamp="2026-10-04T00:00:00Z",
        host_tailscale_ip="100.118.224.52",
        tailscale_service_running=True,
        cloudflare_warp_active=False,
        active_routing_path="WIFI",
        paths={},
        android_always_on_configured=True,
        overall_status="HEALTHY_OPTIMAL",
    )
    d = rep.to_dict()
    assert d["overall_status"] == "HEALTHY_OPTIMAL"
    assert d["android_always_on_configured"] is True


def test_sentinel_assessment(tmp_path):
    sentinel = TailscaleMeshSentinel(home=tmp_path)
    report = sentinel.assess_mesh_health()
    assert isinstance(report, MeshHealthReport)
    assert report.active_routing_path != ""
    assert (tmp_path / "03_VAULT" / "runtime_state" / "mesh_heartbeats.json").exists()


def test_boot_tailscale_sentinel(tmp_path, monkeypatch):
    # ADB repair is dispatched detached; keep the test hermetic.
    monkeypatch.setenv("CAMELOT_TAILSCALE_ADB_REPAIR", "0")
    ok, msg = boot_tailscale_sentinel(tmp_path)
    assert ok is True
    assert "Always-On Mesh Sentinel" in msg
    assert "adb repair disabled" in msg


def test_boot_tailscale_sentinel_dispatches_repair_without_waiting(tmp_path, monkeypatch):
    """The repair is spawned, not awaited — boot must not stall on adb."""
    import time

    from control_plane.infra import tailscale_mesh_sentinel as sentinel_mod

    monkeypatch.delenv("CAMELOT_TAILSCALE_ADB_REPAIR", raising=False)
    seen: dict = {}

    def fake_popen(cmd, **kwargs):
        seen["cmd"] = cmd
        seen["kwargs"] = kwargs
        return type("P", (), {"pid": 4242})()

    monkeypatch.setattr(sentinel_mod.subprocess, "Popen", fake_popen)

    started = time.perf_counter()
    ok, msg = boot_tailscale_sentinel(tmp_path)
    elapsed = time.perf_counter() - started

    assert ok is True
    assert "adb repair dispatched pid=4242" in msg
    assert "--reconnect" in seen["cmd"]
    assert elapsed < 9.0  # health probe only; no adb wait on top
