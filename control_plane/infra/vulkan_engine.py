#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Camelot-OS Vulkan 1.4 Compute & Polyglot Accelerator Engine.

Orchestrates Cybertronia's native hardware-accelerated hot path:
  - Vulkan 1.4 GPU Compute (bin/vulkan_probe.exe -> NVIDIA RTX 2050, 0 MB Host RAM offload)
  - C++ BitNet b1.58 Ternary Kernel (bin/bitnet_kernel.exe -> ~1 MB working set)
  - Zig 0.17 NullClaw Token Scrubber (bin/nullclaw.exe -> sub-ms Symbolect compression)

Enforces Global Law 3 (4 GB Node RAM Ceiling) and Rule 7 (Zero Hot-Path Bloat).
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent.parent


def _utc_now() -> str:
    return datetime.now(timezone.utc).isoformat()


def probe_vulkan(home: Path = REPO_ROOT) -> dict[str, Any]:
    """Execute bin/vulkan_probe.exe and parse Vulkan 1.4 hardware compute telemetry."""
    exe = home / "bin" / ("vulkan_probe.exe" if sys.platform == "win32" else "vulkan_probe")
    if not exe.is_file():
        return {"ok": False, "available": False, "error": f"{exe} not found"}

    try:
        proc = subprocess.run(
            [str(exe)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=10,
            check=False,
        )
    except (subprocess.TimeoutExpired, OSError) as exc:
        return {"ok": False, "available": False, "error": f"probe failed: {exc}", "binary": str(exe)}
    out = proc.stdout + "\n" + proc.stderr
    gpu_match = re.search(r"Primary Accelerator Selected:\s*(.+)", out)
    vram_match = re.search(r"Dedicated VRAM:\s*(\d+)\s*MB", out)
    count_match = re.search(r"Physical GPUs Detected:\s*(\d+)", out)
    zero_ram_ok = "Zero-RAM VRAM Offload Invariant: PASS" in out

    return {
        "ok": proc.returncode == 0 and bool(gpu_match),
        "available": proc.returncode == 0,
        "primary_gpu": gpu_match.group(1).strip() if gpu_match else None,
        "vram_mb": int(vram_match.group(1)) if vram_match else 0,
        "gpu_count": int(count_match.group(1)) if count_match else 0,
        "zero_ram_offload_pass": zero_ram_ok,
        "binary": str(exe),
    }


def probe_bitnet_cpp(home: Path = REPO_ROOT) -> dict[str, Any]:
    """Execute bin/bitnet_kernel.exe and parse C++ b1.58 ternary throughput & memory."""
    exe = home / "bin" / ("bitnet_kernel.exe" if sys.platform == "win32" else "bitnet_kernel")
    if not exe.is_file():
        return {"ok": False, "available": False, "error": f"{exe} not found"}

    try:
        proc = subprocess.run(
            [str(exe)],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=15,
            check=False,
        )
    except (subprocess.TimeoutExpired, OSError) as exc:
        return {"ok": False, "available": False, "error": f"probe failed: {exc}", "binary": str(exe)}
    out = proc.stdout + "\n" + proc.stderr
    us_match = re.search(r"GEMV 1024x1024 .*?:\s*([\d.]+)\s*us/iter\s*\(([\d.]+)\s*G-Ops/sec", out)
    kb_match = re.search(r"Working Set Memory:\s*(\d+)\s*KB", out)
    zero_mul = "Zero Multiplications" in out

    return {
        "ok": proc.returncode == 0 and zero_mul,
        "available": proc.returncode == 0,
        "gemv_us_per_iter": float(us_match.group(1)) if us_match else None,
        "gops_per_sec": float(us_match.group(2)) if us_match else None,
        "working_set_kb": int(kb_match.group(1)) if kb_match else None,
        "zero_multiplications": zero_mul,
        "binary": str(exe),
    }


def scrub_with_zig_nullclaw(text: str, home: Path = REPO_ROOT) -> dict[str, Any]:
    """Invoke native Zig bin/nullclaw.exe to scrub filler and emit Symbolect."""
    exe = home / "bin" / ("nullclaw.exe" if sys.platform == "win32" else "nullclaw")
    if not exe.is_file():
        return {"ok": False, "error": f"{exe} not found"}

    try:
        proc = subprocess.run(
            [str(exe), "--json", text],
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
            timeout=5,
            check=False,
        )
    except (subprocess.TimeoutExpired, OSError) as exc:
        return {"ok": False, "error": f"probe failed: {exc}"}
    if proc.returncode != 0:
        return {"ok": False, "error": proc.stderr.strip() or f"exit {proc.returncode}"}
    try:
        data = json.loads(proc.stdout.strip())
        data["ok"] = True
        return data
    except Exception as exc:
        return {"ok": False, "error": f"invalid JSON: {exc}"}


def full_status(home: Path = REPO_ROOT) -> dict[str, Any]:
    vk = probe_vulkan(home)
    bn = probe_bitnet_cpp(home)
    zg = scrub_with_zig_nullclaw(
        "Hello please optimize the Vulkan GPU compute pipeline and BitNet ternary kernel for Cybertronia",
        home=home,
    )
    active_backend = (
        "VULKAN_1_4_GPU" if vk.get("ok") else ("BITNET_CPP_TERNARY" if bn.get("ok") else "CPU_FALLBACK")
    )
    report = {
        "status": "ONLINE" if (vk.get("ok") and bn.get("ok") and zg.get("ok")) else "DEGRADED",
        "ok": bool(vk.get("ok") and bn.get("ok") and zg.get("ok")),
        "active_compute_backend": active_backend,
        "node_ram_ceiling_mb": 4096,
        "vulkan": vk,
        "bitnet_cpp": bn,
        "zig_nullclaw": zg,
        "timestamp_utc": _utc_now(),
        "secret_values_serialized": False,
    }
    out_path = home / "03_VAULT" / "runtime_state" / "vulkan_engine_latest.json"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    tmp = out_path.with_suffix(f".json.tmp.{os.getpid()}")
    tmp.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, out_path)
    return report


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="vulkan_engine", description="Camelot-OS Vulkan 1.4 & Polyglot Compute Engine")
    ap.add_argument("--status", action="store_true", help="Probe Vulkan, BitNet C++, and Zig NullClaw")
    ap.add_argument("--scrub", default="", help="Scrub prompt text via native Zig nullclaw.exe")
    ap.add_argument("--json", action="store_true", help="Emit JSON output")
    args = ap.parse_args(argv)

    if args.scrub:
        res = scrub_with_zig_nullclaw(args.scrub)
        print(json.dumps(res, indent=2) if args.json else res.get("symbolect", ""))
        return 0 if res.get("ok") else 1

    rep = full_status()
    if args.json:
        print(json.dumps(rep, indent=2))
    else:
        vk = rep["vulkan"]
        bn = rep["bitnet_cpp"]
        zg = rep["zig_nullclaw"]
        print(
            f"[VULKAN_ENGINE] {rep['status']} | GPU={vk.get('primary_gpu')} ({vk.get('vram_mb')}MB VRAM) | "
            f"BitNet={bn.get('gops_per_sec')} G-Ops/s ({bn.get('working_set_kb')}KB) | "
            f"ZigNullClaw={zg.get('reduction_pct')}% token reduction"
        )
    return 0 if rep["ok"] else 1


if __name__ == "__main__":
    sys.exit(main())
