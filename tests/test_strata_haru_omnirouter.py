# SPDX-License-Identifier: MIT
"""Unit tests for Omni-Router integration of HARU-4B (Voice) + Strata (Local MoE LLM)."""

from __future__ import annotations

from pathlib import Path

from control_plane.infra import strata_omni_bridge as sob
from scripts import check_omnivoice_router_build as parity


def test_omnivoice_router_ts_and_js_are_in_structural_parity() -> None:
    ts_src = Path("02_FORGE/KINETIC_ARMORY/omnivoice-router/omnivoice-router.ts").read_text(encoding="utf-8")
    js_art = Path("02_FORGE/KINETIC_ARMORY/omnivoice-router/omnivoice-router.js").read_text(encoding="utf-8")

    assert "/omni_backends" in ts_src
    assert "HARU_VOICE_PORT = 8998" in ts_src
    assert "STRATA_LOCAL_PORT = 8085" in ts_src

    findings = parity.compare(ts_src, js_art)
    assert findings == [], f"OmniVoice router JS artifact drifted from TS source: {findings}"


def test_multivoice_router_prioritizes_haru_4b_local_free() -> None:
    src = Path("deploy/multivoice-router/src/voice/omnivoice-router.ts").read_text(encoding="utf-8")
    assert "'haru_4b_full_duplex'" in src


def test_strata_profile_honors_cybertronia_4gb_node_scarcity() -> None:
    cyber = sob.select_strata_profile(host_ram_gb=7.71, vram_mb=7928)
    assert cyber["mode"] == "ssd_tiered_offload_or_tailscale"
    assert "Qwen4-35B-A3B-Strata" in cyber["recommended_model"]

    big = sob.select_strata_profile(host_ram_gb=64.0, vram_mb=24576)
    assert big["mode"] == "local_tiered_moe"
    assert "Qwen3.8-Flash-Next" in big["recommended_model"]


def test_full_bifrost_bridge_integrates_all_11_legs_and_inference_fabric() -> None:
    src = Path("apps/excalibur-cmd-1/src/server/bifrostBridge.ts").read_text(encoding="utf-8")
    for needle in (
        "Strata Local MoE LLM (:8085)",
        "Omni-Router (:3002)",
        "9Router SSE/RTK (:20128)",
        "BitRouter Policy Mesh (:8787)",
        "vLLM Sovereign Inference (:8000)",
        "Atlas Inference (:8090)",
        "bifrostBridgeRouter.get('/strata'",
        "bifrostBridgeRouter.get('/omni'",
        "bifrostBridgeRouter.get('/inference'",
        "FULL_BIFROST_11_LEG_OMNI",
    ):
        assert needle in src, f"Missing {needle} in bifrostBridge.ts"

    st = sob.get_omni_router_status()
    fabric = st["router_and_inference_fabric"]
    assert fabric["nine_router"]["embedded_module_ready"] is True
    assert fabric["vllm"]["backend_ready"] is True
    assert "policy.ts" in fabric["bitrouter"]["policy_module"]
    assert "Atlas Cloud" in fabric["atlas_inference"]["provider_ref"]
    beam = fabric["reflection_beam_501b"]
    assert beam["model_id"] == "reflection/Beam-1.0-501B-A23B"
    assert beam["context_window"] == 1048576
    assert beam["text_only"] is True
    assert beam["sir_ghost_blocked"] is True
    beam_cfg = Path("03_VAULT/training/configs/opencode_beam_free.json")
    assert beam_cfg.exists()
    assert "reflection/Beam-1.0-501B-A23B" in beam_cfg.read_text(encoding="utf-8")

