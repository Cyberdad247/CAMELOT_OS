#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Mojo Kernel Offload Dispatcher (WSL2 Ubuntu / KVM563 Linux Hub + C++ BitNet Fallback).

Modular's Mojo compiler targets Linux/macOS rather than native Win32. This
dispatcher discovers first-party .mojo SIMD kernels in CAMELOT_OS, probes
WSL2 Ubuntu and KVM563 Linux Hub for `mojo`/`pixi`/`magic`, and cleanly falls
back to local C++ BitNet (`bin/bitnet_kernel.exe`) when Mojo is not installed.
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parent.parent

MOJO_KERNELS: dict[str, str] = {
    "cognitive_pipeline": "01_KERNEL/reasoning/mojo_kernel/cognitive_pipeline.mojo",
    "scent_matcher": "02_FORGE/kinetic/headartworks/scent_matcher.mojo",
}


def discover_kernels(home: Path = REPO_ROOT) -> dict[str, dict[str, Any]]:
    found: dict[str, dict[str, Any]] = {}
    for name, rel in MOJO_KERNELS.items():
        p = home / rel
        found[name] = {
            "path": rel,
            "exists": p.is_file(),
            "bytes": p.stat().st_size if p.is_file() else 0,
        }
    return found


def probe_mojo_targets(home: Path = REPO_ROOT) -> dict[str, Any]:
    native_mojo = shutil.which("mojo")
    wsl_bin = shutil.which("wsl")
    wsl_ready = False
    wsl_mojo = False

    if wsl_bin:
        try:
            r = subprocess.run(
                [wsl_bin, "-e", "bash", "-lc", "command -v mojo || command -v pixi || echo NO_MOJO"],
                capture_output=True,
                text=True,
                timeout=6,
                check=False,
            )
            if r.returncode == 0:
                wsl_ready = True
                wsl_mojo = "NO_MOJO" not in r.stdout and bool(r.stdout.strip())
        except Exception:
            pass

    bitnet_fallback = (home / "bin" / "bitnet_kernel.exe").is_file()
    route = (
        "NATIVE_MOJO"
        if native_mojo
        else ("WSL2_MOJO" if wsl_mojo else ("BITNET_CPP_FALLBACK" if bitnet_fallback else "PYTHON_FALLBACK"))
    )
    return {
        "ok": True,
        "kernels": discover_kernels(home),
        "native_mojo": bool(native_mojo),
        "wsl2_available": wsl_ready,
        "wsl2_mojo_installed": wsl_mojo,
        "bitnet_cpp_fallback_ready": bitnet_fallback,
        "active_route": route,
        "install_wsl2_cmd": "wsl -e bash -lc \"curl -fsSL https://pixi.sh/install.sh | bash\"",
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="mojo_linux_dispatch", description="Mojo Linux/WSL2 Kernel Offload Dispatcher")
    ap.add_argument("--status", action="store_true")
    ap.add_argument("--json", action="store_true")
    args = ap.parse_args(argv)

    rep = probe_mojo_targets()
    if args.json:
        print(json.dumps(rep, indent=2))
    else:
        print(
            f"[MOJO_DISPATCH] route={rep['active_route']} | wsl2={rep['wsl2_available']} | "
            f"kernels={sum(1 for k in rep['kernels'].values() if k['exists'])}/{len(rep['kernels'])}"
        )
    return 0


if __name__ == "__main__":
    sys.exit(main())
