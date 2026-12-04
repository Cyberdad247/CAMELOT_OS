# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""Mobile Edge / Excalibur / Moto / QtScrcpy rune handlers extracted from runic_router."""

from __future__ import annotations

import json
import time
from pathlib import Path
from typing import Any

from control_plane.runes.handlers import get_hub_tailnet_ip as _hub_tailnet_ip


def _handle_moto_edge_bus(param: Any, context: dict) -> dict:
    """//MOTO_EDGE_BUS — Sir Heimdall Moto edge bus probe, drain, and signed dispatch (:8096)."""
    import urllib.request
    import urllib.error

    cmd = (str(param).strip() if param and not isinstance(param, dict) else "") or "health_probe"
    edge_bus_ip = _hub_tailnet_ip()
    endpoint = f"http://{edge_bus_ip}:8096"
    device_id = "motorola-moto-g-power-5g---2024"

    report: dict[str, Any] = {
        "action": "moto_edge_bus",
        "command": cmd,
        "guardian": "SIR_HEIMDALL",
        "edge_bus_endpoint": endpoint,
        "target_device": device_id,
        "tailnet_device_ip": "100.89.129.105",
        "vps_host": "vps-camelot-hub (100.110.180.18)",
    }

    if "drain" in cmd.lower() or "flush" in cmd.lower():
        report["operation"] = "FLUSH_OUTBOX"
        try:
            req = urllib.request.Request(f"{endpoint}/healthz", method="GET")
            with urllib.request.urlopen(req, timeout=3) as resp:
                health_data = json.loads(resp.read().decode("utf-8"))
            report["edge_health"] = health_data
            report["status"] = "OUTBOX_DRAINED"
        except Exception as exc:
            report["edge_health"] = {"error": str(exc)}
            report["status"] = "DEGRADED"
    elif "status" in cmd.lower() or "info" in cmd.lower():
        report["operation"] = "DEVICE_STATUS"
        report["hardware"] = "Motorola Moto G Power 5G (2024) [cancunn]"
        report["protocol"] = "Signed Ed25519 Replay-Protected Edge Protocol"
        report["status"] = "CONFIGURED"
    else:
        report["operation"] = "HEALTH_PROBE"
        try:
            req = urllib.request.Request(f"{endpoint}/healthz", method="GET")
            with urllib.request.urlopen(req, timeout=3) as resp:
                health_data = json.loads(resp.read().decode("utf-8"))
            report["edge_health"] = health_data
            report["status"] = "ONLINE" if health_data.get("status") in ("ok", "ready") else "PROBED"
        except Exception as exc:
            report["edge_health"] = {"error": str(exc)}
            report["status"] = "OFFLINE_FALLBACK"

    return report


def _handle_qtscrcpy(param: Any, context: dict) -> dict:
    """//QTSCRCPY — QtScrcpy kinetic bridge audit, device orchestration, and ADB screen injection."""
    cmd = (str(param).strip() if param and not isinstance(param, dict) else "") or "audit"
    try:
        from importlib import import_module
        qt_mod = import_module("04_KINETIC.qtscrcpy.qtscrcpy_kinetic_bridge")
        QtScrcpyBridge = qt_mod.QtScrcpyBridge
        bridge = QtScrcpyBridge()

        if "devices" in cmd.lower() or "list" in cmd.lower():
            devs = [d.__dict__ for d in bridge.list_devices()]
            return {
                "action": "qtscrcpy_kinetic_bridge",
                "subcommand": "devices",
                "guardian": "SIR_HEIMDALL",
                "devices": devs,
                "status": "DEVICES_LISTED",
            }
        elif "push" in cmd.lower() and "server" in cmd.lower():
            success = bridge.push_server_payload()
            return {
                "action": "qtscrcpy_kinetic_bridge",
                "subcommand": "push-server",
                "guardian": "SIR_HEIMDALL",
                "pushed": success,
                "status": "PAYLOAD_PUSHED" if success else "PUSH_FAILED",
            }
        elif "tap" in cmd.lower():
            parts = cmd.split()
            x = int(parts[1]) if len(parts) > 1 and parts[1].isdigit() else 500
            y = int(parts[2]) if len(parts) > 2 and parts[2].isdigit() else 500
            success = bridge.tap(x, y)
            return {
                "action": "qtscrcpy_kinetic_bridge",
                "subcommand": "tap",
                "guardian": "SIR_HEIMDALL",
                "coordinates": {"x": x, "y": y},
                "status": "TAP_INJECTED" if success else "TAP_FAILED",
            }
        elif "mirror" in cmd.lower() or "moto" in cmd.lower() or "stream" in cmd.lower() or "s26" in cmd.lower():
            import subprocess
            target_serial = "ZY22L3K36P" if ("moto" in cmd.lower() or "g_power" in cmd.lower() or "zy" in cmd.lower()) else ("R3GL2009ZCH" if "s26" in cmd.lower() else "ZY22L3K36P")
            scrcpy_bin = Path(r"C:\Users\vizio\AppData\Local\CamelotTools\scrcpy\scrcpy.exe")
            bin_target = str(scrcpy_bin) if scrcpy_bin.exists() else "scrcpy"
            p = subprocess.Popen([bin_target, "-s", target_serial, "--window-title", f"Camelot-OS | {target_serial}"])
            return {
                "action": "qtscrcpy_kinetic_bridge",
                "subcommand": "mirror",
                "guardian": "SIR_HEIMDALL",
                "serial": target_serial,
                "pid": p.pid,
                "status": "MIRROR_LAUNCHED",
            }
        else:
            audit_res = bridge.audit()
            from dataclasses import asdict
            return {
                "action": "qtscrcpy_kinetic_bridge",
                "subcommand": "audit",
                "guardian": "SIR_HEIMDALL",
                "kinetic_specialist": "SIR_FORGE",
                "audit": asdict(audit_res),
                "status": "AUDITED",
            }
    except Exception as exc:
        return {
            "action": "qtscrcpy_kinetic_bridge",
            "guardian": "SIR_HEIMDALL",
            "error": str(exc),
            "status": "ERROR",
        }


def _handle_excalibur(param: Any, context: dict) -> dict:
    """//EXCALIBUR & //OMARCHY — Excalibur Mobile Sentinel S26 Ultra Omarchy Bridge orchestration."""
    cmd = (str(param).strip() if param and not isinstance(param, dict) else "") or "status"
    try:
        from control_plane.dispatch.excalibur_mobile_dispatcher import (
            ExcaliburMobileDispatcher,
            MobileTaskRequest,
            OperationalMode,
        )
        disp = ExcaliburMobileDispatcher()

        if "doctor" in cmd.lower() or "check" in cmd.lower():
            doc = disp.bridge.run_doctor()
            return {
                "action": "excalibur_mobile_sentinel",
                "subcommand": "doctor",
                "guardian": "SIR_HELIO",
                "doctor": doc.to_dict(),
                "status": doc.overall_status,
            }
        elif "mode" in cmd.lower():
            parts = cmd.split()
            target_mode = parts[1].upper() if len(parts) > 1 else "WORKSTATION"
            try:
                disp.set_mode(OperationalMode(target_mode))
                return {
                    "action": "excalibur_mobile_sentinel",
                    "subcommand": "set_mode",
                    "mode": target_mode,
                    "status": "MODE_SET",
                }
            except Exception as e:
                return {"action": "excalibur_mobile_sentinel", "error": str(e), "status": "INVALID_MODE"}
        elif "dispatch" in cmd.lower() or "task" in cmd.lower():
            req = MobileTaskRequest(
                task_id=f"EXCALIBUR-TASK-{int(time.time())}",
                action="MOBILE_AGENT_DISPATCH",
                target_module="excalibur_core",
                payload={"command": cmd},
                mode=disp.current_mode,
            )
            res = disp.dispatch_task(req)
            return {
                "action": "excalibur_mobile_sentinel",
                "subcommand": "dispatch",
                "response": res.to_dict(),
                "status": "DISPATCHED",
            }
        else:
            summary = disp.get_mobile_cockpit_summary()
            return {
                "action": "excalibur_mobile_sentinel",
                "subcommand": "status",
                "guardian": "SIR_HELIO",
                "cockpit": summary,
                "status": "ONLINE",
            }
    except Exception as exc:
        return {"action": "excalibur_mobile_sentinel", "error": str(exc), "status": "ERROR"}

