#!/usr/bin/env python3
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Camelot Apex OS — Isomorphic Living Cartridge VFS Mirror Synchronizer
r"""
Mirrors all 17 newly minted Living Camelot-OS Notebooks into the position-addressed
VFS tree (vfs/notebooks/<uuid>/) ensuring 1:1 Isomorphic FileTree alignment between
Google NotebookLM and Camelot-OS VFS runtime state.
"""

import json
import logging
import shutil
import sys
from datetime import datetime, timezone
from pathlib import Path

CAMELOT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(CAMELOT_ROOT))

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
LOG = logging.getLogger("LivingCartridgeVFSMirror")

CARTRIDGES_DIR = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "cartridges"
MANIFEST_PATH = CARTRIDGES_DIR / "17_cartridge_manifest.json"
VFS_NOTEBOOKS_DIR = CAMELOT_ROOT / "vfs" / "notebooks"
LIVE_NOTEBOOKS_PATH = CAMELOT_ROOT / "vfs" / "live_notebooks.json"

def mirror_cartridges_to_vfs():
    if not MANIFEST_PATH.exists():
        LOG.error(f"Manifest not found at {MANIFEST_PATH}")
        return False

    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    cartridges = manifest.get("cartridges", [])
    LOG.info(f"Loaded {len(cartridges)} cartridges from manifest.")

    VFS_NOTEBOOKS_DIR.mkdir(parents=True, exist_ok=True)

    # Load existing live_notebooks.json
    live_nbs = []
    if LIVE_NOTEBOOKS_PATH.exists():
        try:
            with open(LIVE_NOTEBOOKS_PATH, "r", encoding="utf-8") as lf:
                live_nbs = json.load(lf)
        except Exception:
            live_nbs = []

    live_ids = {nb.get("id") for nb in live_nbs}

    for c in cartridges:
        cid = c.get("id")
        uuid = c.get("anchor_uuid")
        title = c.get("title")
        code = c.get("code")

        if not uuid:
            continue

        target_dir = VFS_NOTEBOOKS_DIR / uuid
        target_dir.mkdir(parents=True, exist_ok=True)

        # Source dir
        slug = f"{cid.lower()}_{code.lower()}"
        src_dir = CARTRIDGES_DIR / slug
        if not src_dir.exists():
            # Search case-insensitively
            for d in CARTRIDGES_DIR.iterdir():
                if d.is_dir() and d.name.lower().startswith(cid.lower()):
                    src_dir = d
                    break

        if src_dir.exists():
            for f in src_dir.glob("*.md"):
                shutil.copy2(f, target_dir / f.name)

            # Copy studio artifacts if present
            studio_src = src_dir / "studio"
            if studio_src.exists():
                studio_target = target_dir / "studio"
                studio_target.mkdir(parents=True, exist_ok=True)
                for sf in studio_src.glob("*.md"):
                    shutil.copy2(sf, studio_target / sf.name)

        # Ensure core contract files exist
        captains = c.get("captains", [])
        captains_str = ", ".join(captains)

        harness_file = target_dir / "harness.md"
        if not harness_file.exists():
            harness_file.write_text(f"""# Harness: {title}
Cartridge: {cid}
Captains: {captains_str}
Living NotebookLM Twin: https://notebook.google.com/notebook/{uuid}
Isomorphic VFS Anchor: vfs://worldtree/cartridges/{slug}/
""", encoding="utf-8")

        skills_file = target_dir / "skills.md"
        if not skills_file.exists():
            skills_file.write_text(f"""# Skills & Capabilities: {title}
Cartridge: {cid}
Scope: {c.get('name')}
Governing Pills: {captains_str}
""", encoding="utf-8")

        LOG.info(f"✅ Mirrored {cid} -> {target_dir}")

        # Add to live_notebooks.json if not present
        if uuid not in live_ids:
            live_nbs.append({
                "id": uuid,
                "title": title,
                "sourceCount": 5,
                "url": f"https://notebook.google.com/notebook/{uuid}",
                "category": f"CARTRIDGE_{cid}",
                "is_living_camelot": True
            })
            live_ids.add(uuid)

    with open(LIVE_NOTEBOOKS_PATH, "w", encoding="utf-8") as lf:
        json.dump(live_nbs, lf, indent=2)
    LOG.info(f"✅ Synchronized {len(cartridges)} living cartridges into {LIVE_NOTEBOOKS_PATH}")
    return True

if __name__ == "__main__":
    mirror_cartridges_to_vfs()
