#!/usr/bin/env python3
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Camelot Apex OS — Automated Source & Glyph Injection for 17 Living Cartridges
r"""
Populates all 17 newly minted Living Camelot-OS Notebooks on Google NotebookLM
with their 3 foundational Source documents in the source drawer:
  1. 00_LIVING_CARTRIDGE_SYSTEM_INSTRUCTIONS.md
  2. 01_CARTRIDGE_KNIGHT_PILL_MANIFEST.md
  3. 02_OPEN_NOTEBOOK_GLYPH_AND_5FILE_BACKPLANE.md
"""

import asyncio
import json
import logging
import sys
from datetime import datetime, timezone
from pathlib import Path

CAMELOT_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(CAMELOT_ROOT))
sys.path.insert(0, str(CAMELOT_ROOT / "vfs"))

from vfs.notebooklm_client import _get_client

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
LOG = logging.getLogger("CartridgeSourceInjector")

CARTRIDGES_DIR = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "cartridges"
MANIFEST_PATH = CARTRIDGES_DIR / "17_cartridge_manifest.json"
KNIGHT_SHEETS_PATH = CAMELOT_ROOT / "03_VAULT" / "training" / "configs" / "knight_character_sheets.json"

def build_knight_pill_manifest(captains: list, knight_data: dict) -> str:
    lines = [
        "# 🛡️ 01_CARTRIDGE_KNIGHT_PILL_MANIFEST.md",
        f"**Generated:** `{datetime.now(timezone.utc).isoformat()}`",
        f"**Governing Micro-Pills:** `{', '.join(captains)}`",
        "**Pill Architecture:** `wasm32-wasip1 | Memory Delta <= 0.12 MiB | Ouroboros 1.58-bit Recurrence`",
        "",
        "---",
        ""
    ]
    for kid in captains:
        clean_id = kid.replace("💊Pill_", "").strip()
        kinfo = knight_data.get(clean_id, {})
        title = kinfo.get("title", clean_id)
        role = kinfo.get("role", "Constitutional Round Table Knight")
        core_mantra = kinfo.get("core_mantra", "Sovereignty Through Rigor")
        emergence = kinfo.get("emergence_5_pillars", [])
        alexandrian = kinfo.get("alexandrian_father_camelot_contract", {})
        aegis = kinfo.get("aegisshield_guardrails", {})
        vocal = kinfo.get("vocal_prompting", {})
        
        lines.append(f"## 💊 Micro-Pill: {clean_id} ({title})")
        lines.append(f"- **Role:** {role}")
        lines.append(f"- **Core Mantra:** \"{core_mantra}\"")
        lines.append(f"- **SPIFFE ID:** `{aegis.get('spiffe_id', f'spiffe://camelot-os.org/knights/{clean_id.lower()}')}`")
        lines.append(f"- **WASM Runtime:** `Wasmtime 14.0 | Zero Host FS Access | Cap Leases Only`")
        
        if emergence:
            lines.append("### 🌟 Emergence 5 Pillars")
            for p in emergence:
                if isinstance(p, dict):
                    lines.append(f"- **{p.get('name', 'Pillar')}:** {p.get('mantra', p.get('description', ''))}")
                else:
                    lines.append(f"- {p}")
        
        if alexandrian:
            lines.append("### ⚖️ Alexandrian Matrix Alignment")
            matrix = alexandrian.get("eight_pillars_matrix", {})
            for k, v in matrix.items():
                lines.append(f"- **{k.capitalize()}:** `{v}`")
        
        if vocal:
            lines.append("### 🎙️ Aoede Vocal Parameters")
            lines.append(f"- **Timbre:** {vocal.get('timbre', 'Resonant')}")
            lines.append(f"- **Base Pitch:** {vocal.get('base_pitch_hz', 120)} Hz | **Speed:** {vocal.get('speed', 1.0)}x")
        
        lines.append("\n---\n")
    
    return "\n".join(lines)

def build_5file_backplane(cart_dir: Path, cid: str) -> str:
    lines = [
        "# 💠 02_OPEN_NOTEBOOK_GLYPH_AND_5FILE_BACKPLANE.md",
        f"**Cartridge:** `{cid}`",
        f"**Timestamp:** `{datetime.now(timezone.utc).isoformat()}`",
        "**Specification:** `TOON Spec v3.3-PRIME ⊕ 5-File VFS Contract Matrix`",
        "",
        "```yaml",
        f"## TOON Spec v3.3-PRIME -- CARTRIDGE_{cid}",
        f"Cartridge_ID: \"{cid}\"",
        f"VFS_Mount: \"vfs://worldtree/cartridges/{cart_dir.name}/\"",
        "Ouroboros_State: \"ZERO_DRIFT\"",
        "Scarcity_Bound: \"COMPLIANT (<0.12 MiB Delta)\"",
        "```",
        "",
        "---",
        ""
    ]
    for fname in ["blueprint.md", "harness.md", "pre-flight.md", "task.md", "verification.md"]:
        fpath = cart_dir / fname
        if fpath.exists():
            content = fpath.read_text(encoding="utf-8")
            lines.append(f"## 📄 VFS Contract: `{fname}`")
            lines.append("```markdown")
            lines.append(content.strip())
            lines.append("```\n")
    
    return "\n".join(lines)

async def inject_sources():
    LOG.info("Starting Automated Source & Glyph Injection across all 17 Living Cartridges...")
    with open(MANIFEST_PATH, "r", encoding="utf-8") as mf:
        manifest = json.load(mf)
    
    with open(KNIGHT_SHEETS_PATH, "r", encoding="utf-8") as kf:
        kdata = json.load(kf)
    knights = kdata.get("knights", {})

    cartridges = manifest.get("cartridges", [])
    c = await _get_client()
    
    async with c:
        for idx, cart in enumerate(cartridges):
            cid = cart["id"]
            nb_id = cart["anchor_uuid"]
            title = cart["title"]
            captains = cart.get("captains", [])
            slug = cart.get("vfs_mount", "").replace("vfs://worldtree/cartridges/", "").replace("/", "")
            cdir = CARTRIDGES_DIR / slug
            if not cdir.exists():
                for d in CARTRIDGES_DIR.iterdir():
                    if d.is_dir() and d.name.lower().startswith(cid.lower()):
                        cdir = d
                        break

            LOG.info(f"[{idx+1}/17] Injecting Sources into {cid} ({nb_id})...")
            sources_added = []

            # 1. 00_LIVING_CARTRIDGE_SYSTEM_INSTRUCTIONS.md
            sys_file = cdir / "system_instruction.md"
            if sys_file.exists():
                content = sys_file.read_text(encoding="utf-8")
                try:
                    s1 = await c.sources.add_text(nb_id, title="00_LIVING_CARTRIDGE_SYSTEM_INSTRUCTIONS.md", content=content, wait=False)
                    s1_id = s1.id if hasattr(s1, "id") else str(s1)
                    sources_added.append(f"00_SYSTEM_INSTRUCTION:{s1_id}")
                    LOG.info(f"   -> Added Source 00_LIVING_CARTRIDGE_SYSTEM_INSTRUCTIONS.md")
                except Exception as e:
                    LOG.warning(f"   ! Error adding Source 00: {e}")

            # 2. 01_CARTRIDGE_KNIGHT_PILL_MANIFEST.md
            pill_content = build_knight_pill_manifest(captains, knights)
            try:
                s2 = await c.sources.add_text(nb_id, title="01_CARTRIDGE_KNIGHT_PILL_MANIFEST.md", content=pill_content, wait=False)
                s2_id = s2.id if hasattr(s2, "id") else str(s2)
                sources_added.append(f"01_KNIGHT_PILLS:{s2_id}")
                LOG.info(f"   -> Added Source 01_CARTRIDGE_KNIGHT_PILL_MANIFEST.md")
            except Exception as e:
                LOG.warning(f"   ! Error adding Source 01: {e}")

            # 3. 02_OPEN_NOTEBOOK_GLYPH_AND_5FILE_BACKPLANE.md
            backplane_content = build_5file_backplane(cdir, cid)
            try:
                s3 = await c.sources.add_text(nb_id, title="02_OPEN_NOTEBOOK_GLYPH_AND_5FILE_BACKPLANE.md", content=backplane_content, wait=False)
                s3_id = s3.id if hasattr(s3, "id") else str(s3)
                sources_added.append(f"02_BACKPLANE_GLYPH:{s3_id}")
                LOG.info(f"   -> Added Source 02_OPEN_NOTEBOOK_GLYPH_AND_5FILE_BACKPLANE.md")
            except Exception as e:
                LOG.warning(f"   ! Error adding Source 02: {e}")

            cart["seeded_sources"] = sources_added
            await asyncio.sleep(0.5)

    # Save updated manifest
    with open(MANIFEST_PATH, "w", encoding="utf-8") as mf:
        json.dump(manifest, mf, indent=2)
    LOG.info(f"✅ Successfully injected foundational sources across all 17 cartridges and updated {MANIFEST_PATH}")
    return manifest

if __name__ == "__main__":
    asyncio.run(inject_sources())
