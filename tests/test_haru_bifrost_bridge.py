# SPDX-License-Identifier: MIT
"""Unit tests for HARU-4B Full-Duplex Voice <-> Bifrost Bridge integration."""

from __future__ import annotations

from pathlib import Path

from control_plane.infra import haru_voice_bridge as hvb


def test_haru_profile_selects_gguf_for_cybertronia_rtx2050() -> None:
    prof = hvb.select_haru_profile(7928, platform="win32")
    assert prof["backend"] == "gguf-vulkan-cuda"
    assert prof["repo"] == "sakasegawa/Haru-4B-GGUF"
    assert prof["fits_hardware"] is True


def test_haru_profile_selects_bf16_for_high_vram_and_mlx_for_mac() -> None:
    high = hvb.select_haru_profile(24576, platform="linux")
    assert high["backend"] == "pytorch-cuda"
    assert high["repo"] == "higurashi-ai/Haru-4B"

    mac = hvb.select_haru_profile(0, platform="darwin")
    assert mac["backend"] == "mlx"
    assert mac["fits_hardware"] is True

    low = hvb.select_haru_profile(2048, platform="win32")
    assert low["backend"] == "remote-tailscale-offload"
    assert low["fits_hardware"] is False


def test_bifrost_bridge_ts_contains_haru_voice_leg_and_route() -> None:
    src = Path("apps/excalibur-cmd-1/src/server/bifrostBridge.ts").read_text(encoding="utf-8")
    assert "HARU_VOICE_URL" in src
    assert "HARU-4B Full-Duplex Voice (:8998)" in src
    assert "bifrostBridgeRouter.get('/voice'" in src
    assert "SIR_SONUS" in src
