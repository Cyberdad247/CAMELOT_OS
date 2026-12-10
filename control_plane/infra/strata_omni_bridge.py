#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Camelot-OS Omni-Router Unified Local Backend Bridge (HARU-4B Full-Duplex Voice + Strata Local MoE LLM).

Assimilates:
  1. HARU-4B (https://youtu.be/rOOG2O3GrpE) — higurashi-ai/Haru-4B (Qwen3.5-4B + MeanFlow + VibeVoice)
     Full-duplex speech-to-speech voice on :8998 (GGUF on Cybertronia RTX 2050 7.9 GB VRAM / MLX on Mac).
  2. Strata (https://youtu.be/VK7yZDnQQpQ) — Decentralised-AI/Strata (MIT)
     SSD-lookup + tiered RAM/VRAM MoE inference engine running huge models (Qwen3.8-Flash-Next,
     DeepSeek-V4.1-Flash, Qwen4-35B-A3B-Strata) locally via OpenAI/Anthropic-compatible API on localhost.

Governance:
  - Routed under OmniVoice Router (:3002, `/omni_backends`) and Bifrost Bridge (`:8011` / `:3010`).
  - Air-gapped & zero-cloud compatible for SIR_GHOST and JEV_OMEGA under Global Law 3.
"""

from __future__ import annotations

import argparse
import json
import os
import sys
import urllib.request
from typing import Any

from control_plane.infra.haru_voice_bridge import get_haru_bridge_status

DEFAULT_STRATA_URL = os.environ.get("STRATA_API_URL", "http://127.0.0.1:8085")
DEFAULT_OMNIVOICE_URL = os.environ.get("OMNIVOICE_ROUTER_URL", "http://127.0.0.1:3002")
DEFAULT_NINE_ROUTER_URL = os.environ.get("NINE_ROUTER_URL", "http://127.0.0.1:20128")
DEFAULT_BITROUTER_URL = os.environ.get("BITROUTER_URL", "http://127.0.0.1:8787")
DEFAULT_VLLM_URL = os.environ.get("VLLM_BASE_URL", "http://127.0.0.1:8000")
DEFAULT_ATLAS_URL = os.environ.get("ATLAS_INFERENCE_URL", "http://127.0.0.1:8090")


def _probe_http(url: str, timeout: float = 1.5) -> tuple[bool, int]:
    try:
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return True, int(resp.status)
    except Exception:
        return False, 0


def select_strata_profile(host_ram_gb: float, vram_mb: int) -> dict[str, Any]:
    """Select optimal Strata MoE model profile honoring Cybertronia's 4 GB node RAM cap."""
    if host_ram_gb <= 8.5:
        return {
            "mode": "ssd_tiered_offload_or_tailscale",
            "recommended_model": "strata-engine/Qwen4-35B-A3B-Strata",
            "local_ram_warning": "Cybertronia has 7.71 GB physical RAM (4 GB Node Cap); run Strata with SSD-tiered cap or offload via Tailscale to macbook-pro-3 / fathers-camelot.",
            "api_compat": ["openai:/v1/chat/completions", "anthropic:/v1/messages"],
            "install_repo": "https://github.com/Decentralised-AI/Strata",
        }
    return {
        "mode": "local_tiered_moe",
        "recommended_model": "Qwen3.8-Flash-Next / DeepSeek-V4.1-Flash",
        "local_ram_warning": None,
        "api_compat": ["openai:/v1/chat/completions", "anthropic:/v1/messages"],
        "install_repo": "https://github.com/Decentralised-AI/Strata",
    }


def _module_importable(mod_name: str) -> bool:
    try:
        __import__(mod_name)
        return True
    except Exception:
        return False


def get_omni_router_status(host_ram_gb: float = 7.71, vram_mb: int | None = None) -> dict[str, Any]:
    haru = get_haru_bridge_status(vram_mb=vram_mb)
    strata_live, strata_code = _probe_http(f"{DEFAULT_STRATA_URL.rstrip('/')}/v1/models")
    omni_live, omni_code = _probe_http(f"{DEFAULT_OMNIVOICE_URL.rstrip('/')}/omni_backends")
    nine_live, nine_code = _probe_http(f"{DEFAULT_NINE_ROUTER_URL.rstrip('/')}/health")
    bit_live, bit_code = _probe_http(f"{DEFAULT_BITROUTER_URL.rstrip('/')}/health")
    vllm_live, vllm_code = _probe_http(f"{DEFAULT_VLLM_URL.rstrip('/')}/v1/models")
    atlas_live, atlas_code = _probe_http(f"{DEFAULT_ATLAS_URL.rstrip('/')}/v1/models")

    return {
        "ok": True,
        "router": "CAMELOT_OMNI_ROUTER",
        "omnivoice_router": {
            "url": DEFAULT_OMNIVOICE_URL,
            "live": omni_live,
            "http_status": omni_code,
            "endpoint": "/omni_backends",
        },
        "haru_4b_voice": haru,
        "strata_local_moe": {
            "source_video": "https://youtu.be/VK7yZDnQQpQ",
            "repo": "https://github.com/Decentralised-AI/Strata",
            "url": DEFAULT_STRATA_URL,
            "live": strata_live,
            "http_status": strata_code,
            "sir_ghost_compatible": True,
            "active_llm_route": "STRATA_LOCAL_MOE_8085" if strata_live else "CLIPROXY_8080",
            "profile": select_strata_profile(host_ram_gb, haru.get("detected_vram_mb", 0)),
        },
        "router_and_inference_fabric": {
            "nine_router": {
                "url": DEFAULT_NINE_ROUTER_URL,
                "http_live": nine_live,
                "http_status": nine_code,
                "embedded_module_ready": _module_importable("control_plane.dispatch.nine_router_engine"),
            },
            "bitrouter": {
                "url": DEFAULT_BITROUTER_URL,
                "http_live": bit_live,
                "http_status": bit_code,
                "policy_module": "02_FORGE/kinetic/vizio-router/src/router/policy.ts",
                "go_relay": "control_plane/go_router/channel_relay.go",
            },
            "vllm": {
                "url": DEFAULT_VLLM_URL,
                "http_live": vllm_live,
                "http_status": vllm_code,
                "backend_ready": _module_importable("control_plane.dispatch.sovereign_inference"),
            },
            "atlas_inference": {
                "url": DEFAULT_ATLAS_URL,
                "http_live": atlas_live,
                "http_status": atlas_code,
                "provider_ref": "04_KINETIC/nullclaw/src/integrations.zig (Atlas Cloud OpenAI-compatible)",
            },
            "reflection_beam_501b": {
                "model_id": "reflection/Beam-1.0-501B-A23B",
                "opencode_family": "beam-free",
                "context_window": 1048576,
                "interleaved_field": "reasoning_content",
                "text_only": True,
                "sir_ghost_blocked": True,
                "config_template": "03_VAULT/training/configs/opencode_beam_free.json",
            },
        },
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="strata_omni_bridge", description="Camelot Omni-Router (HARU-4B + Strata MoE)")
    ap.add_argument("--status", action="store_true")
    args = ap.parse_args(argv)
    out = get_omni_router_status()
    print(json.dumps(out, indent=2))
    return 0 if out.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
