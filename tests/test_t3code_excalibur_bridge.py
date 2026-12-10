# SPDX-License-Identifier: MIT
"""Unit tests for Excalibur <-> T3 Code Bridge integration."""

from __future__ import annotations

from pathlib import Path


def test_t3code_bridge_mounted_in_excalibur_api_app() -> None:
    app_src = Path("apps/excalibur-cmd-1/src/server/apiApp.ts").read_text(encoding="utf-8")
    assert "t3codeBridgeRouter" in app_src
    assert "app.use('/api/t3code', t3codeBridgeRouter)" in app_src

    bridge_src = Path("apps/excalibur-cmd-1/src/server/t3codeBridge.ts").read_text(encoding="utf-8")
    for needle in (
        "https://github.com/pingdotgg/t3code",
        "unofficial_integration: true",
        "t3codeBridgeRouter.get('/status'",
        "t3codeBridgeRouter.get('/panel'",
        "t3codeBridgeRouter.post('/handoff'",
        "SIR_GHOST",
    ):
        assert needle in bridge_src, f"Missing {needle} in t3codeBridge.ts"


def test_plannotator_bridge_mounted_in_excalibur_api_app() -> None:
    app_src = Path("apps/excalibur-cmd-1/src/server/apiApp.ts").read_text(encoding="utf-8")
    assert "plannotatorBridgeRouter" in app_src
    assert "app.use('/api/plannotator', plannotatorBridgeRouter)" in app_src

    pln_src = Path("apps/excalibur-cmd-1/src/server/plannotatorBridge.ts").read_text(encoding="utf-8")
    for needle in (
        "https://github.com/backnotprop/plannotator",
        "plannotatorBridgeRouter.get('/status'",
        "plannotatorBridgeRouter.get('/inbox'",
        "plannotatorBridgeRouter.post('/submit'",
        "ANYA_HUMAN_GATE",
        "SIR_GHOST",
    ):
        assert needle in pln_src, f"Missing {needle} in plannotatorBridge.ts"

