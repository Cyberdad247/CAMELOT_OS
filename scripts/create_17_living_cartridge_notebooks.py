#!/usr/bin/env python3
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Camelot Apex OS — 17 Living Cartridge Cloud Creator Engine
r"""
Creates all 17 Web5 Enterprise Cartridges as brand new, dedicated
Living Camelot-OS Notebooks on Google NotebookLM, injecting their authoritative
System Instructions, Blueprints, and Studio Artifacts directly into Studio Notes.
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
LOG = logging.getLogger("LivingCartridgeCreator")

CARTRIDGES_DIR = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "cartridges"
MANIFEST_PATH = CARTRIDGES_DIR / "17_cartridge_manifest.json"
KERNEL_MANIFEST_PATH = CAMELOT_ROOT / "01_KERNEL" / "memory" / "NOTEBOOK_MANIFEST.json"

CARTRIDGES = [
    {
        "id": "NB_00",
        "code": "Compendium",
        "dir": "nb_00_compendium",
        "name": "Master Compendium & Supreme Sovereign Architecture",
        "title": "Living Camelot-OS [NB_00]: Master Compendium & Supreme Sovereign Architecture",
        "captains": ["ARTHUR_OMEGA", "ANYA_OMEGA", "MERLIN_OMEGA"],
        "known_uuid": "c330e90e-74de-4f1c-b578-9431f219273e"
    },
    {
        "id": "NB_01",
        "code": "SysArch",
        "dir": "nb_01_sysarch",
        "name": "Systems Architecture & Process Topology",
        "title": "Living Camelot-OS [NB_01]: Systems Architecture & Process Topology",
        "captains": ["SIR_BORIS", "SIR_HERMES_PRIME"]
    },
    {
        "id": "NB_02",
        "code": "AIArch",
        "dir": "nb_02_aiarch",
        "name": "AI Architecture, CMUX & Ouroboros SSM",
        "title": "Living Camelot-OS [NB_02]: AI Architecture, CMUX & Ouroboros SSM",
        "captains": ["MERLIN_OMEGA", "SIR_HELIOS", "LADY_APIS"]
    },
    {
        "id": "NB_03",
        "code": "FoundDev",
        "dir": "nb_03_founddev",
        "name": "Foundational Rust, Go HotPath & WASM Micro-Pills",
        "title": "Living Camelot-OS [NB_03]: Foundational Rust, Go HotPath & WASM Micro-Pills",
        "captains": ["SIR_CODEX", "SIR_FORGE", "SIR_OCTAVIAN"]
    },
    {
        "id": "NB_04",
        "code": "DIDSpec",
        "dir": "nb_04_didspec",
        "name": "W3C DIDs, Ed25519 Cryptographic Custody",
        "title": "Living Camelot-OS [NB_04]: W3C DIDs, Ed25519 Cryptographic Custody",
        "captains": ["SIR_SENTINEL", "SIR_GHOST"]
    },
    {
        "id": "NB_05",
        "code": "DWNArch",
        "dir": "nb_05_dwnarch",
        "name": "Decentralized Web Nodes, CRDT Sync & Encrypted Store",
        "title": "Living Camelot-OS [NB_05]: Decentralized Web Nodes, CRDT Sync & Encrypted Store",
        "captains": ["LADY_MNEMOSYNE", "SIR_OPENCLAW"]
    },
    {
        "id": "NB_06",
        "code": "TrustOff",
        "dir": "nb_06_trustoff",
        "name": "Trust Officer, AgentArmor v2.0 & Cloudflare WAF",
        "title": "Living Camelot-OS [NB_06]: Trust Officer, AgentArmor v2.0 & Cloudflare WAF",
        "captains": ["SIR_SENTINEL", "PALADIN_OCTEM", "SIR_GIDEON"]
    },
    {
        "id": "NB_07",
        "code": "SCDev",
        "dir": "nb_07_scdev",
        "name": "Smart Contracts, Deterministic Edge Execution",
        "title": "Living Camelot-OS [NB_07]: Smart Contracts, Deterministic Edge Execution",
        "captains": ["SIR_CODEX", "SIR_RUSTCLAW"]
    },
    {
        "id": "NB_08",
        "code": "SovCons",
        "dir": "nb_08_sovcons",
        "name": "Sovereign Consulting & Institutional Governance",
        "title": "Living Camelot-OS [NB_08]: Sovereign Consulting & Institutional Governance",
        "captains": ["ARTHUR_OMEGA", "KNIGHT_STRATEGOS", "SIR_AURELIUS"]
    },
    {
        "id": "NB_09",
        "code": "BridgeEng",
        "dir": "nb_09_bridgeeng",
        "name": "Bifrost Bridge, Excalibur S26 Ultra Cockpit",
        "title": "Living Camelot-OS [NB_09]: Bifrost Bridge, Excalibur S26 Ultra Cockpit",
        "captains": ["SIR_HELIO", "SIR_SONUS", "SIR_HEIMDALL"]
    },
    {
        "id": "NB_10",
        "code": "CompArch",
        "dir": "nb_10_comparch",
        "name": "Computational Arch, 24D Leech Lattice Lambda24",
        "title": "Living Camelot-OS [NB_10]: Computational Arch, 24D Leech Lattice Lambda24",
        "captains": ["JEV_Ω", "LUKAS_Ω", "LADY_MNEMOSYNE"]
    },
    {
        "id": "NB_11",
        "code": "RDLab",
        "dir": "nb_11_rdlab",
        "name": "Bio-Kinetic Swarm, NullClaw & BASHR Foraging",
        "title": "Living Camelot-OS [NB_11]: Bio-Kinetic Swarm, NullClaw & BASHR Foraging",
        "captains": ["LADY_APIS", "BIO_KINETIC_SWARM"]
    },
    {
        "id": "NB_12",
        "code": "VerBureau",
        "dir": "nb_12_verbureau",
        "name": "Verification Bureau, Z3 SMT-LIB & Lean 4 Proofs",
        "title": "Living Camelot-OS [NB_12]: Verification Bureau, Z3 SMT-LIB & Lean 4 Proofs",
        "captains": ["SIR_CODEX", "PALADIN_OCTEM", "SIR_DEBUG"]
    },
    {
        "id": "NB_13",
        "code": "EcoOrc",
        "dir": "nb_13_ecoorc",
        "name": "Economic Orchestration, WebMCP Commerce, Zero-CLS",
        "title": "Living Camelot-OS [NB_13]: Economic Orchestration, WebMCP Commerce, Zero-CLS",
        "captains": ["LADY_AURELIA", "HEADARTWORKS", "SIR_LINK"]
    },
    {
        "id": "NB_14",
        "code": "MigDept",
        "dir": "nb_14_migdept",
        "name": "Enterprise Legacy Migration & AST Transformation",
        "title": "Living Camelot-OS [NB_14]: Enterprise Legacy Migration & AST Transformation",
        "captains": ["SIR_FORGE", "SIR_BORIS", "SIR_ALEX"]
    },
    {
        "id": "NB_15",
        "code": "Tres",
        "dir": "nb_15_tres",
        "name": "Sovereign Treasury, Proprius-Omega Real Estate Reserves",
        "title": "Living Camelot-OS [NB_15]: Sovereign Treasury, Proprius-Omega Real Estate Reserves",
        "captains": ["SIR_VALERIAN", "SIR_VERITAS", "SIR_MARCUS"]
    },
    {
        "id": "NB_16",
        "code": "Brand",
        "dir": "nb_16_brand",
        "name": "Invisioned Marketing Inc., Luxora Gold Luxury Brutalism",
        "title": "Living Camelot-OS [NB_16]: Invisioned Marketing Inc., Luxora Gold Luxury Brutalism",
        "captains": ["INVISIONED_MARKETING", "SIR_HELIOS", "SIR_VISAGE"]
    }
]

async def create_all_living_cartridges():
    LOG.info("Initializing Living Camelot-OS Cartridge Creation on Google NotebookLM...")
    c = await _get_client()
    created_records = []

    async with c:
        for idx, cart in enumerate(CARTRIDGES):
            cid = cart["id"]
            title = cart["title"]
            cdir = CARTRIDGES_DIR / cart["dir"]
            known_uuid = cart.get("known_uuid")

            nb_id = None
            if known_uuid:
                LOG.info(f"[{idx+1}/17] Using already minted UUID for {cid}: {known_uuid}")
                nb_id = known_uuid
            else:
                LOG.info(f"[{idx+1}/17] Creating brand new Living NotebookLM Hub: '{title}'...")
                try:
                    nb = await c.notebooks.create(title)
                    nb_id = nb.id
                    LOG.info(f"✅ Minted Notebook '{title}' -> UUID: {nb_id}")
                except Exception as e:
                    LOG.error(f"❌ Failed to create notebook {cid}: {e}")
                    continue

            # Push authoritative Studio Notes for this Cartridge
            notes_pushed = []

            # 1. System Instruction
            sys_file = cdir / "system_instruction.md"
            if sys_file.exists():
                content = sys_file.read_text(encoding="utf-8")
                try:
                    n = await c.notes.create(nb_id, title=f"📜 [SYSTEM_INSTRUCTION]: Living Cartridge Protocol ({cid})", content=content)
                    notes_pushed.append("system_instruction")
                    LOG.info(f"   -> Pushed System Instruction to {cid}")
                except Exception as e:
                    LOG.warning(f"   ! Note push failed for system_instruction: {e}")

            # 2. Blueprint
            bp_file = cdir / "blueprint.md"
            if bp_file.exists():
                content = bp_file.read_text(encoding="utf-8")
                try:
                    n = await c.notes.create(nb_id, title=f"📐 [BLUEPRINT]: Department Architecture & Specifications ({cid})", content=content)
                    notes_pushed.append("blueprint")
                    LOG.info(f"   -> Pushed Blueprint to {cid}")
                except Exception as e:
                    LOG.warning(f"   ! Note push failed for blueprint: {e}")

            # 3. Studio Briefing
            sb_file = cdir / "studio" / "briefing_doc.md"
            if sb_file.exists():
                content = sb_file.read_text(encoding="utf-8")
                try:
                    n = await c.notes.create(nb_id, title=f"📑 [STUDIO_BRIEFING]: Operational Brief ({cid})", content=content)
                    notes_pushed.append("briefing_doc")
                    LOG.info(f"   -> Pushed Studio Briefing to {cid}")
                except Exception as e:
                    LOG.warning(f"   ! Note push failed for briefing_doc: {e}")

            # 4. Study Guide
            sg_file = cdir / "studio" / "study_guide.md"
            if sg_file.exists():
                content = sg_file.read_text(encoding="utf-8")
                try:
                    n = await c.notes.create(nb_id, title=f"📖 [STUDY_GUIDE]: Technical Formulations & Glossary ({cid})", content=content)
                    notes_pushed.append("study_guide")
                    LOG.info(f"   -> Pushed Study Guide to {cid}")
                except Exception as e:
                    LOG.warning(f"   ! Note push failed for study_guide: {e}")

            # 5. Audio Overview Script
            ao_file = cdir / "studio" / "audio_overview_script.md"
            if ao_file.exists():
                content = ao_file.read_text(encoding="utf-8")
                try:
                    n = await c.notes.create(nb_id, title=f"🎙️ [AUDIO_OVERVIEW]: Dual-Host Synthetic Podcast Script ({cid})", content=content)
                    notes_pushed.append("audio_overview_script")
                    LOG.info(f"   -> Pushed Audio Overview Script to {cid}")
                except Exception as e:
                    LOG.warning(f"   ! Note push failed for audio_overview_script: {e}")

            record = {
                "id": cid,
                "code": cart["code"],
                "name": cart["name"],
                "title": title,
                "anchor_uuid": nb_id,
                "captains": cart["captains"],
                "vfs_mount": f"vfs://worldtree/cartridges/{cart['dir']}/",
                "cloud_url": f"https://notebook.google.com/notebook/{nb_id}",
                "notes_pushed": notes_pushed,
                "created_at": datetime.now(timezone.utc).isoformat()
            }
            created_records.append(record)

            # Brief pause to respect API rate limits
            await asyncio.sleep(1.0)

    # 1. Update 17_cartridge_manifest.json
    manifest_data = {
        "version": "v10001.00-CYBERTRONIA",
        "meta_id": "Ω_TITAN_POLYMORPHIC_HERMES_VPS_CARTRIDGE_PILL_BOOTSTRAP_vMAX",
        "sovereign_operator": "King Arthur (VaShawn O. Head / Vision)",
        "motto": "Dreams don't come true, visions do",
        "cloudbrain_root_uuid": "a0a4bfb9-e847-4c38-be39-7aee398f0795",
        "compendium_root_uuid": created_records[0]["anchor_uuid"] if created_records else "c330e90e-74de-4f1c-b578-9431f219273e",
        "total_cartridges": len(created_records),
        "hardware_bounds": {
            "node_ram_ceiling_mb": 4096,
            "server_ram_ceiling_mb": 8192,
            "hotpath_python_percent": 0
        },
        "cartridges": created_records
    }
    with open(MANIFEST_PATH, "w", encoding="utf-8") as mf:
        json.dump(manifest_data, mf, indent=2)
    LOG.info(f"✅ Updated {MANIFEST_PATH} with live minted UUIDs.")

    # 2. Update LIVING_17_CARTRIDGES_LIVE_REGISTRY.json
    registry_path = CARTRIDGES_DIR / "LIVING_17_CARTRIDGES_LIVE_REGISTRY.json"
    with open(registry_path, "w", encoding="utf-8") as rf:
        json.dump({
            "generated_at": datetime.now(timezone.utc).isoformat(),
            "operator": "King Arthur (VaShawn O. Head / Vision)",
            "total_living_cartridges": len(created_records),
            "cartridges": created_records
        }, rf, indent=2)
    LOG.info(f"✅ Saved live registry to {registry_path}")

    # 3. Synchronize new UUIDs into KERNEL NOTEBOOK_MANIFEST.json
    if KERNEL_MANIFEST_PATH.exists():
        with open(KERNEL_MANIFEST_PATH, "r", encoding="utf-8") as kf:
            kdata = json.load(kf)
        knbs = kdata.get("notebooks", {})
        for r in created_records:
            knbs[r["anchor_uuid"]] = {
                "title": r["title"],
                "category": f"CARTRIDGE_{r['id']}",
                "vfs_path": r["vfs_mount"],
                "status": "LIVING_CARTRIDGE_ACTIVE"
            }
        kdata["notebooks"] = knbs
        with open(KERNEL_MANIFEST_PATH, "w", encoding="utf-8") as kf:
            json.dump(kdata, kf, indent=2)
        LOG.info(f"✅ Synchronized {len(created_records)} Living Cartridges into {KERNEL_MANIFEST_PATH}")

    return created_records

if __name__ == "__main__":
    records = asyncio.run(create_all_living_cartridges())
    print("\n" + "="*80)
    print("ALL 17 LIVING CAMELOT-OS NOTEBOOKS CREATED ON GOOGLE NOTEBOOKLM")
    print("="*80)
    for r in records:
        print(f"[{r['id']}] {r['title']}")
        print(f"       UUID: {r['anchor_uuid']}")
        print(f"       URL:  {r['cloud_url']}")
        print(f"       Notes: {', '.join(r['notes_pushed'])}\n")
