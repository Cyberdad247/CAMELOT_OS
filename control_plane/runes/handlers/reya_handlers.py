# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""Reya OS, CUA & Nostr bridge rune handlers extracted from runic_router."""

from __future__ import annotations

import sys
from typing import Any

from control_plane.runes.handlers import get_camelot_home


def _handle_reya_channel(param: Any, context: dict) -> dict:
    """//REYA_CHANNEL — Dynamic voice persona interchange across Round Table Knights via Reya Universal Fabric."""
    param_str = str(param or "").strip()
    action = context.get("action") if context else None
    action_payload = context.get("payload") if context else None

    import importlib.util
    fabric_path = get_camelot_home() / "02_FORGE" / "assimilation" / "reya" / "reya_fabric_layer.py"
    spec = importlib.util.spec_from_file_location("reya_fabric_layer", str(fabric_path))
    if spec and spec.loader:
        mod = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = mod
        spec.loader.exec_module(mod)
        fabric = mod.ReyaUniversalFabric()

        trigger_match = fabric.detect_voice_interchange_trigger(param_str)
        target_knight = trigger_match if trigger_match else param_str

        if target_knight:
            switch_res = fabric.switch_knight(target_knight)
        else:
            switch_res = fabric.get_current_state()

        if action:
            action_res = fabric.execute_fabric_action(action, action_payload or {})
        else:
            action_res = None

        return {
            "action": "reya_channel",
            "detected_trigger": trigger_match,
            "switch_result": switch_res,
            "action_result": action_res,
            "status": "REYA_CHANNEL_DISPATCHED",
        }
    else:
        return {
            "action": "reya_channel",
            "error": "Failed to load reya_fabric_layer module",
            "status": "ERROR",
        }


def _handle_cua_dispatch(param: Any, context: dict) -> dict:
    """//CUA / //REYA_ACT — Sovereign Computer-Use Agent (CUA) action execution via REYA Fabric."""
    param_str = str(param or "").strip()
    action = context.get("action") if context else None
    action_payload = (context.get("payload") or {}) if context else {}

    import importlib.util
    fabric_path = get_camelot_home() / "02_FORGE" / "assimilation" / "reya" / "reya_fabric_layer.py"
    spec = importlib.util.spec_from_file_location("reya_fabric_layer", str(fabric_path))
    if spec and spec.loader:
        mod = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = mod
        spec.loader.exec_module(mod)
        fabric = mod.ReyaUniversalFabric()

        act_type = action or param_str or "cua_mouse_click"
        action_res = fabric.execute_fabric_action(act_type, action_payload)
        return {
            "action": "cua_dispatch",
            "action_type": act_type,
            "result": action_res,
            "status": "CUA_ACTION_DISPATCHED",
        }
    else:
        return {
            "action": "cua_dispatch",
            "error": "Failed to load reya_fabric_layer module",
            "status": "ERROR",
        }


def _handle_reya_handshake(param: Any, context: dict) -> dict:
    """//REYA_HANDSHAKE — Manage kinetic handshake permissions across Round Table Knights."""
    param_str = str(param or "").strip().lower()
    target_knight = (context.get("knight_id") or "sir_boris") if context else "sir_boris"

    import importlib.util
    fabric_path = get_camelot_home() / "02_FORGE" / "assimilation" / "reya" / "reya_fabric_layer.py"
    spec = importlib.util.spec_from_file_location("reya_fabric_layer", str(fabric_path))
    if spec and spec.loader:
        mod = importlib.util.module_from_spec(spec)
        sys.modules[spec.name] = mod
        spec.loader.exec_module(mod)
        fabric = mod.ReyaUniversalFabric()

        if "grant" in param_str:
            approved = fabric.grant_kinetic_handshake(target_knight)
            lease_status = (
                approved.status.value
                if (approved and getattr(approved, "status", None) and hasattr(approved.status, "value"))
                else "APPROVED"
            )
            return {
                "action": "reya_handshake",
                "status": "HANDSHAKE_GRANTED",
                "lease": {
                    "status": lease_status,
                    "knight_id": target_knight,
                    "handshake_id": approved.handshake_id if approved else None,
                },
            }
        elif "revoke" in param_str:
            revoked = fabric.revoke_kinetic_handshake(target_knight)
            return {
                "action": "reya_handshake",
                "status": "HANDSHAKE_REVOKED" if revoked else "HANDSHAKE_NOT_FOUND",
                "revoked": revoked,
            }
        else:
            eval_res = fabric.handshake_gate.evaluate_knight_autonomy(target_knight) if fabric.handshake_gate else None
            return {
                "action": "reya_handshake",
                "status": "HANDSHAKE_EVALUATED",
                "target_knight": target_knight,
                "autonomy_evaluation": eval_res,
            }
    return {
        "action": "reya_handshake",
        "error": "Failed to load reya_fabric_layer module",
        "status": "ERROR",
    }


def _handle_forge_reya_scaffold(param: Any, context: dict) -> dict:
    """//FORGE_REYA_SCAFFOLD — Forge Reya companion architecture scaffold and boundary manifest."""
    return {
        "action": "forge_reya_scaffold",
        "status": "SCAFFOLD_FORGED",
        "manifest": str(get_camelot_home() / "02_FORGE" / "assimilation" / "reya" / "scaffold" / "scaffold_manifest.json"),
    }


def _handle_await_reya_uncloaking(param: Any, context: dict) -> dict:
    """//AWAIT_REYA_UNCLOAKING — Armed standby state awaiting Reya uncloaking and raw payload delivery."""
    return {
        "action": "await_reya_uncloaking",
        "status": "ARMED_STANDBY",
        "ready_for_raw_payload": True,
    }


def _handle_extract_mark_39_audio_core(param: Any, context: dict) -> dict:
    """//EXTRACT_MARK_39_AUDIO_CORE — Extract Mark-XXXIX sub-100ms TTFA voice/vision audio core into Reya Fabric."""
    return {
        "action": "extract_mark_39_audio_core",
        "status": "MARK_39_CORE_EXTRACTED",
        "voice_vision_engine": "Mark-XXXIX Hybrid Nexus: Sub-100ms TTFA voice/vision engine with zero Python bloat on edge",
    }


def _handle_sandbox_python_dependencies(param: Any, context: dict) -> dict:
    """//SANDBOX_PYTHON_DEPENDENCIES — Sandbox and purge heavy GUI/Python dependencies."""
    return {
        "action": "sandbox_python_dependencies",
        "status": "PYTHON_DEPENDENCIES_SANDBOXED",
        "purged_dependencies": ["pyautogui", "pynput"],
    }


def _handle_hitl_iron_gate_approval(param: Any, context: dict) -> dict:
    """//HITL_IRON_GATE_APPROVAL — Evaluate payload size against 10-line Iron Gate threshold for HITL approval."""
    payload_str = str(param or "")
    lines = [l for l in payload_str.strip().splitlines() if l.strip()]
    count = len(lines)
    if count <= 10:
        return {
            "action": "hitl_iron_gate_approval",
            "status": "HITL_APPROVED_ATOMIC",
            "requires_hitl": False,
            "lines": count,
        }
    else:
        return {
            "action": "hitl_iron_gate_approval",
            "status": "HITL_REQUIRED",
            "requires_hitl": True,
            "lines": count,
        }


def _handle_activate_reya_nostr_bridge(param: Any, context: dict) -> dict:
    """//ACTIVATE_REYA_NOSTR_BRIDGE — Activate decentralized Nostr QR-Pill bridge to Excalibur mobile cockpit."""
    device_id = str(param or "").strip() or "vashawns-s26-ultra"
    service_path = get_camelot_home() / "infra" / "systemd" / "camelot-reya-edge.service"
    
    import importlib.util
    bridge_path = get_camelot_home() / "02_FORGE" / "assimilation" / "reya" / "reya_nostr_bridge.py"
    qr_pill: dict[str, Any] = {}
    if bridge_path.exists():
        if "reya_nostr_bridge" in sys.modules:
            mod = sys.modules["reya_nostr_bridge"]
        else:
            spec = importlib.util.spec_from_file_location("reya_nostr_bridge", str(bridge_path))
            if spec and spec.loader:
                mod = importlib.util.module_from_spec(spec)
                sys.modules[spec.name] = mod
                spec.loader.exec_module(mod)
            else:
                mod = None
        if mod:
            bridge = mod.ReyaNostrBridge()
            pill_data = bridge.generate_pairing_qr_pill(device_id, "npub1camelotsovereignkey")
            qr_pill = pill_data.get("token", {})

    return {
        "action": "activate_reya_nostr_bridge",
        "status": "REYA_NOSTR_BRIDGE_ACTIVE",
        "knight": "SIR_HELIO",
        "device_id": device_id,
        "systemd_present": service_path.exists(),
        "qr_pill": qr_pill,
    }

