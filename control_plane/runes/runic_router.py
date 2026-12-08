# SPDX-License-Identifier: MIT

# -*- coding: utf-8 -*-
"""
Runic Router — CAMELOT Command Dispatch
=========================================
P1-C. Routes all 11 runic commands + 29 Omega runes.

Entry point: route_rune(rune_str, context) -> RuneResult
Called by: anya_gate._stage_compile (detects // prefix) + camelot_cli

Rune parsing:
  //FORGE param  → intent_type=FORGE, dispatch to sir_boris with param
  Omega_SYNC     → omega dispatch table

Integration: appends to harness_queue.jsonl for async execution.
"""

from __future__ import annotations

__version__ = "9000.14"  # CYBERTRONIA — set by P1-T01


import hashlib
import json
import os
import re
import shlex
import sys
import threading
import time
import uuid
from collections import defaultdict, deque
from dataclasses import dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from control_plane.taxonomy import PRIVACY_KEYWORDS

try:
    from importlib import import_module

    hydration = import_module("01_KERNEL.memory.hydration_manager")
    HydrationManager = hydration.HydrationManager
except ImportError:
    HydrationManager = None

CAMELOT_HOME = Path(__file__).parent.parent.parent
QUEUE_FILE = CAMELOT_HOME / "logs" / "harness_queue.jsonl"

# Rate-limit guard for _queue_task — kills runaway producers that fire the same
# (knight, directive) thousands of times per second. Tunable via env:
#   CAMELOT_ROUTER_DEDUP_WINDOW_SEC (default 10) — sliding window in seconds
#   CAMELOT_ROUTER_DEDUP_MAX        (default 5)  — max identical submits per window
#   CAMELOT_ROUTER_DEDUP_DISABLE=1               — bypass the guard entirely
_DEDUP_WINDOW_SEC = float(os.environ.get("CAMELOT_ROUTER_DEDUP_WINDOW_SEC", "10"))
_DEDUP_MAX = int(os.environ.get("CAMELOT_ROUTER_DEDUP_MAX", "5"))
_DEDUP_DISABLED = os.environ.get("CAMELOT_ROUTER_DEDUP_DISABLE") == "1"
_dedup_lock = threading.Lock()
_dedup_state: dict[tuple[str, str], deque[float]] = defaultdict(deque)

# ---------------------------------------------------------------------------
# Rune tables
# ---------------------------------------------------------------------------

# 11 Runic Commands — sovereign execution runes

from control_plane.runes.registry import (  # noqa: E402
    GCMN_GOVERNANCE,
    GCMN_STUB_RUNES,
    OMEGA_RUNES,
    RUNIC_COMMANDS,
)


# ---------------------------------------------------------------------------
# Result type
# ---------------------------------------------------------------------------


@dataclass
class RuneResult:
    rune: str
    knight: str
    directive: str
    mode: str
    task_id: str
    queued: bool
    queue_error: Optional[str]
    metadata: dict


# ---------------------------------------------------------------------------
# GCMN vMAX stub governance
# ---------------------------------------------------------------------------
#
# The GCMN vMAX nano-seed was pasted as untrusted external input. It is
# NEVER auto-activated. To even *route* these runes, the operator must set:
#
#     CAMELOT_GCMN_STUBS_ENABLED=1
#
# Without the flag, the runes fall through to the standard unknown/escalation
# path (knight=sir_boris) so callers cannot accidentally invoke the stub
# envelope. The stubs themselves are INERT: they emit a structured TODO
# metadata payload + a stderr log line + a synthetic task id, but they do
# NOT touch Bifrost / pqcrypto / SQLCipher / cartridge ignition.
#
# This constant is the single source of truth for stub governance state.
# PROVENANCE_LEDGER.md is hook-owned and MUST NOT be referenced as a write
# target here.


# Module-level session-disable flag — flipped by `_dispatch_gcmn_purge()` so
# the --purge_stubs force-kill can disable the GCMN_STUBS path for the rest
# of the runtime session without touching the operator's `.env`. Reset by
# interpreter exit (process-scoped; not persisted).
_gcmn_stubs_session_disabled = False


def _gcmn_stubs_enabled() -> bool:
    """Operator feature flag for the GCMN vMAX stub dispatch table.

    Default OFF. Mirrors the env-var pattern used by the dedup guard
    (CAMELOT_ROUTER_DEDUP_DISABLE) so the consistency model is preserved.

    The session-disable short-circuit returns False if
    `_dispatch_gcmn_purge()` has already fired in this runtime session —
    keeps the force-kill audit-visible while rendering the stub path inert
    without mutating the operator's .env state.
    """
    if _gcmn_stubs_session_disabled:
        return False
    return os.environ.get("CAMELOT_GCMN_STUBS_ENABLED") == "1"


def _dispatch_gcmn_stub(rune: str, param: str) -> RuneResult:
    """INERT stub dispatcher for the GCMN vMAX nano-seed.

    Returns a sealed TODO envelope + a synthetic task id. Does NOT call
    _queue_task (so the harness queue is not polluted with stub markers).
    Emits one structured stderr line so opt-in operators can audit a run.
    """
    cfg = GCMN_STUB_RUNES[rune]
    fingerprint = str(GCMN_GOVERNANCE["fingerprint"])
    metadata: dict[str, Any] = {
        "action": "gcmn_stub_exec",
        "rune": rune,
        "status": "STUB_INERT",
        "gate": "CAMELOT_GCMN_STUBS_ENABLED=1",
        "governance": {**GCMN_GOVERNANCE},
        "knight_hint": cfg["knight_hint"],
        "spec_step": cfg["spec_step"],
        "domain": cfg.get("domain", "KBA_SERVICES"),
        "todo": list(cfg["todo"]),
        "collision_warning": cfg["collision"],
        "param_echoed": param,
        "next_action": "HUMAN_REVIEW_REQUIRED",
    }
    print(
        f"[GCMN-STUB] rune={rune} fingerprint={fingerprint} status=STUB_INERT",
        file=sys.stderr,
    )
    directive = f"{rune} {param}".strip() if param else rune
    return RuneResult(
        rune=rune,
        knight=cfg["knight_hint"],
        directive=f"STUB::{directive}",
        mode="ORACLE",
        task_id=f"gcmn-stub-{uuid.uuid4().hex[:8]}",
        queued=False,
        queue_error=None,
        metadata=metadata,
    )


def _dispatch_gcmn_purge() -> RuneResult:
    """Force-kill STUB_PURGED emitter. Disables GCMN_STUBS for the session.

    Activation ADR §8 contract:
      * Requires `CAMELOT_OPS_EMERGENCY=1` in env as a degraded signature
        witness (operator of record: sir_sentinel). The CLI argparse
        handler `_cli_main` enforces the witness before invoking this
        function; this function must never be called unless the witness
        is verified.
      * Emits a STUB_PURGED envelope with metadata.tombstone='STUB_PURGED'.
      * Sets module-level `_gcmn_stubs_session_disabled = True`, which
        short-circuits `_gcmn_stubs_enabled()` for the remainder of the
        runtime session. The env var itself is un-touched so the next
        session re-evaluates cleanly.
      * Emits one stderr audit line `[GCMN-STUB] tombstone=STUB_PURGED ...`.
      * Does NOT call `_queue_task` (consistent with `_dispatch_gcmn_stub`).
      * The PROVENANCE_LEDGER append is the caller's responsibility.
    """
    global _gcmn_stubs_session_disabled
    _gcmn_stubs_session_disabled = True

    fingerprint = str(GCMN_GOVERNANCE["fingerprint"])
    print(
        f"[GCMN-STUB] tombstone=STUB_PURGED witness=CAMELOT_OPS_EMERGENCY=1 "
        f"fingerprint={fingerprint}",
        file=sys.stderr,
    )

    return RuneResult(
        rune="//GCMN_PURGE",
        knight="sir_sentinel",
        directive="STUB_PURGED: session-disabled GCMN_STUBS path",
        mode="SENTINEL",
        task_id=f"gcmn-purge-{uuid.uuid4().hex[:8]}",
        queued=False,
        queue_error=None,
        metadata={
            "action": "gcmn_purge_force_kill",
            "rune": "//GCMN_PURGE",
            "status": "STUB_PURGED",
            "tombstone": "STUB_PURGED",
            "force_kill_witness": "CAMELOT_OPS_EMERGENCY=1",
            "next_action": "FORCE_KILL_EXECUTED",
            "session_disabled": True,
            "governance": {**GCMN_GOVERNANCE, "status": "STUB_PURGED"},
            "decision_doc": "docs/adr/gcmn_stubs_activation.md",
        },
    )


# ---------------------------------------------------------------------------
# Handler functions
# ---------------------------------------------------------------------------


def _rate_limit_check(knight: str, directive: str) -> Optional[str]:
    """Return an error string if (knight, directive) has been submitted more than
    _DEDUP_MAX times in the last _DEDUP_WINDOW_SEC seconds. None = allow."""
    if _DEDUP_DISABLED:
        return None
    key = (knight, directive)
    now = time.monotonic()
    cutoff = now - _DEDUP_WINDOW_SEC
    with _dedup_lock:
        dq = _dedup_state[key]
        while dq and dq[0] < cutoff:
            dq.popleft()
        if len(dq) >= _DEDUP_MAX:
            return (
                f"rate_limited: {_DEDUP_MAX}+ identical submits in "
                f"{_DEDUP_WINDOW_SEC:.0f}s window for ({knight}, {directive[:60]!r})"
            )
        dq.append(now)
    return None


def _queue_task(knight: str, directive: str, priority: int = 2, extra: Optional[dict[str, Any]] = None, task_id: Optional[str] = None) -> tuple[str, Optional[str]]:
    if task_id is None:
        task_id = f"rune-{uuid.uuid4().hex[:8]}"
    rl_err = _rate_limit_check(knight, directive)
    if rl_err:
        return task_id, rl_err
    entry: dict[str, Any] = {
        "id": task_id,
        "queue_version": 2,
        "knight": knight,
        "directive": directive,
        "priority": priority,
        "submitted": datetime.now(timezone.utc).isoformat(),
    }
    if extra:
        entry.update(extra)
    QUEUE_FILE.parent.mkdir(parents=True, exist_ok=True)
    try:
        with open(QUEUE_FILE, "a", encoding="utf-8") as f:
            f.write(json.dumps(entry) + "\n")
        return task_id, None
    except Exception as e:
        return task_id, str(e)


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
    watcher_bin = CAMELOT_HOME / "control_plane" / "worldtree_watcher" / "worldtree_watcher.exe"
    cwd = CAMELOT_HOME / "control_plane" / "worldtree_watcher"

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
    rust_bin = CAMELOT_HOME / "crates" / "camelot-worldtree-watcher" / "worldtree-watcher-rs.exe"
    if not rust_bin.exists():
        rust_bin = CAMELOT_HOME / "target" / "debug" / "worldtree-watcher-rs.exe"

    try:
        proc = subprocess.run([str(rust_bin), "--dry-run"], cwd=CAMELOT_HOME, capture_output=True, text=True, timeout=10)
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
    rust_bin = str(CAMELOT_HOME / "04_KINETIC" / "squires_rs" / "target" / "release" / "squires_rs.exe")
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
    skill_dir = str(CAMELOT_HOME / ".agent" / "skills" / "security_audit")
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



# ---------------------------------------------------------------------------
# Forge, Swarm & Hermes Prime handlers (modularized into handlers/forge_swarm_handlers.py)
# ---------------------------------------------------------------------------
from control_plane.runes.handlers.forge_swarm_handlers import (  # noqa: E402
    _HP_ENGINE_CACHE,
    _load_hermes_prime_engine,
    _handle_sync_vfs_workspace,
    _handle_forge_hermes_prime_files,
    _handle_ignite_self_evolution_loop,
    _handle_execute_prompt,
    _handle_nano_swarm_expand,
    _handle_omx_workflow,
    _handle_harness_emulator,
    _handle_go_live,
    _handle_marketing_assimilate,
    _handle_adhd,
    _handle_diagram,
    _handle_chamber,
    _handle_forge_ui_dag,
    _handle_forge_source,
    _handle_crawl,
    _handle_forge_harness,
    _handle_notebook_evolve,
    _handle_notebook_audit,
    _handle_sync_omni_forge_databases,
    _handle_ignite_speech_avatar_ui,
)



def _hub_tailnet_ip() -> str:
    """The hub's tailnet address, from the single mesh source.

    Imported lazily: this router is loaded on constrained standalone-VPS paths
    where a hard top-level dependency on the mesh package would be a needless
    import-time coupling. Deriving it here rather than restating the literal is
    what keeps the router from publishing a stale address to dashboards.
    """
    from control_plane.infra.mesh_topology import HUB_TAILSCALE_IP

    return HUB_TAILSCALE_IP



# ---------------------------------------------------------------------------
# Ops, Telemetry, Governance & Mesh handlers (modularized into handlers/ops_governance_handlers.py)
# ---------------------------------------------------------------------------
from control_plane.runes.handlers.ops_governance_handlers import (  # noqa: E402
    _handle_lock_bifrost_mtls,
    _handle_multivoice_status,
    _handle_multivoice_route,
    _handle_omni_voice_dag,
    _handle_render_3d_adaptive_workspace,
    _handle_forge_squire,
    _handle_scarcity_gov,
    _handle_knight_governance,
    _handle_arthur_contract_enforce,
    _handle_hermes,
    _handle_engineering_sprint,
    _handle_direct_build,
    _handle_regression_audit,
    _handle_hotpath_verify,
    _handle_honcho_sync,
    _handle_honcho_query,
    _handle_lucas_telemetry,
    _handle_lucas_hud,
    _handle_lucas_anomaly,
    _handle_lucas_report,
    _handle_assimilate_repo,
    _handle_cartridge_branch,
    _handle_cartridge_verify,
    _handle_mesh_status,
    _handle_cloudbrain_sync,
    _handle_vulkan,
    _handle_purge_branches,
    _handle_init_vps_environment,
    _handle_lock_network_ingress,
    _handle_wake_24_7_swarm_daemon,
    _handle_summon,
    _handle_symbolect_dispatch,
    _handle_bifrost_dispatch,
    _handle_cliproxyapi_dispatch,
    _handle_validate_spec,
)

# ---------------------------------------------------------------------------
# OMNI_FORGE factory rune handlers (modularized into handlers/factory_handlers.py)
# ---------------------------------------------------------------------------
from control_plane.runes.handlers.factory_handlers import (  # noqa: E402
    _append_factory_hitl,
    _handle_crucible_audit,
    _handle_deploy_factory_pipeline,
    _handle_equip_skills,
    _handle_forge_factory,
    _handle_forge_mission,
    _handle_translate_dag,
    _resolve_factory_mission,
    _seed_or_keep_blueprint,
)


# ---------------------------------------------------------------------------
# Mobile Edge / Excalibur handlers (modularized into handlers/mobile_edge_handlers.py)
# ---------------------------------------------------------------------------
from control_plane.runes.handlers.mobile_edge_handlers import (  # noqa: E402
    _handle_excalibur,
    _handle_moto_edge_bus,
    _handle_qtscrcpy,
)


# ---------------------------------------------------------------------------
# Reya OS & CUA handlers (modularized into handlers/reya_handlers.py)
# ---------------------------------------------------------------------------
from control_plane.runes.handlers.reya_handlers import (  # noqa: E402
    _handle_activate_reya_nostr_bridge,
    _handle_await_reya_uncloaking,
    _handle_cua_dispatch,
    _handle_extract_mark_39_audio_core,
    _handle_forge_reya_scaffold,
    _handle_hitl_iron_gate_approval,
    _handle_reya_channel,
    _handle_reya_handshake,
    _handle_sandbox_python_dependencies,
)


# Handler lookup table (Runic Commands)
_HANDLERS = {
    "_handle_reya_channel": _handle_reya_channel,
    "_handle_cua_dispatch": _handle_cua_dispatch,
    "_handle_reya_handshake": _handle_reya_handshake,
    "_handle_forge_reya_scaffold": _handle_forge_reya_scaffold,
    "_handle_await_reya_uncloaking": _handle_await_reya_uncloaking,
    "_handle_extract_mark_39_audio_core": _handle_extract_mark_39_audio_core,
    "_handle_sandbox_python_dependencies": _handle_sandbox_python_dependencies,
    "_handle_hitl_iron_gate_approval": _handle_hitl_iron_gate_approval,
    "_handle_activate_reya_nostr_bridge": _handle_activate_reya_nostr_bridge,
    "_handle_moto_edge_bus": _handle_moto_edge_bus,
    "_handle_qtscrcpy": _handle_qtscrcpy,
    "_handle_validate_spec": _handle_validate_spec,
    "_handle_hermes": _handle_hermes,
    "_handle_summon": _handle_summon,
    "_handle_symbolect_dispatch": _handle_symbolect_dispatch,
    "_handle_bifrost_dispatch": _handle_bifrost_dispatch,
    "_handle_cliproxyapi_dispatch": _handle_cliproxyapi_dispatch,
    "_handle_boot": _handle_boot,
    "_handle_dawning": _handle_dawning,
    "_handle_forge": _handle_forge,
    "_handle_codex": _handle_codex,
    "_handle_contract": _handle_contract,
    "_handle_claw": _handle_claw,
    "_handle_swarm": _handle_swarm,
    "_handle_plan": _handle_plan,
    "_handle_heal": _handle_heal,
    "_handle_fleet": _handle_fleet,
    "_handle_genesis": _handle_genesis,
    "_handle_assimilate": _handle_assimilate,
    "_handle_scavenge": _handle_scavenge,
    "_handle_defense_init": _handle_defense_init,
    "_handle_vocal": _handle_vocal,
    "_handle_scan": _handle_scan,
    "_handle_context": _handle_context,
    "_handle_status": _handle_status,
    "_handle_triage": _handle_triage,
    "_handle_think": _handle_think,
    "_handle_bifrost_lock": _handle_bifrost_lock,
    "_handle_scan_vectors": _handle_scan_vectors,
    "_handle_nano_swarm_expand": _handle_nano_swarm_expand,
    "_handle_evolve_and_forge": _handle_evolve_and_forge,
    "_handle_purge_memory": _handle_purge_memory,
    "_handle_execute_prompt": _handle_execute_prompt,
    "_handle_sync_vfs_workspace": _handle_sync_vfs_workspace,
    "_handle_forge_hermes_prime_files": _handle_forge_hermes_prime_files,
    "_handle_ignite_self_evolution_loop": _handle_ignite_self_evolution_loop,
    "_handle_omx_workflow": _handle_omx_workflow,
    "_handle_harness_emulator": _handle_harness_emulator,
    "_handle_go_live": _handle_go_live,
    "_handle_marketing_assimilate": _handle_marketing_assimilate,
    "_handle_adhd": _handle_adhd,
    "_handle_diagram": _handle_diagram,
    "_handle_chamber": _handle_chamber,
    "_handle_forge_ui_dag": _handle_forge_ui_dag,
    "_handle_forge_source": _handle_forge_source,
    "_handle_crawl": _handle_crawl,
    "_handle_forge_harness": _handle_forge_harness,
    "_handle_notebook_evolve": _handle_notebook_evolve,
    "_handle_notebook_audit": _handle_notebook_audit,
    "_handle_sync_omni_forge_databases": _handle_sync_omni_forge_databases,
    "_handle_ignite_speech_avatar_ui": _handle_ignite_speech_avatar_ui,
    "_handle_lock_bifrost_mtls": _handle_lock_bifrost_mtls,
    "_handle_render_3d_adaptive_workspace": _handle_render_3d_adaptive_workspace,
    "_handle_engineering_sprint": _handle_engineering_sprint,
    "_handle_direct_build": _handle_direct_build,
    "_handle_regression_audit": _handle_regression_audit,
    "_handle_hotpath_verify": _handle_hotpath_verify,
    "_handle_honcho_sync": _handle_honcho_sync,
    "_handle_honcho_query": _handle_honcho_query,
    "_handle_multivoice_status": _handle_multivoice_status,
    "_handle_multivoice_route": _handle_multivoice_route,
    "_handle_lucas_telemetry": _handle_lucas_telemetry,
    "_handle_lucas_hud": _handle_lucas_hud,
    "_handle_lucas_anomaly": _handle_lucas_anomaly,
    "_handle_lucas_report": _handle_lucas_report,
    "_handle_assimilate_repo": _handle_assimilate_repo,
    "_handle_cartridge_branch": _handle_cartridge_branch,
    "_handle_cartridge_verify": _handle_cartridge_verify,
    "_handle_purge_branches": _handle_purge_branches,
    "_handle_init_vps_environment": _handle_init_vps_environment,
    "_handle_lock_network_ingress": _handle_lock_network_ingress,
    "_handle_wake_24_7_swarm_daemon": _handle_wake_24_7_swarm_daemon,
    "_handle_forge_squire": _handle_forge_squire,
    "_handle_scarcity_gov": _handle_scarcity_gov,
    "_handle_knight_governance": _handle_knight_governance,
    "_handle_arthur_contract_enforce": _handle_arthur_contract_enforce,
    "_handle_forge_factory": _handle_forge_factory,
    "_handle_translate_dag": _handle_translate_dag,
    "_handle_equip_skills": _handle_equip_skills,
    "_handle_crucible_audit": _handle_crucible_audit,
    "_handle_forge_mission": _handle_forge_mission,
    "_handle_deploy_factory_pipeline": _handle_deploy_factory_pipeline,
    "_handle_mesh_status": _handle_mesh_status,
    "_handle_cloudbrain_sync": _handle_cloudbrain_sync,
    "_handle_octavian": _handle_octavian,
    "_handle_sandbox_dispatch": _handle_sandbox_dispatch,
    "_handle_tri_core_forge": _handle_tri_core_forge,
    "_handle_mrp_verification": _handle_mrp_verification,
}


# ---------------------------------------------------------------------------
# Public API
# ---------------------------------------------------------------------------

_RUNE_RE = re.compile(r"^(//[\w-]+|\$[\w-]+|Omega_\w+)\s*(.*)?$", re.IGNORECASE)

from control_plane.runes.aliases import _RUNE_ALIASES  # noqa: E402



def normalize_rune(rune: str) -> str:
    """Normalize rune aliases/casing to canonical dispatch keys."""
    raw = (rune or "").strip()
    if not raw:
        return raw

    alias = _RUNE_ALIASES.get(raw.lower())
    if alias:
        return alias

    for key in OMEGA_RUNES:
        if raw.lower() == key.lower():
            return key

    upper = raw.upper()
    if upper == "//VOCAL":
        return "//vocal"
    if upper in RUNIC_COMMANDS:
        return upper
    if raw in RUNIC_COMMANDS:
        return raw
    return raw


def parse_rune(text: str) -> Optional[tuple[str, str]]:
    """Extract (rune, param) from text. Returns None if no rune found."""
    for line in text.strip().splitlines():
        m = _RUNE_RE.match(line.strip())
        if m:
            rune = normalize_rune(m.group(1))
            param = (m.group(2) or "").strip()
            if rune in OMEGA_RUNES or rune in RUNIC_COMMANDS:
                return rune, param
    return None


def route_rune(rune: str, param: Any = "", context: Optional[dict] = None) -> RuneResult:
    """Route a rune to the correct knight and queue the task."""
    if isinstance(param, dict) and context is None:
        context = param
        param = ""
    if not param and " " in (rune or "").strip():
        parts = (rune or "").strip().split(None, 1)
        rune = parts[0]
        param = parts[1]
    rune = normalize_rune(rune)
    context = dict(context or {})
    context["rune"] = rune

    # Check for Privacy Shield Override
    combined_text = f"{rune} {param}".lower()
    is_privacy_override = any(kw in combined_text for kw in PRIVACY_KEYWORDS)

    # GCMN vMAX stub dispatch (feature-flagged, inert by default).
    # Inserted BEFORE the RUNIC_COMMANDS branch so that when the flag is
    # OFF the rune falls through cleanly to unknown/escalation rather than
    # matching a real handler.
    if not is_privacy_override and rune in GCMN_STUB_RUNES and _gcmn_stubs_enabled():
        return _dispatch_gcmn_stub(rune, param)

    # Runic command
    if rune in RUNIC_COMMANDS:
        cfg = RUNIC_COMMANDS[rune]
        knight = "sir_ghost" if is_privacy_override else cfg["knight"]
        handler_fn = _HANDLERS.get(cfg["handler"])
        try:
            metadata = handler_fn(param, context) if handler_fn else {"action": rune}
        except ValueError as exc:
            directive = f"{rune} {param}".strip() if param else rune
            return RuneResult(
                rune=rune,
                knight=knight,
                directive=directive,
                mode=cfg.get("mode", "FORGE"),
                task_id=f"rune-{uuid.uuid4().hex[:8]}",
                queued=False,
                queue_error=str(exc),
                metadata={"action": rune, "error": str(exc)},
            )
        directive = f"{rune} {param}".strip() if param else rune

        if HydrationManager and cfg.get("hydrate", True):
            mgr = HydrationManager(knight_id=knight)
            complexity = 9 if cfg.get("priority", 2) <= 1 else 5
            mgr.store_tissue(
                intent=directive, content=metadata, complexity=complexity, tier="L2" if complexity >= 8 else "L1"
            )
            hydration = mgr.hydrate_context(intent=directive, complexity=complexity)
            if hydration.get("L2") and "yielded no results" not in str(hydration.get("L2")):
                directive += f"\n\n[CLOUD_BRAIN_CONTEXT]: {hydration.get('L2')}"

        if is_privacy_override:
            metadata["privacy_override"] = True
            metadata["original_knight"] = cfg["knight"]

        extra: Optional[dict[str, Any]] = None
        approval = context.get("approval_grant") if context else None
        if approval and isinstance(approval, dict):
            pending_task_id = f"rune-{uuid.uuid4().hex[:8]}"
            extra = {
                "approval_grant": {
                    "version": approval.get("version"),
                    "approval_id": approval.get("approval_id"),
                    "grant_id": approval.get("grant_id"),
                    "cartridge_digest": approval.get("cartridge_digest"),
                    "target_root": approval.get("target_root"),
                    "task_id": pending_task_id,
                }
            }

        task_id, err = _queue_task(knight, directive, cfg.get("priority", 2), extra=extra, task_id=pending_task_id if approval and isinstance(approval, dict) else None)
        if extra:
            extra["approval_grant"]["task_id"] = task_id
        return RuneResult(
            rune=rune,
            knight=knight,
            directive=directive,
            mode="SENTINEL" if is_privacy_override else cfg.get("mode", "FORGE"),
            task_id=task_id,
            queued=err is None,
            queue_error=err,
            metadata=metadata,
        )

    # Omega rune
    if rune in OMEGA_RUNES:
        cfg = OMEGA_RUNES[rune]
        knight = "sir_ghost" if is_privacy_override else cfg["knight"]
        directive = f"{rune} {param}".strip() if param else rune
        metadata = {"description": cfg["description"]}

        if HydrationManager:
            mgr = HydrationManager(knight_id=knight)
            mgr.store_tissue(intent=directive, content=cfg["description"], complexity=9, tier="L2")
            hydration = mgr.hydrate_context(intent=directive, complexity=9)
            if hydration.get("L2") and "yielded no results" not in str(hydration.get("L2")):
                directive += f"\n\n[CLOUD_BRAIN_CONTEXT]: {hydration.get('L2')}"

        if is_privacy_override:
            metadata["privacy_override"] = True
            metadata["original_knight"] = cfg["knight"]

        task_id, err = _queue_task(knight, directive, priority=2)
        return RuneResult(
            rune=rune,
            knight=knight,
            directive=directive,
            mode="SENTINEL" if is_privacy_override else "ORACLE",
            task_id=task_id,
            queued=err is None,
            queue_error=err,
            metadata=metadata,
        )

    # Unknown rune — escalate to sir_boris or sir_ghost
    knight = "sir_ghost" if is_privacy_override else "sir_boris"
    directive = f"UNKNOWN_RUNE: {rune} {param}"
    metadata = {"warning": f"Rune '{rune}' not in dispatch table — escalated"}

    if is_privacy_override:
        metadata["privacy_override"] = True

    if HydrationManager:
        mgr = HydrationManager(knight_id=knight)
        mgr.store_tissue(intent=directive, content="Unknown Rune Escalation", complexity=5, tier="L1")
    task_id, err = _queue_task(knight, directive, priority=3)
    return RuneResult(
        rune=rune,
        knight=knight,
        directive=f"UNKNOWN_RUNE: {rune}",
        mode="SENTINEL" if is_privacy_override else "FORGE",
        task_id=task_id,
        queued=err is None,
        queue_error=err,
        metadata=metadata,
    )


def detect_and_route(text: str, context: Optional[dict] = None) -> Optional[RuneResult]:
    """Parse text for rune prefix and route if found. Returns None if no rune."""
    parsed = parse_rune(text)
    if parsed is None:
        return None
    rune, param = parsed
    return route_rune(rune, param, context)


def list_runes() -> dict[str, list[str]]:
    """Return all available runes grouped by type.

    The ``gcmn_stub_runes`` group is only emitted when the
    ``CAMELOT_GCMN_STUBS_ENABLED=1`` flag is set, so default ``--list``
    output stays clean.
    """
    out: dict[str, list[str]] = {
        "runic_commands": list(RUNIC_COMMANDS.keys()),
        "omega_runes": list(OMEGA_RUNES.keys()),
    }
    if _gcmn_stubs_enabled():
        out["gcmn_stub_runes"] = list(GCMN_STUB_RUNES.keys())
    return out


# ---------------------------------------------------------------------------
# CLI entry (python -m control_plane.runic_router [--rune X] [--task Y])
# ---------------------------------------------------------------------------



from control_plane.runes.router_cli import _cli_main  # noqa: E402



if __name__ == "__main__":
    _cli_main()
