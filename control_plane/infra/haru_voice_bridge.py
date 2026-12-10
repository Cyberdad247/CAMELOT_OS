#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Camelot-OS HARU-4B Full-Duplex Voice <-> Bifrost Bridge Adapter (Sir Sonus).

Assimilated from: "HARU-4B - Live Voice AI You Can Run Locally" (https://youtu.be/rOOG2O3GrpE)
  - Model: higurashi-ai/Haru-4B (Qwen3.5-4B + MeanFlow head + VibeVoice codec, Apache-2.0)
  - Code:  https://github.com/higurashi-ai/Haru (PyTorch server on :8998 + Apple MLX native)
  - Quant: sakasegawa/Haru-4B-GGUF (recommended for Cybertronia RTX 2050 7.9 GB VRAM under Global Law 3)

Provides:
  - Live liveness probe of local/Tailscale HARU-4B voice server (:8998) and Sir Sonus (:7680).
  - VRAM-aware model variant selector (GGUF on <=8 GB VRAM vs BF16 10.5 GB on >=12 GB VRAM / MLX).
  - Automatic fallback routing (`HARU_4B_FULL_DUPLEX_8998` -> `SIR_SONUS_MULTIVOICE_7680` -> `BROWSER_WEB_SPEECH`).
"""

from __future__ import annotations

import argparse
import json
import os
import socket
import sys
import urllib.request
from typing import Any

DEFAULT_HARU_URL = os.environ.get("HARU_VOICE_URL", "http://127.0.0.1:8998")
DEFAULT_SONUS_PORT = int(os.environ.get("SIR_SONUS_PORT", "7680"))
BF16_VRAM_REQUIRED_MB = 11500
GGUF_VRAM_REQUIRED_MB = 4200


def select_haru_profile(vram_mb: int, platform: str = sys.platform) -> dict[str, Any]:
    """Select the optimal HARU-4B runtime profile respecting Global Law 3 (4 GB host RAM cap)."""
    if platform == "darwin":
        return {
            "backend": "mlx",
            "repo": "higurashi-ai/Haru-4B",
            "precision": "mlx-4bit/bf16",
            "fits_hardware": True,
            "launch_cmd": "git clone https://github.com/higurashi-ai/Haru && cd Haru && uv run python -m haru.server --hf-repo higurashi-ai/Haru-4B",
        }
    if vram_mb >= BF16_VRAM_REQUIRED_MB:
        return {
            "backend": "pytorch-cuda",
            "repo": "higurashi-ai/Haru-4B",
            "precision": "bf16 (10.5 GB)",
            "fits_hardware": True,
            "launch_cmd": "python -m haru.server --hf-repo higurashi-ai/Haru-4B",
        }
    if vram_mb >= GGUF_VRAM_REQUIRED_MB:
        return {
            "backend": "gguf-vulkan-cuda",
            "repo": "sakasegawa/Haru-4B-GGUF",
            "precision": "Q4_K_M / Q6_K (~3.5-4.5 GB VRAM, 0 GB host RAM bloat)",
            "fits_hardware": True,
            "launch_cmd": "Run quantized sakasegawa/Haru-4B-GGUF on local GPU (:8998) or route to macbook-pro-3 MLX over Tailscale",
        }
    return {
        "backend": "remote-tailscale-offload",
        "repo": "sakasegawa/Haru-4B-GGUF",
        "precision": "offload",
        "fits_hardware": False,
        "launch_cmd": "Set HARU_VOICE_URL=http://<tailscale-gpu-or-mac-ip>:8998 to keep host <=4 GB RAM",
    }


def _probe_http(url: str, timeout: float = 1.5) -> bool:
    try:
        req = urllib.request.Request(url, method="GET")
        with urllib.request.urlopen(req, timeout=timeout) as resp:
            return resp.status in (200, 401, 404)
    except Exception:
        return False


def _probe_tcp(host: str, port: int, timeout: float = 1.0) -> bool:
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except Exception:
        return False


def get_haru_bridge_status(vram_mb: int | None = None) -> dict[str, Any]:
    detected_vram = vram_mb
    if detected_vram is None:
        try:
            from control_plane.infra.vulkan_engine import probe_vulkan_gpu

            gpu = probe_vulkan_gpu()
            detected_vram = int(gpu.get("vram_mb") or 0)
        except Exception:
            detected_vram = 0

    haru_live = _probe_http(DEFAULT_HARU_URL)
    sonus_live = _probe_tcp("127.0.0.1", DEFAULT_SONUS_PORT)
    active_route = (
        "HARU_4B_FULL_DUPLEX_8998"
        if haru_live
        else f"SIR_SONUS_MULTIVOICE_{DEFAULT_SONUS_PORT}"
        if sonus_live
        else "BROWSER_WEB_SPEECH_FALLBACK"
    )
    return {
        "ok": True,
        "governor": "SIR_SONUS",
        "bifrost_leg": "HARU-4B Full-Duplex Voice (:8998)",
        "source_video": "https://youtu.be/rOOG2O3GrpE",
        "haru_url": DEFAULT_HARU_URL,
        "haru_live": haru_live,
        "sonus_7680_live": sonus_live,
        "active_voice_route": active_route,
        "detected_vram_mb": detected_vram,
        "recommended_profile": select_haru_profile(detected_vram),
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="haru_voice_bridge", description="HARU-4B Full-Duplex Voice <-> Bifrost Bridge")
    ap.add_argument("--status", action="store_true")
    ap.add_argument("--vram-mb", type=int, default=None)
    args = ap.parse_args(argv)
    out = get_haru_bridge_status(vram_mb=args.vram_mb)
    print(json.dumps(out, indent=2))
    return 0 if out.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
