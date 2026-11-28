#!/usr/bin/env python3
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Camelot Apex OS — Sovereign Notebook Purge & Quarantine Engine
"""
Safely quarantines and purges the 27 identified noise/duplicate/empty notebooks
from active manifests, updates the WorldTree manifest to 267 nodes,
and maintains an immutable recovery archive in 03_VAULT/99_ARCHIVE/purged_notebooks/.
"""

import json
from datetime import datetime, timezone
from pathlib import Path

CAMELOT_ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "cartridges" / "FORAGE_ASSIMILATION_AND_PURGE_CATALOG.json"
KERNEL_MANIFEST_PATH = CAMELOT_ROOT / "01_KERNEL" / "memory" / "NOTEBOOK_MANIFEST.json"
VAULT_MANIFEST_PATH = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "NOTEBOOK_MANIFEST.json"
ARCHIVE_DIR = CAMELOT_ROOT / "03_VAULT" / "99_ARCHIVE" / "purged_notebooks"

def execute_purge():
    if not CATALOG_PATH.exists():
        print(f"Error: Catalog not found at {CATALOG_PATH}")
        return

    with open(CATALOG_PATH, "r", encoding="utf-8") as f:
        catalog = json.load(f)

    purge_candidates = catalog.get("purge_candidates", [])
    purge_ids = set(p["id"] for p in purge_candidates)
    print(f"Purge Target Count: {len(purge_ids)} nodes.")

    # 1. Quarantine Archive
    ARCHIVE_DIR.mkdir(parents=True, exist_ok=True)
    archive_file = ARCHIVE_DIR / f"quarantined_notebooks_{datetime.now(timezone.utc).strftime('%Y%m%d_%H%M%S')}.json"
    with open(archive_file, "w", encoding="utf-8") as f:
        json.dump({
            "timestamp": datetime.now(timezone.utc).isoformat(),
            "operator_authorization": "King Arthur (Vision) [HITL_CONFIRMED: implement purge]",
            "quarantined_count": len(purge_candidates),
            "quarantined_nodes": purge_candidates
        }, f, indent=2)
    print(f"✅ Quarantined {len(purge_candidates)} nodes to {archive_file.relative_to(CAMELOT_ROOT)}")

    # 2. Update Manifests
    for mpath in [KERNEL_MANIFEST_PATH, VAULT_MANIFEST_PATH]:
        if not mpath.exists():
            continue
        with open(mpath, "r", encoding="utf-8") as mf:
            mdata = json.load(mf)
        
        orig_count = len(mdata.get("notebooks", {}))
        # Filter out purged IDs
        filtered_nbs = {k: v for k, v in mdata.get("notebooks", {}).items() if k not in purge_ids}
        new_count = len(filtered_nbs)
        
        mdata["notebooks"] = filtered_nbs
        mdata["total_notebooks"] = new_count
        mdata["last_purged_at"] = datetime.now(timezone.utc).isoformat()
        
        with open(mpath, "w", encoding="utf-8") as mf:
            json.dump(mdata, mf, indent=2)
        print(f"✅ Pruned {orig_count - new_count} nodes from {mpath.relative_to(CAMELOT_ROOT)} (New Total: {new_count})")

    # 3. Clean any dangling VFS mounts or tissues
    vfs_dir = CAMELOT_ROOT / "vfs" / "notebooks"
    tissue_dir = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook"
    pruned_vfs = 0
    pruned_tissues = 0

    for pid in purge_ids:
        pvfs = vfs_dir / pid
        if pvfs.exists():
            # Move to archive instead of hard delete
            target = ARCHIVE_DIR / "vfs_mounts" / pid
            target.parent.mkdir(parents=True, exist_ok=True)
            pvfs.rename(target)
            pruned_vfs += 1
        
        # Check dangling tissue
        t_matches = list(tissue_dir.glob(f"*{pid[:8]}*.json"))
        for t in t_matches:
            target_t = ARCHIVE_DIR / "tissues" / t.name
            target_t.parent.mkdir(parents=True, exist_ok=True)
            t.rename(target_t)
            pruned_tissues += 1

    print(f"✅ Relocated {pruned_vfs} VFS mounts and {pruned_tissues} tissue files to quarantine.")
    print("✨ Purge and quarantine successfully completed.")

if __name__ == "__main__":
    execute_purge()
