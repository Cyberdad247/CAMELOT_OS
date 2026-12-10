# SPDX-License-Identifier: MIT
"""Unit & live-binary verification tests for Vulkan 1.4 Engine, C++ BitNet b1.58,
Zig 0.17 NullClaw token scrubber, and Mojo WSL2/Linux offload dispatcher."""

from __future__ import annotations

from pathlib import Path

from control_plane.infra import vulkan_engine
from scripts import mojo_linux_dispatch

REPO_ROOT = Path(__file__).resolve().parent.parent


def test_zig_nullclaw_native_token_scrubber() -> None:
    res = vulkan_engine.scrub_with_zig_nullclaw(
        "Hello could you please actually just optimize the Vulkan GPU compute pipeline thanks",
        home=REPO_ROOT,
    )
    assert res["ok"] is True
    assert res["engine"] == "nullclaw-zig"
    assert res["reduction_pct"] >= 30
    assert res["symbolect"].startswith("|🧠⊗(⚡💬)⟩ ⟨Omega:")
    assert "Vulkan" in res["symbolect"]
    assert "please" not in res["symbolect"].lower()


def test_vulkan_1_4_and_bitnet_cpp_engine_status() -> None:
    rep = vulkan_engine.full_status(REPO_ROOT)
    assert rep["ok"] is True
    assert rep["status"] == "ONLINE"
    assert rep["active_compute_backend"] == "VULKAN_1_4_GPU"
    assert rep["vulkan"]["ok"] is True
    assert rep["vulkan"]["vram_mb"] > 0
    assert rep["vulkan"]["zero_ram_offload_pass"] is True
    assert rep["bitnet_cpp"]["ok"] is True
    assert rep["bitnet_cpp"]["zero_multiplications"] is True
    assert (rep["bitnet_cpp"]["working_set_kb"] or 0) <= 8192


def test_mojo_linux_dispatcher_discovers_kernels() -> None:
    rep = mojo_linux_dispatch.probe_mojo_targets(REPO_ROOT)
    assert rep["ok"] is True
    assert rep["kernels"]["cognitive_pipeline"]["exists"] is True
    assert rep["kernels"]["scent_matcher"]["exists"] is True
    assert rep["bitnet_cpp_fallback_ready"] is True
    assert rep["active_route"] in ("NATIVE_MOJO", "WSL2_MOJO", "BITNET_CPP_FALLBACK")
