# SPDX-License-Identifier: MIT
"""Scalability Wave 1-2 regression tests:
  - Concurrent 10-thread HTTP burst against CamelotThreadingHTTPServer
  - /api/v1/fleet/status heartbeat aggregation from hub_ingested_outbox.jsonl
  - Opt-in Zig nullclaw ingress scrubber in runic_router.detect_and_route
"""

from __future__ import annotations

import concurrent.futures
import json
import threading
import urllib.request
from pathlib import Path

import pytest

from control_plane.dispatch.vps_mobile_mesh_bridge import (
    CamelotThreadingHTTPServer,
    MeshBridgeHandler,
)
from control_plane.runes.runic_router import detect_and_route


def test_threaded_mesh_bridge_concurrency_and_fleet_status(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    token = "camelot-scale-test-token"
    monkeypatch.setenv("CAMELOT_OS_HOME", str(tmp_path))
    monkeypatch.setenv("MESH_BRIDGE_TOKEN", token)

    server = CamelotThreadingHTTPServer(("127.0.0.1", 0), MeshBridgeHandler)
    port = server.server_address[1]
    base = f"http://127.0.0.1:{port}"
    t = threading.Thread(target=server.serve_forever, daemon=True)
    t.start()

    try:
        def post_hb(idx: int) -> int:
            payload = json.dumps({
                "kind": "s26_heartbeat",
                "node": f"node-{idx % 3}",
                "battery": {"percentage": 80 + idx},
            }).encode("utf-8")
            req = urllib.request.Request(
                f"{base}/api/v1/outbox/ingest",
                data=payload,
                method="POST",
                headers={"Content-Type": "application/json", "x-camelot-token": token},
            )
            with urllib.request.urlopen(req, timeout=4) as resp:
                return int(resp.status)

        with concurrent.futures.ThreadPoolExecutor(max_workers=10) as pool:
            codes = list(pool.map(post_hb, range(10)))
        assert all(c == 200 for c in codes)

        fleet_req = urllib.request.Request(
            f"{base}/api/v1/fleet/status",
            headers={"x-camelot-token": token},
        )
        with urllib.request.urlopen(fleet_req, timeout=4) as resp:
            assert resp.status == 200
            fleet = json.loads(resp.read().decode("utf-8"))
        assert fleet["status"] == "ok"
        assert fleet["node_count"] == 3
        assert set(fleet["nodes"].keys()) == {"node-0", "node-1", "node-2"}
    finally:
        server.shutdown()
        server.server_close()
        t.join(timeout=3)


def test_runic_router_opt_in_zig_nullclaw_scrub(monkeypatch: pytest.MonkeyPatch) -> None:
    monkeypatch.setenv("CAMELOT_ZIG_SCRUB", "1")
    monkeypatch.setenv("CAMELOT_ROUTER_DEDUP_DISABLE", "1")
    res = detect_and_route(
        "//STATUS Hello could you please actually check the Vulkan GPU pipeline and BitNet kernel thanks"
    )
    assert res is not None
    assert "zig_scrub" in res.metadata
    assert res.metadata["zig_scrub"]["engine"] == "nullclaw-zig"
    assert res.metadata["zig_scrub"]["reduction_pct"] >= 20
    assert "|🧠⊗(⚡💬)⟩" in res.metadata["zig_scrub"]["symbolect"]
