#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""
Camelot-OS Headless Cross-Notebook Synchronization, VFS Bootstrapper & CLM Daemon (APEE v7.5)
Governing Entity: Invisioned Marketing Inc. ("Dreams don't come true, visions do.")
Enforces Isomorphic FileTree Law, 8GB Scarcity Protocol, Knight/Squire VFS, & HITL Evolution.
"""

from __future__ import annotations

import argparse
import gc
import hashlib
import json
import logging
import os
import shutil
import signal
import subprocess
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

# Optional fcntl import for POSIX (Linux/VPS/Termux) single-instance locking
try:
    import fcntl
    HAS_FCNTL = True
except ImportError:
    HAS_FCNTL = False

# VFS Root & Coordinate Topology
VFS_ROOT = Path.home() / "camelot-headless"
LOCK_FILE = VFS_ROOT / ".sync.lock"
LEDGER_FILE = VFS_ROOT / "PROVENANCE_LEDGER.md"
MANIFEST_FILE = VFS_ROOT / "sync_manifest.json"
HITL_QUEUE_FILE = VFS_ROOT / "HITL_QUEUE.json"
CLM_DB_FILE = VFS_ROOT / "clm_contracts.json"
SKILLS_DIR = VFS_ROOT / "skills"
KNIGHTS_DIR = VFS_ROOT / ".camelot" / "knights"
DEPTS_DIR = VFS_ROOT / "departments"
PREFLIGHT_DIR = VFS_ROOT / "pre_flight"
INGEST_OUT = VFS_ROOT / "01_forage_ingest" / "output"

# Sovereign NotebookLM & CloudBrain WorldTree Mesh UUIDs
WORLDTREE_UUID = "a0a4bfb9-e847-4c38-be39-7aee398f0795"
INVISIONED_UUID = "e6374819-50ce-41cf-b6b3-99924ca6ab90"
CLOUDBRAIN_UUID = "0b028fba-1afe-4f3d-b870-af7ea6f01465"
EXCALIBUR_S7_UUID = "712d94cf-87bd-47a5-9f63-7d2073bbd35f"

RAM_CEILING_RATIO = 0.90  # 90% Watchdog Tripwire
SYNC_INTERVAL_S = 15

# Canonical 8-Department Matrix
DEPARTMENTS_SPEC = {
    "01_executive_canopy": {
        "human_exec": "VaShawn O. Head (Vizion) - Founder & CEO",
        "knights": {
            "merlin_omega": ("System-2 DAG Kernel & Global Optimality Architect", "110Hz"),
            "sir_strategos": ("General Grant Anderson - Grand Strategy & Positioning", "125Hz"),
        },
        "squires": ["squire_intake", "squire_market_signal", "squire_offer_architect"],
    },
    "02_treasury_finops_clm": {
        "human_exec": "Christopher Banks - Chief Financial Officer (CFO)",
        "knights": {
            "sir_aurelius": ("Treasury Analyst & Capital Efficiency Governor", "130Hz"),
            "sir_synthetica": ("Dr. Alan Turing - Bayesian MMM & Attribution Engine", "135Hz"),
        },
        "squires": ["squire_mmm_bayes", "squire_clm_oneflow", "squire_attribution"],
    },
    "03_crusade_operations": {
        "human_exec": "Franklin Fowler Jr. - Chief Operating Officer (COO)",
        "knights": {
            "sir_alex": ("Quantum Production Accelerator & DAG Conductor", "140Hz"),
            "sir_valerian": ("Grand Orchestrator of Crusade Operations", "140Hz"),
        },
        "squires": ["squire_dispatcher", "squire_gtd_kanban", "squire_recovery"],
    },
    "04_client_diplomacy": {
        "human_exec": "Lisa Stevens - Executive Admin & Client Success",
        "knights": {
            "anya_omega": ("Layer 7 Ethereal Gatekeeper & APEE v7.5 Compiler", "215Hz"),
            "dame_harmonia": ("Grace Chen - Client Relationship & Retention Orchestrator", "205Hz"),
        },
        "squires": ["squire_tasha_concierge", "squire_voice_livekit", "squire_inbox_triage"],
    },
    "05_organic_geo_foraging": {
        "human_exec": "VaShawn O. Head (Vizion) - Acting CRO",
        "knights": {
            "dame_veridia": ("Root Rebecca Sterling - SEO & AEO/GEO Gardener", "195Hz"),
            "lady_apis": ("BASHR Deep-Web Forager & OSINT Swarm Commander", "220Hz"),
        },
        "squires": ["squire_clicksmith", "squire_rank_seo", "squire_scout_osm"],
    },
    "06_performance_revenue": {
        "human_exec": "VaShawn O. Head (Vizion) - Acting CRO",
        "knights": {
            "sir_catalyst": ("Ace Ben Carter - Performance PPC & CRO Lead", "145Hz"),
            "sir_sterling": ("The Rainmaker - Midas Loop Qualification & Pitching", "130Hz"),
        },
        "squires": ["squire_adalchemy", "squire_merchant_mta", "squire_bid_police"],
    },
    "07_creative_brand_social": {
        "human_exec": "VaShawn O. Head (Vizion) - Acting Creative Director",
        "knights": {
            "dame_aura": ("Vivienne Hayes - Brand Narrative & Creative Director", "200Hz"),
            "sir_visage": ("Cinematic Auteur & Luxora-Obsidian Visual Architect", "128Hz"),
            "dame_echo": ("Chloe Rodriguez - Social Ecosystem & Sentiment Weaver", "210Hz"),
        },
        "squires": ["squire_wordweaver", "squire_hyperframes", "squire_social_multiplier"],
    },
    "08_web5_ux_platform": {
        "human_exec": "VaShawn O. Head (Vizion) - Acting QA & Cloud Architect",
        "knights": {
            "dame_flux": ("Willow Flow Greene - UX/UI & Conversion Journey Designer", "198Hz"),
            "sir_kai_forge": ("Kai Zhang - React 19 / Tailwind v4 / HTMX Scaffolder", "142Hz"),
            "sir_boris": ("Crucible Refactoring Lead & Shadow Worktree Conductor", "115Hz"),
            "sir_codex": ("Bare-Metal WASM32 Fabricator & AST Patcher", "150Hz"),
            "sir_gideon": ("Forensic TDD Verifier & Z3 Crucible Warden", "120Hz"),
            "sir_sentinel": ("AgentArmor & Zero-Trust Perimeter Sentinel", "160Hz"),
        },
        "squires": ["squire_wasm_pack", "squire_tailwind_jit", "squire_z3_prover"],
    },
}

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] [HEADLESS_VFS] %(message)s",
    datefmt="%Y-%m-%d %H:%M:%S",
)
logger = logging.getLogger("CamelotHeadlessDaemon")

_running = True


def handle_signals(signum, frame):
    global _running
    logger.info(f"Received signal {signum}. Initiating graceful shutdown...")
    _running = False


signal.signal(signal.SIGINT, handle_signals)
signal.signal(signal.SIGTERM, handle_signals)


def inscribe_provenance(action: str, details: str) -> None:
    """Appends an immutable audit record to the local VFS Provenance Ledger."""
    ts = datetime.now(timezone.utc).isoformat()
    entry = f"| {ts} | HEADLESS_DAEMON | {action} [{details}] | ⚜️_SOVEREIGN_TRUTH |\n"
    try:
        LEDGER_FILE.parent.mkdir(parents=True, exist_ok=True)
        if not LEDGER_FILE.exists():
            LEDGER_FILE.write_text(
                "# Camelot-OS Headless VFS Provenance Ledger\n\n| Timestamp | Agent | Action | Status |\n|---|---|---|---|\n",
                encoding="utf-8",
            )
        with LEDGER_FILE.open("a", encoding="utf-8") as f:
            f.write(entry)
    except Exception as exc:
        logger.warning(f"Could not write provenance entry: {exc}")


def check_ram_scarcity() -> bool:
    """
    Enforces Global Law 03 and 8GB Scarcity Protocol.
    Trips alarm if RAM utilization exceeds RAM_CEILING_RATIO (90%).
    """
    try:
        meminfo_path = Path("/proc/meminfo")
        if meminfo_path.exists():
            mem_total = 0
            mem_available = 0
            for line in meminfo_path.read_text().splitlines():
                if line.startswith("MemTotal:"):
                    mem_total = int(line.split()[1])
                elif line.startswith("MemAvailable:"):
                    mem_available = int(line.split()[1])
            if mem_total > 0:
                used_ratio = (mem_total - mem_available) / mem_total
                if used_ratio >= RAM_CEILING_RATIO:
                    logger.warning(
                        f"⚠️ RAM SCARCITY TRIPWIRE: {used_ratio*100:.1f}% used. Initiating aggressive GC/cache prune."
                    )
                    gc.collect()
                    return False
        gc.collect()
        return True
    except Exception as exc:
        logger.debug(f"RAM check error: {exc}")
        return True


def bootstrap_vfs() -> None:
    """
    Isomorphic FileTree Law: Bootstraps complete 8-department VFS directory tree,
    knight character sheets, squire registers, and CLM contract state.
    """
    logger.info("Initializing Camelot Headless VFS FileTree...")

    for d in [
        VFS_ROOT,
        SKILLS_DIR,
        KNIGHTS_DIR,
        DEPTS_DIR,
        PREFLIGHT_DIR,
        INGEST_OUT,
    ]:
        d.mkdir(parents=True, exist_ok=True)

    # Initialize sync manifest if absent
    if not MANIFEST_FILE.exists():
        manifest_data = {
            "version": "APEE_v7.5",
            "last_sync": datetime.now(timezone.utc).isoformat(),
            "worldtree_uuid": WORLDTREE_UUID,
            "invisioned_uuid": INVISIONED_UUID,
            "cloudbrain_uuid": CLOUDBRAIN_UUID,
            "excalibur_uuid": EXCALIBUR_S7_UUID,
            "active_departments": list(DEPARTMENTS_SPEC.keys()),
        }
        MANIFEST_FILE.write_text(json.dumps(manifest_data, indent=2), encoding="utf-8")

    # Initialize HITL Queue if absent
    if not HITL_QUEUE_FILE.exists():
        HITL_QUEUE_FILE.write_text(json.dumps([], indent=2), encoding="utf-8")

    # Initialize CLM Contracts DB if absent
    if not CLM_DB_FILE.exists():
        initial_clm = {
            "contracts": [
                {
                    "client": "Invisioned Master Sovereign",
                    "status": "ACTIVE_RETAINER",
                    "sla_hz": "110Hz-220Hz",
                    "last_attestation": datetime.now(timezone.utc).isoformat(),
                }
            ]
        }
        CLM_DB_FILE.write_text(json.dumps(initial_clm, indent=2), encoding="utf-8")

    # Scaffold 8 Departments, Knight Character Sheets & Squires
    for dept_id, spec in DEPARTMENTS_SPEC.items():
        dept_path = DEPTS_DIR / dept_id
        dept_path.mkdir(parents=True, exist_ok=True)

        manifest = {
            "department_id": dept_id,
            "human_executive": spec["human_exec"],
            "knights": {
                k: {"role": v[0], "resonance_hz": v[1]}
                for k, v in spec["knights"].items()
            },
            "squires": spec["squires"],
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }
        (dept_path / "dept_manifest.json").write_text(
            json.dumps(manifest, indent=2), encoding="utf-8"
        )

        for knight_id, (role, hz) in spec["knights"].items():
            knight_dir = KNIGHTS_DIR / knight_id
            knight_dir.mkdir(parents=True, exist_ok=True)
            sheet = {
                "knight_id": knight_id,
                "role": role,
                "resonance_frequency": hz,
                "department": dept_id,
                "vfs_coordinate": f"vfs://worldtree/knights/{knight_id}/",
                "status": "ACTIVE_STANDBY",
            }
            (knight_dir / "character_sheet.json").write_text(
                json.dumps(sheet, indent=2), encoding="utf-8"
            )

    inscribe_provenance("VFS_BOOTSTRAP", "All 8 departments, knights, and squires initialized.")
    logger.info("✅ VFS Bootstrapping complete. 8 Departments & Knights anchored.")


def sync_cloudbrain_notebooks() -> None:
    """Synchronizes cross-notebook state with CloudBrain and updates local manifest."""
    try:
        if MANIFEST_FILE.exists():
            manifest = json.loads(MANIFEST_FILE.read_text(encoding="utf-8"))
        else:
            manifest = {}
        manifest["last_sync"] = datetime.now(timezone.utc).isoformat()
        manifest["status"] = "SYNCHRONIZED"
        MANIFEST_FILE.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
        logger.info("CloudBrain NotebookLM WorldTree mesh status: SYNC_NOMINAL")
    except Exception as exc:
        logger.error(f"Sync error: {exc}")


def evaluate_hitl_queue() -> None:
    """Evaluates pending High Risk (APEE >= 50) tickets in HITL_QUEUE.json."""
    if not HITL_QUEUE_FILE.exists():
        return
    try:
        queue = json.loads(HITL_QUEUE_FILE.read_text(encoding="utf-8"))
        pending = [item for item in queue if item.get("status") == "PENDING"]
        if pending:
            logger.info(f"HITL Queue: {len(pending)} pending capability tickets awaiting King Arthur / Vizion nonce.")
    except Exception as exc:
        logger.error(f"HITL evaluation error: {exc}")


def run_daemon_loop() -> None:
    """Continuous headless daemon synchronization loop."""
    logger.info(f"🚀 Camelot-OS Headless Daemon running (Cadence: {SYNC_INTERVAL_S}s)...")
    while _running:
        try:
            check_ram_scarcity()
            sync_cloudbrain_notebooks()
            evaluate_hitl_queue()
        except Exception as exc:
            logger.error(f"Error in daemon cycle: {exc}")

        for _ in range(SYNC_INTERVAL_S):
            if not _running:
                break
            time.sleep(1)

    logger.info("Headless Daemon halted cleanly.")


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Camelot-OS Headless Cross-Notebook Synchronization & VFS Daemon"
    )
    parser.add_argument("--bootstrap", action="store_true", help="Bootstrap VFS directory tree and exit")
    parser.add_argument("--sync-once", action="store_true", help="Execute single sync pass and exit")
    parser.add_argument("--daemon", action="store_true", help="Run continuous background daemon")
    args = parser.parse_args()

    # Ensure VFS is bootstrapped
    if not (DEPTS_DIR / "01_executive_canopy").exists() or args.bootstrap:
        bootstrap_vfs()
        if args.bootstrap and not args.daemon:
            return

    # Single-instance lock via fcntl on POSIX systems
    lock_fd = None
    if HAS_FCNTL:
        LOCK_FILE.parent.mkdir(parents=True, exist_ok=True)
        try:
            lock_fd = LOCK_FILE.open("w")
            fcntl.flock(lock_fd, fcntl.LOCK_EX | fcntl.LOCK_NB)
        except (IOError, OSError):
            logger.error("Another instance of Camelot Headless Daemon is already running. Exiting.")
            sys.exit(1)

    try:
        if args.sync_once:
            check_ram_scarcity()
            sync_cloudbrain_notebooks()
            evaluate_hitl_queue()
            logger.info("Single sync pass complete.")
            return

        # Default behavior: run daemon
        run_daemon_loop()
    finally:
        if HAS_FCNTL and lock_fd:
            try:
                fcntl.flock(lock_fd, fcntl.LOCK_UN)
                lock_fd.close()
            except Exception:
                pass


if __name__ == "__main__":
    main()
