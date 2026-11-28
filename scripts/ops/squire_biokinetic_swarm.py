#!/usr/bin/env python3
"""
CAMELOT-OS — Squire Colony Bio-Kinetic Swarm Dispatcher
Target: Desktop Namespace Consolidation & Ghost Sweep
Mode: Bio-Kinetic (Active Physical Filesystem Execution)
Starting Phase: STEP 2
"""

import os
import shutil
import json
from pathlib import Path
from datetime import datetime

DESKTOP_PATH = Path(os.environ["USERPROFILE"]) / "OneDrive" / "Desktop"
DOWNLOADS_PATH = Path(os.environ["USERPROFILE"]) / "Downloads"

NOTES_DIR = DESKTOP_PATH / "Notes_Archive"
TOOLS_DIR = DESKTOP_PATH / "DevOps_Tools"

def execute_swarm():
    print(f"[*] Initializing Squire Colony Bio-Kinetic Swarm...")
    print(f"[*] Target Namespace: {DESKTOP_PATH}")
    
    audit_log = {
        "timestamp": datetime.now().isoformat(),
        "step_2_ghost_purged": [],
        "step_2_binaries_moved": [],
        "step_3_notes_archived": [],
        "step_4_scripts_consolidated": [],
        "retained_intact": []
    }

    if not DESKTOP_PATH.exists():
        print(f"[!] Error: Desktop path {DESKTOP_PATH} does not exist.")
        return audit_log

    # Ensure target consolidation directories exist
    NOTES_DIR.mkdir(parents=True, exist_ok=True)
    TOOLS_DIR.mkdir(parents=True, exist_ok=True)

    # ----------------------------------------------------
    # STEP 2: GHOST & CLUTTER PURGE
    # ----------------------------------------------------
    print("\n[>>] SQUIRE SWEEP: Executing Step 2 (Ghost & Binary Purge)...")
    
    # 1. Purge 0-byte orphan files
    for item in list(DESKTOP_PATH.iterdir()):
        if item.is_file() and item.name.startswith("New Text Document") and item.suffix.lower() == ".txt":
            if item.stat().st_size == 0:
                print(f"  [-] Deleting 0-byte ghost file: {item.name}")
                item.unlink()
                audit_log["step_2_ghost_purged"].append(item.name)

    # 2. Relocate DuckDuckGo.exe to Downloads
    ddg_exe = DESKTOP_PATH / "DuckDuckGo.exe"
    if ddg_exe.exists():
        dest = DOWNLOADS_PATH / "DuckDuckGo.exe"
        print(f"  [>] Relocating binary {ddg_exe.name} -> {dest}")
        shutil.move(str(ddg_exe), str(dest))
        audit_log["step_2_binaries_moved"].append({"file": ddg_exe.name, "dest": str(dest)})

    # ----------------------------------------------------
    # STEP 3: COGNITIVE VAULT ARCHIVAL (TRANSCRIPTS & NOTES)
    # ----------------------------------------------------
    print("\n[>>] SQUIRE MASON: Executing Step 3 (Cognitive Vault Archival)...")
    
    # Specific exceptions to keep on desktop or handle with care
    PROTECTED_FILES = {
        "desktop.ini",
        ".megaignore",
        "Ov23linYkBBcInHZ6GHJ.txt"  # Retained in place for Step 1 rotation/quarantine
    }

    for item in list(DESKTOP_PATH.iterdir()):
        if not item.is_file():
            continue
        if item.name in PROTECTED_FILES:
            audit_log["retained_intact"].append(item.name)
            continue
            
        # Check text/markdown/prompt dumps
        if item.suffix.lower() in [".txt", ".md", ".url"]:
            target_path = NOTES_DIR / item.name
            print(f"  [>] Archiving transcript/doc: {item.name} -> Notes_Archive/")
            shutil.move(str(item), str(target_path))
            audit_log["step_3_notes_archived"].append(item.name)

    # ----------------------------------------------------
    # STEP 4: SCRIPTS & TOOLING CONSOLIDATION
    # ----------------------------------------------------
    print("\n[>>] SQUIRE FORGE: Executing Step 4 (Scripts Consolidation)...")
    
    SCRIPT_EXTENSIONS = {".bat", ".cmd", ".py", ".ps1", ".sh"}
    
    for item in list(DESKTOP_PATH.iterdir()):
        if not item.is_file():
            continue
        if item.name in PROTECTED_FILES:
            continue
            
        if item.suffix.lower() in SCRIPT_EXTENSIONS:
            target_path = TOOLS_DIR / item.name
            print(f"  [>] Consolidating script: {item.name} -> DevOps_Tools/")
            shutil.move(str(item), str(target_path))
            audit_log["step_4_scripts_consolidated"].append(item.name)

    print("\n[✓] Swarm Bio-Kinetic Operation Complete.")
    print(f"    - Ghost Files Purged: {len(audit_log['step_2_ghost_purged'])}")
    print(f"    - Binaries Relocated: {len(audit_log['step_2_binaries_moved'])}")
    print(f"    - Transcripts Archived: {len(audit_log['step_3_notes_archived'])}")
    print(f"    - Scripts Consolidated: {len(audit_log['step_4_scripts_consolidated'])}")

    # Write Swarm Ledger to Camelot Vault
    ledger_path = Path("C:/Users/vizio/CAMELOT_OS/03_VAULT/runtime_state/squire_desktop_swarm_log.json")
    ledger_path.parent.mkdir(parents=True, exist_ok=True)
    with open(ledger_path, "w", encoding="utf-8") as f:
        json.dump(audit_log, f, indent=2)
    print(f"    - Swarm Ledger Recorded: {ledger_path}")
    
    return audit_log

if __name__ == "__main__":
    execute_swarm()
