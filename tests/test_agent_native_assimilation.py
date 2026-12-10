# SPDX-License-Identifier: MIT
"""Verification tests for Agent-Native Waves A & B assimilation:
  - E1: Unified /api/actions, /api/actions/webmcp.json, and /.well-known/agent-card.json
  - E2: Shared /api/state read & update
  - E4: Static architecture guards (zero secret literals, SRI-pinned CDN scripts)
  - E5: /api/bifrost/xray cumulative Zig token telemetry
"""

from __future__ import annotations

import json
import ssl
import urllib.parse
import urllib.request

from scripts import verify_continuous_stability as vcs

EXCALIBUR_BASE = "https://cybertronia.tailcd0c29.ts.net:3010"


def _get_json(path: str, method: str = "GET", body: dict | None = None) -> dict:
    ctx = ssl.create_default_context()
    ctx.check_hostname = False
    ctx.verify_mode = ssl.CERT_NONE
    data = urllib.parse.urlencode(body).encode("utf-8") if body is not None else None
    headers = {"Accept": "application/json"}
    if data is not None:
        headers["Content-Type"] = "application/x-www-form-urlencoded"
    req = urllib.request.Request(f"{EXCALIBUR_BASE}{path}", data=data, headers=headers, method=method)
    with urllib.request.urlopen(req, timeout=5, context=ctx) as resp:
        assert resp.status == 200
        return json.loads(resp.read().decode("utf-8"))


def test_e1_unified_actions_webmcp_and_a2a_agent_card() -> None:
    card = _get_json("/.well-known/agent-card.json")
    assert card["schema_version"] == "a2a-agent-card/1.0"
    assert card["ram_ceiling_mb"] == 4096
    assert card["capabilities"]["shared_app_state"] is True
    assert len(card["actions"]) >= 5

    webmcp = _get_json("/api/actions/webmcp.json")
    assert webmcp["schema_version"] == "webmcp/1.0"
    names = {t["name"] for t in webmcp["tools"]}
    assert "excalibur_bifrost_status" in names
    assert "excalibur_tailscale_devices" in names
    assert "excalibur_mint_qr_pill" in names


def test_e2_shared_application_state_sync() -> None:
    upd = _get_json(
        "/api/state/update",
        method="POST",
        body={"active_node": "vashawns-s26-ultra", "last_rune": "//ENGAGE_BIFROST", "updated_by": "pytest"},
    )
    assert upd["ok"] is True
    assert upd["state"]["active_node"] == "vashawns-s26-ultra"

    cur = _get_json("/api/state")
    assert cur["ok"] is True
    assert cur["state"]["active_node"] == "vashawns-s26-ultra"
    assert cur["state"]["last_rune"] == "//ENGAGE_BIFROST"


def test_e5_bifrost_context_xray_and_e4_static_guards() -> None:
    _get_json(
        "/api/bifrost/dispatch",
        method="POST",
        body={"prompt": "Hello could you please actually verify the Vulkan and Bifrost pipeline thanks"},
    )
    xray = _get_json("/api/bifrost/xray")
    assert xray["ok"] is True
    assert xray["dispatches"] >= 1
    assert xray["avg_reduction_pct"] >= 20

    guards = vcs.gate_static_architecture_guards()
    assert guards["ok"] is True
    assert guards["violations"] == []
