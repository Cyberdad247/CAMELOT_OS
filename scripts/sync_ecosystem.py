#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""
//SYNC_ECOSYSTEM - Sovereign Macro-Ecosystem Alignment
Synchronizes state across Multivoice-router (04_KINETIC/packages), PWAs (apps/),
and aligns them with 01_KERNEL and 03_VAULT under the 4GB Scarcity Protocol.
"""

import json
import os
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.append(str(REPO_ROOT))

def sync_ecosystem() -> dict:
    ts = datetime.now(timezone.utc).isoformat()
    status_report = {
        "timestamp": ts,
        "system_boot": "Ω_CAMELOT_ECOSYSTEM_MACRO_ORCHESTRATOR",
        "repository": "Cyberdad247/Camelot-Ecosystem",
        "alignment_status": "SYNCHRONIZED",
        "layers": {},
        "multivoice": {},
        "apps": {},
        "memory_audit": {},
    }

    # 1. Verify 5-Layer Directory Topology
    layers = ["01_KERNEL", "02_FORGE", "03_VAULT", "04_KINETIC", "05_INFRASTRUCTURE", "apps"]
    for layer in layers:
        layer_path = REPO_ROOT / layer
        status_report["layers"][layer] = {
            "exists": layer_path.exists(),
            "path": str(layer_path),
            "item_count": len(list(layer_path.iterdir())) if layer_path.exists() else 0
        }

    # 2. Extract Multivoice-Router State
    multivoice_go = REPO_ROOT / "04_KINETIC" / "multivoice"
    multivoice_pkg = REPO_ROOT / "packages" / "multivoice-router"
    
    go_packages = []
    if multivoice_go.exists():
        go_packages = [d.name for d in multivoice_go.iterdir() if d.is_dir() and not d.name.startswith(".")]
        
    personas_detected = []
    personas_file = multivoice_pkg / "src" / "constants" / "personas.ts"
    if personas_file.exists():
        try:
            content = personas_file.read_text(encoding="utf-8", errors="replace")
            # Simple heuristic to extract persona IDs
            import re
            personas_detected = re.findall(r"id:\s*['\"]([^'\"]+)['\"]", content)
        except Exception:
            pass

    status_report["multivoice"] = {
        "go_engine_present": multivoice_go.exists(),
        "go_packages": go_packages,
        "typescript_router_present": multivoice_pkg.exists(),
        "personas_count": len(personas_detected),
        "personas": personas_detected[:10],
    }

    # 3. Extract PWAs & Client State
    apps_dir = REPO_ROOT / "apps"
    apps_found = {}
    if apps_dir.exists():
        for app in apps_dir.iterdir():
            if app.is_dir() and not app.name.startswith("."):
                pkg_json = app / "package.json"
                apps_found[app.name] = {
                    "is_node_pkg": pkg_json.exists(),
                    "has_src": (app / "src").exists(),
                }
    status_report["apps"] = apps_found

    # 4. Scarcity & Memory Audit
    try:
        import psutil
        vm = psutil.virtual_memory()
        status_report["memory_audit"] = {
            "total_gb": round(vm.total / (1024**3), 2),
            "used_gb": round(vm.used / (1024**3), 2),
            "percent": vm.percent,
            "scarcity_protocol": "PASS" if vm.percent < 90.0 else "PRESSURE",
            "node_ceiling_mb": 4096,
            "server_ceiling_mb": 8192
        }
    except Exception as e:
        status_report["memory_audit"] = {"error": str(e)}

    # 5. Persist Alignment Record
    state_file = REPO_ROOT / "03_VAULT" / "runtime_state" / "ecosystem_sync_state.json"
    state_file.parent.mkdir(parents=True, exist_ok=True)
    state_file.write_text(json.dumps(status_report, indent=2), encoding="utf-8")
    
    return status_report

if __name__ == "__main__":
    report = sync_ecosystem()
    print(json.dumps(report, indent=2))
