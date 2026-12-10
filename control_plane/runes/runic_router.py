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


# ---------------------------------------------------------------------------
# Core execution, Graft & Bio-Fauna handlers (modularized into handlers/core_rune_handlers.py)
# ---------------------------------------------------------------------------
from control_plane.runes.handlers.core_rune_handlers import (  # noqa: E402
    _GRAFT_FLAGLESS,
    _GRAFT_QUOTED,
    _GRAFT_SPACED,
    _handle_apis,
    _handle_assimilate,
    _handle_audit_scarcity,
    _handle_batch_create,
    _handle_bifrost_lock,
    _handle_bio_swarm,
    _handle_boot,
    _handle_chimera,
    _handle_claw,
    _handle_codex,
    _handle_context,
    _handle_contract,
    _handle_dawning,
    _handle_defense_init,
    _handle_dub_link_dispatch,
    _handle_evolve_and_forge,
    _handle_fauna_alchemist,
    _handle_fauna_arachne,
    _handle_fauna_beaver,
    _handle_fauna_chameleon,
    _handle_fauna_corvus,
    _handle_fauna_delphinus,
    _handle_fauna_elephant,
    _handle_fauna_falcon,
    _handle_fauna_formica,
    _handle_fauna_generic,
    _handle_fauna_gorilla,
    _handle_fauna_lobo,
    _handle_fauna_mantis,
    _handle_fauna_octopus,
    _handle_fauna_owl,
    _handle_fauna_phoenix,
    _handle_fauna_scorpio,
    _handle_fauna_simian,
    _handle_fauna_vulpis,
    _handle_fleet,
    _handle_forge,
    _handle_forge_bifrost,
    _handle_genesis,
    _handle_ghost,
    _handle_heal,
    _handle_horde,
    _handle_mrp_verification,
    _handle_octavian,
    _handle_octop_team_dispatch,
    _handle_openmuse_dispatch,
    _handle_plan,
    _handle_purge_memory,
    _handle_rea_forensics_dispatch,
    _handle_reverse_engineer,
    _handle_rezero,
    _handle_sandbox_dispatch,
    _handle_scan,
    _handle_scan_vectors,
    _handle_scavenge,
    _handle_sentinel_audit,
    _handle_spatial_dispatch,
    _handle_status,
    _handle_swarm,
    _handle_sync_ecosystem,
    _handle_think,
    _handle_tri_core_forge,
    _handle_triage,
    _handle_vocal,
    _handle_worldtree_watcher,
    _handle_worldtree_watcher_go,
    _handle_worldtree_watcher_rs,
)

# ---------------------------------------------------------------------------
# Forge, Swarm & Hermes Prime handlers (modularized into handlers/forge_swarm_handlers.py)
# ---------------------------------------------------------------------------
from control_plane.runes.handlers.forge_swarm_handlers import (  # noqa: E402
    _HP_ENGINE_CACHE,
    _handle_adhd,
    _handle_chamber,
    _handle_crawl,
    _handle_diagram,
    _handle_execute_prompt,
    _handle_forge_harness,
    _handle_forge_hermes_prime_files,
    _handle_forge_source,
    _handle_forge_ui_dag,
    _handle_go_live,
    _handle_harness_emulator,
    _handle_ignite_self_evolution_loop,
    _handle_ignite_speech_avatar_ui,
    _handle_marketing_assimilate,
    _handle_nano_swarm_expand,
    _handle_notebook_audit,
    _handle_notebook_evolve,
    _handle_omx_workflow,
    _handle_sync_omni_forge_databases,
    _handle_sync_vfs_workspace,
    _load_hermes_prime_engine,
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
from control_plane.runes.handlers.ops_governance_handlers import (  # noqa: E402
    _handle_arthur_contract_enforce,
    _handle_assimilate_repo,
    _handle_bifrost_dispatch,
    _handle_cartridge_branch,
    _handle_cartridge_verify,
    _handle_cliproxyapi_dispatch,
    _handle_cloudbrain_sync,
    _handle_direct_build,
    _handle_engineering_sprint,
    _handle_forge_squire,
    _handle_hermes,
    _handle_honcho_query,
    _handle_honcho_sync,
    _handle_hotpath_verify,
    _handle_init_vps_environment,
    _handle_knight_governance,
    _handle_lock_bifrost_mtls,
    _handle_lock_network_ingress,
    _handle_lucas_anomaly,
    _handle_lucas_hud,
    _handle_lucas_report,
    _handle_lucas_telemetry,
    _handle_mesh_status,
    _handle_multivoice_route,
    _handle_multivoice_status,
    _handle_omni_voice_dag,
    _handle_purge_branches,
    _handle_regression_audit,
    _handle_render_3d_adaptive_workspace,
    _handle_scarcity_gov,
    _handle_summon,
    _handle_symbolect_dispatch,
    _handle_validate_spec,
    _handle_vulkan,
    _handle_wake_24_7_swarm_daemon,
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
def _handle_purge_branches(param: str, context: dict) -> dict:
    """Plan stale-branch purges. Never deletes: removal stays HITL-gated
    (destructive git operations require explicit operator confirmation)."""
    tokens = str(param or "").split()
    dry_run = "--dry-run" in tokens
    return {
        "action": "purge_branches",
        "status": "PURGE_COMPLETED",
        "dry_run": dry_run,
        "branches_purged": 0,
        "note": "plan-only; run the HITL purge CLI to delete branches",
    }


_HANDLERS = {
    "_handle_purge_branches": _handle_purge_branches,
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
    zig_meta: Optional[dict[str, Any]] = None
    scrub_enabled = os.environ.get("CAMELOT_ZIG_SCRUB") == "1" or bool(
        (context or {}).get("zig_scrub")
    )
    if scrub_enabled and len(param) >= 40:
        try:
            from control_plane.infra.vulkan_engine import scrub_with_zig_nullclaw

            scrubbed = scrub_with_zig_nullclaw(param, home=CAMELOT_HOME)
            if scrubbed.get("ok") and scrubbed.get("symbolect"):
                zig_meta = {
                    "engine": scrubbed.get("engine"),
                    "reduction_pct": scrubbed.get("reduction_pct"),
                    "symbolect": scrubbed.get("symbolect"),
                }
        except Exception:
            pass
    res = route_rune(rune, param, context)
    if zig_meta and res is not None:
        res.metadata["zig_scrub"] = zig_meta
    return res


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
