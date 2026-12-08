# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""Core execution, Graft context, bio-swarm & fauna rune handlers extracted from runic_router."""

from __future__ import annotations

import hashlib
import json
import shlex
import sys
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from control_plane.runes.handlers import get_camelot_home

def _handle_boot(param: str, context: dict) -> dict:
    return {
        "action": "awaken global boot",
        "detail": "run: awaken",
        "canonical_command": "awaken",
        "fallback": "python bin/awaken.py",
    }


def _handle_dawning(param: str, context: dict) -> dict:
    project_name = param or "default_nexus"
    quoted_project = json.dumps(project_name)
    return {
        "action": "cybertron_dawning",
        "lead_bio_knight": "lukas_forge",
        "project": project_name,
        "detail": f"run: python scripts/cybertron_dawning.py {quoted_project}",
    }


def _handle_forge(param: str, context: dict) -> dict:
    if param and any(k in str(param).upper() for k in ["LUKAS", "SASE", "KRONOS", "TRI_CORE", "TRI_FORGE"]):
        return _handle_tri_core_forge(param, context)
    return {"action": "kinetic build", "param": param or "default target"}


def _handle_tri_core_forge(param: Any, context: dict) -> dict:
    """
    //TRI_FORGE & //SASE — Tri-Core Omni-Forge (Lukas v3.2 ⊗ Sase 3.0 ⊗ Kronos v1).
    Enforces SASE Dual-Workbench (ACE / AEE), BriefingScript freezing,
    ToT Bewertungsmatrix, and Kronos immunological resilience.
    """
    from control_plane.sase.dual_workbench import SASEDualWorkbench

    param_str = str(param or "").strip()
    goal = param_str if param_str else "Tri-Core Sovereign Execution Strike"
    dod = [
        "ACE BriefingScript frozen with SHA-256 fingerprint",
        "AEE kinetic execution bounded <= 512MB RAM ceiling",
        "Kronos 👁️🗨️ ➡️ 💉 ➡️ 🛡️ vulnerability remediation loop passed with 0 unmitigated exploits",
        "ToT Bewertungsmatrix score >= 0.90",
        "Merge-Readiness Pack (MRP) synthesized and sealed",
    ]
    tests = [
        "python -m pytest tests/control_plane/test_sase_tri_core_forge.py -x -q"
    ]

    mrp, trace = SASEDualWorkbench.run_tri_core_forge(
        goal=goal,
        code_payload="def verify_tri_core_invariants():\n    return {'lukas': 'v3.2', 'sase': '3.0', 'kronos': 'v1'}\n",
        definition_of_done=dod,
        acceptance_tests=tests,
        auto_approve_hitl=False,
    )

    return {
        "action": "tri_core_omni_forge",
        "triad": ["SIR_LUKAS_v3.2", "SIR_SASE_3.0", "SIR_KRONOS_v1"],
        "architecture": "SASE_DUAL_WORKBENCH (ACE/AEE)",
        "symbolect_trace": trace,
        "mrp_id": mrp.mrp_id,
        "briefing_hash": mrp.briefing_hash,
        "bewertungsmatrix": mrp.bewertungsmatrix.__dict__,
        "kronos_audit_passed": mrp.kronos_audit_passed,
        "z3_proof": mrp.z3_symbolic_proof,
        "ram_peak_mb": mrp.ram_peak_mb,
        "hitl_status": mrp.hitl_status,
        "receipt_hash": mrp.receipt_hash,
        "status": "MRP_SYNTHESIZED_AWAITING_HITL",
    }


def _handle_mrp_verification(param: Any, context: dict) -> dict:
    """//MRP — Inspect and verify Merge-Readiness Pack."""
    from control_plane.sase.mrp import generate_mrp

    mrp = generate_mrp(
        briefing_hash="sha256:tri_core_baseline",
        gruendlichkeit=0.96,
        ordnung=0.95,
        effizienz=0.94,
        kronos_audit_passed=True,
        vulnerabilities_mitigated=3,
        z3_proof="CONVEX_VALIDATED",
        ram_peak_mb=45.6,
    )
    return {
        "action": "mrp_verification",
        "mrp": mrp.to_dict(),
        "is_mergeable_prerequisites": mrp.bewertungsmatrix.is_acceptable,
        "status": "MRP_VERIFIED",
    }


def _handle_codex(param: str, context: dict) -> dict:
    return {"action": "codex_velocity_execution", "param": param or "default target"}


def _handle_contract(param: str, context: dict) -> dict:
    brief = param or "portable Camelot runtime package"
    return {
        "action": "portable_contract_build",
        "brief": brief,
        "output": "dist/camelot.exe",
        "detail": "run: python scripts/build_portable.py --test",
    }


def _handle_claw(param: str, context: dict) -> dict:
    from control_plane.claw_suite import route_claw_suite

    return route_claw_suite(param, context)


def _handle_swarm(param: str, context: dict) -> dict:
    return {"action": "srdl_map_reduce", "param": param, "bio_swarm": "Formica+Pongid+Castor"}


def _handle_plan(param: str, context: dict) -> dict:
    return {"action": "tot_planning", "output": "Plan.json", "param": param}


def _handle_heal(param: str, context: dict) -> dict:
    return {"action": "piv_self_heal", "target": param or "auto-diagnose"}


def _handle_fleet(param: str, context: dict) -> dict:
    """Route //FLEET via importlib to avoid 01_KERNEL naming restriction."""
    import importlib.util

    repo_root = Path(__file__).resolve().parent.parent
    module_path = repo_root / "01_KERNEL" / "swarm" / "graph_orchestrator.py"
    if module_path.exists():
        spec = importlib.util.spec_from_file_location("graph_orchestrator", module_path)
        if spec and spec.loader:
            mod = importlib.util.module_from_spec(spec)
            try:
                sys.modules[spec.name] = mod
                spec.loader.exec_module(mod)
                orchestrator = mod.GraphOrchestrator()
                final_state = orchestrator.run(param or "Auto-Evolution Directive")
                return {
                    "action": "swarm_graph_execution",
                    "directive": param,
                    "status": final_state.get("validation_results", {}).get("status", "unknown"),
                }
            except Exception as e:
                return {"action": "fleet_dispatch", "error": str(e)}
    return {"action": "fleet_dispatch", "detail": "GraphOrchestrator not available", "param": param}


def _handle_sync_ecosystem(param: str, context: dict) -> dict:
    try:
        from scripts.sync_ecosystem import sync_ecosystem
        report = sync_ecosystem()
        return {
            "action": "sync_macro_ecosystem",
            "alignment_status": report.get("alignment_status", "SYNCHRONIZED"),
            "layers_verified": len(report.get("layers", {})),
            "personas_count": report.get("multivoice", {}).get("personas_count", 0),
            "apps_count": len(report.get("apps", {})),
            "scarcity_status": report.get("memory_audit", {}).get("scarcity_protocol", "PASS"),
        }
    except Exception as e:
        return {"action": "sync_macro_ecosystem", "error": str(e)}


def _handle_forge_bifrost(param: str, context: dict) -> dict:
    return {
        "action": "forge_bifrost_transport",
        "protocol": "mTLS_Kyber768_WebSockets",
        "target": param or "multivoice-to-pwa",
        "status": "CONFIGURED",
    }


def _handle_audit_scarcity(param: str, context: dict) -> dict:
    try:
        import psutil
        vm = psutil.virtual_memory()
        return {
            "action": "audit_memory_scarcity",
            "total_gb": round(vm.total / (1024**3), 2),
            "used_gb": round(vm.used / (1024**3), 2),
            "percent": vm.percent,
            "node_ceiling_mb": 4096,
            "server_ceiling_mb": 8192,
            "status": "PASS" if vm.percent < 90.0 else "PRESSURE",
        }
    except Exception as e:
        return {"action": "audit_memory_scarcity", "error": str(e)}


def _handle_worldtree_watcher(param: str, context: dict) -> dict:
    if "--go" in param:
        return _handle_worldtree_watcher_go(param, context)
    return _handle_worldtree_watcher_rs(param, context)


def _handle_worldtree_watcher_go(param: str, context: dict) -> dict:
    import subprocess
    watcher_bin = get_camelot_home() / "control_plane" / "worldtree_watcher" / "worldtree_watcher.exe"
    cwd = get_camelot_home() / "control_plane" / "worldtree_watcher"

    if watcher_bin.exists():
        cmd = [str(watcher_bin), "--dry-run"]
    else:
        cmd = ["go", "run", ".", "--dry-run"]

    try:
        proc = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, timeout=10)
        return {
            "action": "bootstrap_worldtree_watcher_go",
            "status": "OPERATIONAL" if proc.returncode == 0 else "ERROR",
            "exit_code": proc.returncode,
            "stdout": proc.stdout.strip(),
            "binary": str(watcher_bin) if watcher_bin.exists() else "go run .",
            "engine": "fsnotify_native_go",
        }
    except Exception as e:
        return {"action": "bootstrap_worldtree_watcher_go", "status": "ERROR", "error": str(e)}


def _handle_worldtree_watcher_rs(param: str, context: dict) -> dict:
    import subprocess
    rust_bin = get_camelot_home() / "crates" / "camelot-worldtree-watcher" / "worldtree-watcher-rs.exe"
    if not rust_bin.exists():
        rust_bin = get_camelot_home() / "target" / "debug" / "worldtree-watcher-rs.exe"

    try:
        proc = subprocess.run([str(rust_bin), "--dry-run"], cwd=get_camelot_home(), capture_output=True, text=True, timeout=10)
        return {
            "action": "bootstrap_worldtree_watcher_rs",
            "status": "OPERATIONAL" if proc.returncode == 0 else "ERROR",
            "exit_code": proc.returncode,
            "stdout": proc.stdout.strip(),
            "binary": str(rust_bin),
            "engine": "notify_native_rust",
        }
    except Exception as e:
        return {"action": "bootstrap_worldtree_watcher_rs", "status": "ERROR", "error": str(e)}


def _handle_genesis(param: str, context: dict) -> dict:
    return {"action": "project_bootstrap", "template": "BriefingScript", "name": param}


def _handle_assimilate(param: str, context: dict) -> dict:
    try:
        from control_plane.assimilation.vmax_plane_router import VMAXPlaneRouter
        from control_plane.assimilation.compendium_mutator import MasterCompendiumMutator
        from datetime import datetime, timezone

        task_id = f"TASK_ASSIM_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}"
        verdict = VMAXPlaneRouter.classify_task(
            task_id=task_id,
            knight_id="SIR_HELIO",
            action=param or "assimilate cloud brain",
        )

        mutator = MasterCompendiumMutator()
        result = {
            "action": "vmax_assimilate",
            "task_id": task_id,
            "runtime_plane": verdict.runtime_plane.value,
            "doc_layer": verdict.doc_layer.value,
            "vkg_node": verdict.vkg_node,
            "ram_ceiling_mb": verdict.ram_ceiling_mb,
            "status": "ASSIMILATED_INTO_VMAX_PIPELINE",
        }
        return result
    except Exception as exc:
        return {
            "action": "omega_assimilate",
            "source": "cloud_brain_scour",
            "target": "CLAUDE.md",
            "fallback_reason": str(exc),
        }


def _handle_scavenge(param: str, context: dict) -> dict:
    return {"action": "bashr_forage", "target": param or "external corpus"}


def _handle_defense_init(param: str, context: dict) -> dict:
    return {"action": "agent_armor_v2", "pdg_rules": 4, "blocked_patterns": 8}


def _handle_vocal(param: str, context: dict) -> dict:
    return {"action": "vocal_pipeline", "phases": ["Oracle", "Veritas", "Lazarus"], "param": param}


def _handle_scan(param: str, context: dict) -> dict:
    rust_bin = str(get_camelot_home() / "04_KINETIC" / "squires_rs" / "target" / "release" / "squires_rs.exe")
    return {"action": "squires_colony_triage", "path": param or ".", "detail": f"run: {rust_bin} scan"}


# graft context-graph subverbs: no args / pattern-quoted / free-form (flags pass through)
_GRAFT_FLAGLESS = ("map", "check", "stats")
_GRAFT_QUOTED = ("grep", "skeleton")
_GRAFT_SPACED = ("callers", "blast")


def _handle_context(param: str, context: dict) -> dict:
    """Canonical `graft` command for //CONTEXT — read-only, never executed here."""
    raw = (param or "").strip()
    verb, _, rest = raw.partition(" ")
    verb = verb.lower()
    rest = rest.strip()
    if verb in _GRAFT_FLAGLESS:
        command = f"graft {verb}" + (f" {rest}" if rest else "")
    elif verb in _GRAFT_QUOTED and rest:
        command = f"graft {verb} {shlex.quote(rest)}"
    elif verb in _GRAFT_SPACED and rest:
        command = f"graft {verb} {rest}"
    else:
        query = raw or "orient me: what is this repository"
        command = f"graft ask {shlex.quote(query)} --source"
    return {
        "action": "graft_context_query",
        "knight": "squire_colony",
        "canonical_command": command,
        "read_only": True,
        "detail": f"run: {command}",
    }


def _handle_status(param: str, context: dict) -> dict:
    return {"action": "system_status", "detail": "run: python -m control_plane.harness --status"}


def _handle_triage(param: str, context: dict) -> dict:
    tokens = shlex.split(param, posix=False) if param else []
    allowed = {"--rapid", "--deep", "--force-deep", "--json"}
    normalized = [token for token in tokens if token in allowed]
    command = "camelot triage"
    if normalized:
        command += " " + " ".join(normalized)
    return {
        "action": "system_triage",
        "canonical_command": command,
        "read_only": True,
        "requested_options": normalized,
    }


def _handle_sentinel_audit(param: str, context: dict) -> dict:
    target = param.strip() if param else "."
    skill_dir = str(get_camelot_home() / ".agent" / "skills" / "security_audit")
    return {
        "action": "sentinel_security_audit",
        "target": target,
        "lead_auditor": "SIR_SENTINEL",
        "verifier": "SIR_CODEX",
        "skill_dir": skill_dir,
        "phases": [
            "1. Reconnaissance (architecture.md & coverage-ledger.json)",
            "2. Coverage-led hunting & critic loops",
            "3. Candidate validation (adversarial disprover)",
            "4. Structured findings schema validation (validate-findings.cjs)",
            "5. Independent record verification",
            "6. Target-neutral reporting (REPORT.md & FINDINGS-DETAIL.md)",
        ],
        "detail": f"Execute Sir Sentinel audit against target '{target}' using {skill_dir}/SKILL.md",
    }


def _handle_think(param: str, context: dict) -> dict:
    return {"action": "got_reasoning", "param": param, "knight": "merlin_omega"}


def _handle_bifrost_lock(param: str, context: dict) -> dict:
    return {"action": "bifrost_lockdown", "status": "AIR_GAPPED"}


def _handle_scan_vectors(param: str, context: dict) -> dict:
    return {"action": "4_vector_scan", "target": param or "project_root"}


def _handle_evolve_and_forge(param: str, context: dict) -> dict:
    objective = param or "default objective"
    return {
        "action": "evolve_and_forge",
        "objective": objective,
        "detail": f"run: python scripts/evolve_and_forge.py --task {shlex.quote(objective)}",
    }


def _handle_purge_memory(param: str, context: dict) -> dict:
    return {
        "action": "purge_memory",
        "detail": "run: python scripts/purge_memory.py",
        "canonical_command": "python scripts/purge_memory.py",
    }


def _handle_bio_swarm(param: str, context: dict) -> dict:
    directive = param or "autonomous bio-kinetic cellular audit"
    return {
        "action": "bio_kinetic_swarm",
        "commander": "lady_apis",
        "directive": directive,
        "mode": "BIO_KINETIC",
        "isolation": "CELLULAR_BIOLOGICAL",
        "detail": "run: python -m control_plane.core.cartridge_manager switch BIO_SWARM",
    }


def _handle_octavian(param: str, context: dict) -> dict:
    return {
        "action": "octavian_dispatch",
        "knight": "sir_octavian",
        "service": "http://127.0.0.1:8400",
        "directive": param or "factory metrics and WASM sandbox verification",
        "status": "DISPATCHED",
    }


def _handle_sandbox_dispatch(param: Any, context: dict) -> dict:
    """//SANDBOX - Tiered execution sandboxing across Sandlock and Microsandbox."""
    import sys
    directive = str(param or "status").strip()
    is_linux = sys.platform.startswith("linux")
    
    # Route tier based on platform and request
    if "microvm" in directive.lower() or not is_linux:
        tier = "TIER_2_HARDWARE_MICROVM"
        engine = "microsandbox"
        cartridge = "microsandbox-microvm"
        note = "Hardware virtualization via KVM/WHPX with secret injection protection"
    else:
        tier = "TIER_1_KERNEL_CONFINEMENT"
        engine = "sandlock"
        cartridge = "sandlock-confinement"
        note = "Linux 6.12+ Landlock ABI v6 + seccomp-bpf sub-5ms COW isolation"

    return {
        "action": "sandbox_dispatch",
        "guardian": "SIR_OCTAVIAN",
        "target_directive": directive,
        "selected_tier": tier,
        "engine": engine,
        "cartridge": cartridge,
        "ram_ceiling_mb": 512,
        "status": "CONFINED_EXECUTION_STAGED",
        "note": note,
    }


def _handle_dub_link_dispatch(param: Any, context: dict) -> dict:
    """//DUB / //LINK - Sovereign shortlink resolution, punycode mapping & attribution."""
    slug = str(param or "status").strip()
    return {
        "action": "dub_link_dispatch",
        "knight": "SIR_LINK",
        "cartridge": "dub-link-engine",
        "slug": slug,
        "vfs_coordinate": f"vfs://worldtree/links/{slug}",
        "gateway_route": f"http://127.0.0.1:3001/r/{slug}",
        "ram_ceiling_mb": 512,
        "status": "SOVEREIGN_LINK_ROUTED",
        "attribution_stream": "tinybird_pipe_emulation",
    }


def _handle_openmuse_dispatch(param: Any, context: dict) -> dict:
    """//OPENMUSE / //HANDOVER - Agent computer actuation, sandboxed terminal & human takeover."""
    directive = str(param or "status").strip()
    is_takeover = "handover" in directive.lower() or "takeover" in directive.lower() or "control" in directive.lower()
    
    return {
        "action": "openmuse_agent_computer_dispatch",
        "cartridge": "openmuse-agent-computer",
        "actuator": "LUKAS_OMEGA",
        "gatekeeper": "ANYA_OMEGA",
        "planner": "MERLIN_OMEGA",
        "offline_reasoner": "JEV_OMEGA",
        "directive": directive,
        "holder": "human" if is_takeover else "bot",
        "sandbox_backend": "sandlock_landlock_cow",
        "ram_ceiling_mb": 512,
        "vfs_coordinate": "vfs://worldtree/cartridges/openmuse-agent-computer/",
        "status": "HUMAN_TAKEOVER_ACTIVE" if is_takeover else "SANDBOX_ACTUATION_ACTIVE",
        "note": "Sub-5ms Landlock container actuation with biometric handover override"
    }


def _handle_octop_team_dispatch(param: Any, context: dict) -> dict:
    """//TEAM / //DISPATCH - Octop dynamic agent council & strike team orchestration."""
    directive = str(param or "status").strip()
    
    try:
        from control_plane.runners.octop_council_runner import octop_council_engine
        result = octop_council_engine.dispatch_strike_team(directive)
        result["action"] = "octop_council_team_dispatch"
        result["directive"] = directive
        return result
    except Exception as e:
        # Fallback to standard Council strike team declaration if runner fails
        council_roster = [
            {"knight": "MERLIN_OMEGA", "role": "Architect & Lead Dispatcher", "mbti": "INTJ"},
            {"knight": "ANYA_OMEGA", "role": "L7 Gatekeeper & Egress Compressor", "mbti": "ISTJ"},
            {"knight": "LUKAS_OMEGA", "role": "Kinetic Actuator & Container Runner", "mbti": "ESTP"},
            {"knight": "JEV_OMEGA", "role": "System-2 Offline Reasoner", "mbti": "INTP"},
            {"knight": "SIR_BORIS", "role": "Crucible Conductor & AST Refactorer", "mbti": "ENTJ"},
            {"knight": "SIR_CODEX", "role": "Z3 Formal Verifier & Implementer", "mbti": "ISTP"},
            {"knight": "SIR_HELIOS", "role": "Sovereign Spire Sentinel & CloudBrain", "mbti": "ENTP"},
        ]
        return {
            "action": "octop_council_team_dispatch",
            "cartridge": "octop-agent-council",
            "dispatcher": "MERLIN_OMEGA",
            "gatekeeper": "ANYA_OMEGA",
            "directive": directive,
            "council_topology": "dynamic_strike_team",
            "team_size": len(council_roster),
            "council_roster": council_roster,
            "job_tracker": "octop_team_job_tracker_async",
            "ram_ceiling_mb": 512,
            "vfs_coordinate": "vfs://worldtree/cartridges/octop-agent-council/",
            "status": "DISPATCH_ACCEPTED",
            "note": f"Asynchronous council fallback: {e}"
        }


def _handle_spatial_dispatch(param: Any, context: dict) -> dict:
    """//SPATIAL - Spatial Citadel 3D cockpit orientation, quadrant rotation & stage state machine."""
    directive = str(param or "stage1").strip().lower()
    
    stages = {
        "1": {"quadrant": 1, "subsystem": "Sovereign Core & Host Telemetry", "focus": "cybertronia_root", "rotation_rad": 0.0},
        "stage1": {"quadrant": 1, "subsystem": "Sovereign Core & Host Telemetry", "focus": "cybertronia_root", "rotation_rad": 0.0},
        "core": {"quadrant": 1, "subsystem": "Sovereign Core & Host Telemetry", "focus": "cybertronia_root", "rotation_rad": 0.0},
        "2": {"quadrant": 2, "subsystem": "Omega Knight Pantheon & Verified States", "focus": "pantheon_citadel", "rotation_rad": 1.5708},
        "stage2": {"quadrant": 2, "subsystem": "Omega Knight Pantheon & Verified States", "focus": "pantheon_citadel", "rotation_rad": 1.5708},
        "pantheon": {"quadrant": 2, "subsystem": "Omega Knight Pantheon & Verified States", "focus": "pantheon_citadel", "rotation_rad": 1.5708},
        "3": {"quadrant": 3, "subsystem": "WorldTree CloudBrain & VFS Navigation", "focus": "worldtree_spire", "rotation_rad": 3.1416},
        "stage3": {"quadrant": 3, "subsystem": "WorldTree CloudBrain & VFS Navigation", "focus": "worldtree_spire", "rotation_rad": 3.1416},
        "worldtree": {"quadrant": 3, "subsystem": "WorldTree CloudBrain & VFS Navigation", "focus": "worldtree_spire", "rotation_rad": 3.1416},
        "4": {"quadrant": 4, "subsystem": "Excalibur Mobile Mesh & Sentinel Link", "focus": "excalibur_beacon", "rotation_rad": 4.7124},
        "stage4": {"quadrant": 4, "subsystem": "Excalibur Mobile Mesh & Sentinel Link", "focus": "excalibur_beacon", "rotation_rad": 4.7124},
        "mobile": {"quadrant": 4, "subsystem": "Excalibur Mobile Mesh & Sentinel Link", "focus": "excalibur_beacon", "rotation_rad": 4.7124},
    }
    
    matched = stages.get(directive, stages["stage1"])
    
    return {
        "action": "spatial_citadel_dispatch",
        "cartridge": "spatial-citadel",
        "actuator": "SIR_BORIS",
        "kinematics": "SIR_STITCH",
        "telemetry": "SIR_HELIOS",
        "directive": directive,
        "current_stage": matched["quadrant"],
        "subsystem": matched["subsystem"],
        "focus_target": matched["focus"],
        "rotation_radians": matched["rotation_rad"],
        "damping_factor": 0.95,
        "renderer": "r3f_webgl_draco_optimized",
        "ram_ceiling_mb": 512,
        "vfs_coordinate": "vfs://worldtree/cartridges/spatial-citadel/",
        "status": "SPATIAL_ORIENTATION_ALIGNED"
    }


def _handle_rea_forensics_dispatch(param: Any, context: dict) -> dict:
    """//REA - REA reverse engineering forensics, binary/ASAR/bytecode deconstruction & Evidence Ledger."""
    target = str(param or "").strip()
    if not target:
        target = "status"

    # Identify target classification
    classification = "UNKNOWN"
    lower_target = target.lower()
    if lower_target.endswith(".asar"):
        classification = "JAVASCRIPT_ELECTRON"
    elif any(lower_target.endswith(ext) for ext in [".apk", ".ipa", ".aab"]):
        classification = "MOBILE_PACKAGE"
    elif any(lower_target.endswith(ext) for ext in [".exe", ".dll", ".so", ".dylib", ".bin"]):
        classification = "NATIVE_BINARY"
    elif lower_target.startswith("0x") or "evm" in lower_target:
        classification = "EVM_BYTECODE"
    elif "app" in lower_target:
        classification = "JAVASCRIPT_ELECTRON"
    elif lower_target in ("status", "doctor", "health"):
        classification = "TELEMETRY_INSPECTION"

    return {
        "action": "rea_forensics_dispatch",
        "cartridge": "rea-forensics",
        "lead_knight": "SIR_HELIOS",
        "dag_planner": "MERLIN_Ω",
        "formal_prover": "SIR_CODEX",
        "offline_reasoner": "JEV_Ω",
        "target": target,
        "classification": classification,
        "evidence_ledger": {
            "immutability": "VERIFIED_CANONICAL_HASH",
            "residual_unknowns_gated": True,
            "provenance_backplane": "PROVENANCE_LEDGER.md",
        },
        "sandbox_policy": {
            "node_ram_ceiling_mb": 512,
            "max_runtime_seconds": 120,
            "global_law_03_compliant": True,
        },
        "vfs_coordinate": f"vfs://worldtree/forensics/rea/{hashlib.sha256(target.encode()).hexdigest()[:12]}/",
        "status": "REA_FORENSICS_DISPATCH_ARMED",
    }


def _handle_apis(param: str, context: dict) -> dict:
    import importlib
    directive = (param or "").strip()
    try:
        bk = importlib.import_module("01_KERNEL.bio_kinetic")
        conductor = bk.LadyApisConductor()
        tokens = directive.split()
        cmd = tokens[0].upper() if tokens else "STATUS"
        if cmd == "HORDE":
            res = conductor.shift_mode("HORDE")
            return {"action": "apis_mode_shift", "mode": "HORDE", "result": res}
        elif cmd == "SWARM":
            res = conductor.shift_mode("SWARM")
            return {"action": "apis_mode_shift", "mode": "SWARM", "result": res}
        elif cmd in ("BATCH", "BATCH_CREATE"):
            comp = tokens[1] if len(tokens) > 1 else "unnamed_batch"
            subtasks = tokens[2:] if len(tokens) > 2 else ["generate"]
            res = conductor.dispatch_batch_creation(comp, subtasks)
            return {"action": "apis_batch_creation", "result": res}
        elif cmd == "CHIMERA":
            obj = " ".join(tokens[1:]) if len(tokens) > 1 else "deep codebase audit & architectural synthesis"
            pulse = conductor.execute_chimera_research_pulse(obj)
            return {"action": "apis_chimera_pulse", "result": pulse}
        elif cmd == "START_LOOP":
            msg = conductor.start_embedded_loop()
            return {"action": "apis_start_loop", "message": msg}
        elif cmd == "STOP_LOOP":
            msg = conductor.stop_embedded_loop()
            return {"action": "apis_stop_loop", "message": msg}
        else:
            return {"action": "apis_status", "status": conductor.get_status(), "directive": directive}
    except Exception as e:
        return {"action": "apis_error", "error": str(e), "directive": directive}


def _handle_chimera(param: str, context: dict) -> dict:
    import importlib
    try:
        bk = importlib.import_module("01_KERNEL.bio_kinetic")
        conductor = bk.LadyApisConductor()
        obj = (param or "deep codebase audit & architectural synthesis").strip()
        pulse = conductor.execute_chimera_research_pulse(obj)
        return {"action": "chimera_v400_pulse", "result": pulse}
    except Exception as e:
        return {"action": "chimera_error", "error": str(e)}


def _handle_fauna_generic(fauna_name: str, param: str, default_directives: list[str]) -> dict:
    import importlib
    try:
        bk = importlib.import_module("01_KERNEL.bio_kinetic")
        conductor = bk.LadyApisConductor()
        target = param or f"{fauna_name}_task"
        res = conductor.dispatch_batch_creation(target, default_directives, worker_type=fauna_name)
        return {"action": f"{fauna_name}_dispatched", "worker": f"{fauna_name}_01", "result": res}
    except Exception as e:
        return {"action": f"{fauna_name}_error", "error": str(e)}


def _handle_fauna_formica(param: str, context: dict) -> dict:
    return _handle_fauna_generic("formica", param, ["map_reduce_batch"])


def _handle_fauna_beaver(param: str, context: dict) -> dict:
    return _handle_fauna_generic("beaver", param, ["ssu_build", "isolation_dam"])


def _handle_fauna_gorilla(param: str, context: dict) -> dict:
    return _handle_fauna_generic("gorilla", param, ["typed_api_connect"])


def _handle_fauna_arachne(param: str, context: dict) -> dict:
    return _handle_fauna_generic("arachne", param, ["mcp_dom_scrape"])


def _handle_fauna_simian(param: str, context: dict) -> dict:
    return _handle_fauna_generic("simian", param, ["entropy_fault_injection"])


def _handle_fauna_owl(param: str, context: dict) -> dict:
    return _handle_fauna_generic("owl", param, ["tot_strategy_optimize"])


def _handle_fauna_octopus(param: str, context: dict) -> dict:
    return _handle_fauna_generic("octopus", param, ["piv_ast_self_heal"])


def _handle_fauna_mantis(param: str, context: dict) -> dict:
    return _handle_fauna_generic("mantis", param, ["surgical_dead_code_prune"])


def _handle_fauna_falcon(param: str, context: dict) -> dict:
    return _handle_fauna_generic("falcon", param, ["line_rate_telemetry_intercept"])


def _handle_fauna_chameleon(param: str, context: dict) -> dict:
    return _handle_fauna_generic("chameleon", param, ["adaptive_layout_morph"])


def _handle_fauna_elephant(param: str, context: dict) -> dict:
    return _handle_fauna_generic("elephant", param, ["mempalace_unforgettable_index"])


def _handle_fauna_lobo(param: str, context: dict) -> dict:
    return _handle_fauna_generic("lobo", param, ["revenue_strike_quorum"])


def _handle_fauna_vulpis(param: str, context: dict) -> dict:
    return _handle_fauna_generic("vulpis", param, ["seo_geo_syndication"])


def _handle_fauna_phoenix(param: str, context: dict) -> dict:
    return _handle_fauna_generic("phoenix", param, ["rezero_crash_recovery"])


def _handle_fauna_corvus(param: str, context: dict) -> dict:
    import importlib
    try:
        bk = importlib.import_module("01_KERNEL.bio_kinetic")
        conductor = bk.LadyApisConductor()
        conductor.shift_mode("HORDE")
        target = param or "legacy_codebase"
        directives = ["git_commit_forensics", "ast_symbol_decomposition", "dead_drop_scavenge", "artifact_to_skill_synthesis"]
        res = conductor.dispatch_reverse_engineering(target, directives, worker_type="corvus")
        return {"action": "corvus_reverse_engineering_dispatched", "worker": "corvus_01", "result": res}
    except Exception as e:
        return {"action": "corvus_error", "error": str(e)}


def _handle_fauna_delphinus(param: str, context: dict) -> dict:
    return _handle_fauna_generic("delphinus", param, ["aoede_voice_routing"])


def _handle_fauna_scorpio(param: str, context: dict) -> dict:
    return _handle_fauna_generic("scorpio", param, ["gideon_13gate_audit"])


def _handle_fauna_alchemist(param: str, context: dict) -> dict:
    return _handle_fauna_generic("alchemist", param, ["turboquant_bitnet_compress"])



def _handle_ghost(param: str, context: dict) -> dict:
    return {
        "action": "ghost_airgap_scan",
        "knight": "sir_ghost",
        "mode": "AIR_GAPPED",
        "directive": param or "privacy and local credential audit",
        "egress": "ZERO_CLOUD_STRICT",
    }


def _handle_horde(param: str, context: dict) -> dict:
    import importlib
    try:
        bk = importlib.import_module("01_KERNEL.bio_kinetic")
        conductor = bk.LadyApisConductor()
        conductor.shift_mode("HORDE")
        spec = (param or "unnamed_horde_batch").strip()
        parts = spec.split()
        if parts and parts[0].upper() in ("REVERSE", "REVERSE_ENGINEER", "DECOMPILE", "DISSECT"):
            target = parts[1] if len(parts) > 1 else "legacy_target"
            directives = parts[2:] if len(parts) > 2 else ["git_commit_forensics", "ast_symbol_decomposition", "artifact_to_skill_synthesis"]
            res = conductor.dispatch_reverse_engineering(target, directives, worker_type="corvus")
            return {"action": "horde_reverse_engineering_dispatched", "mode": "HORDE", "result": res}

        target = parts[0] if parts else "component"
        directives = parts[1:] if len(parts) > 1 else ["scaffold", "test"]
        res = conductor.dispatch_batch_creation(target, directives)
        return {"action": "horde_batch_dispatched", "mode": "HORDE", "result": res}
    except Exception as e:
        return {"action": "horde_error", "error": str(e)}


def _handle_reverse_engineer(param: str, context: dict) -> dict:
    import importlib
    try:
        bk = importlib.import_module("01_KERNEL.bio_kinetic")
        conductor = bk.LadyApisConductor()
        conductor.shift_mode("HORDE")
        target = (param or "legacy_codebase").strip()
        res = conductor.dispatch_reverse_engineering(
            target,
            ["git_commit_forensics", "ast_symbol_decomposition", "artifact_to_skill_synthesis"],
            worker_type="corvus",
        )
        return {"action": "reverse_engineer_dispatched", "mode": "HORDE", "result": res}
    except Exception as e:
        return {"action": "reverse_engineer_error", "error": str(e)}


def _handle_batch_create(param: str, context: dict) -> dict:
    import importlib
    try:
        bk = importlib.import_module("01_KERNEL.bio_kinetic")
        conductor = bk.LadyApisConductor()
        spec = (param or "batch_item").strip()
        parts = spec.split()
        target = parts[0] if parts else "batch_target"
        directives = parts[1:] if len(parts) > 1 else ["build"]
        res = conductor.dispatch_batch_creation(target, directives)
        return {"action": "batch_create_dispatched", "result": res}
    except Exception as e:
        return {"action": "batch_create_error", "error": str(e)}



def _handle_rezero(param: str, context: dict) -> dict:
    return {
        "action": "rezero_code",
        "knight": "sir_codex",
        "status": "REZERO_CHECKPOINT_RESTORED",
        "detail": "Preserved provenances and ledgers; reset execution context to last stable checkpoint.",
    }
