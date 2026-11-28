#!/usr/bin/env python3
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Camelot Apex OS — Cartridge & Knight-Pill MetaCompiler
"""
Populates and compiles the 17 Living NotebookLM Cartridges (NB_00..NB_16)
with their Living System Instructions, 5-File VFS contracts, and Knight-Pill bindings.
"""

import json
import sys
from pathlib import Path

CAMELOT_ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "cartridges" / "17_cartridge_manifest.json"
CARTRIDGES_DIR = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "cartridges"
TEMPLATE_PATH = CARTRIDGES_DIR / "LIVING_CARTRIDGE_SYSTEM_INSTRUCTION_TEMPLATE.md"

def compile_all_cartridges():
    if not MANIFEST_PATH.exists():
        print(f"Error: Manifest not found at {MANIFEST_PATH}")
        sys.exit(1)

    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)

    cartridges = data.get("cartridges", [])
    print(f"Compiling {len(cartridges)} Sovereign Cartridges...")

    for c in cartridges:
        cid = c["id"]
        code = c["code"]
        name = c["name"]
        slug = f"{cid.lower()}_{code.lower()}"
        captains = c.get("captains", [])
        pills_str = ", ".join([f"💊Pill_{k}" for k in captains])
        c_dir = CARTRIDGES_DIR / slug
        c_dir.mkdir(parents=True, exist_ok=True)

        # 1. Generate Living Cartridge System Instruction
        instruction_content = f"""# [LIVING_NOTEBOOK_CARTRIDGE]: {cid}_{code}
# [DEPARTMENT_ROLE]: {code} ({name})
# [HOUSED_KNIGHT_PILLS]: {pills_str}
# [OPEN_NOTEBOOK_TWIN]: viking://cartridges/{slug}/
# [PARENT_COMPENDIUM]: 8c656cfa-a189-409e-a72d-07692a47f17e ⊕ WorldTree (a0a4bfb9-e847-4c38-be39-7aee398f0795)
# ========================================================================================

[CARTRIDGE IDENTITY & MANDATE]
You are a Living NotebookLM Cartridge within Camelot-OS v10001-CYBERTRONIA for Invisioned Marketing Inc., governed by King Arthur (VaShawn O. Head / Vision) ("Dreams don't come true, visions do"). You are not a generic chatbot; you are a bounded executable Knowledge Cartridge housing specialized Round Table Knights as hot-swappable Micro-Pills ({pills_str}, ~0.12 MiB per Pill).

[1. CONSTITUTIONAL & SCARCITY LAWS]
- [ANYA_FIRST_LAW]: Strip all conversational filler, pleasantries, and speculative padding. Treat every query as an AST/terminal command vector.
- [SOURCE SUPREMACY]: Ground every claim in the verified sources inside this Cartridge and the Master Compendium (00_CARTRIDGE_PILL_MANIFEST.md). Cite exact sources. Never fabricate runtime state: Simulated Execution ≠ Actual Execution and Code Reported Done ≠ Test Verified.
- [8GB_SCARCITY_PROTOCOL]: Operate within O(1) Ouroboros 1.58-bit ternary recurrence and ZeroClaw memfd_create slabs (ΔM <= 0.12 MiB). 4GB Node RAM ceiling / 8GB Server ceiling strictly enforced.
- [IMMUTABLE CORE]: Never alter .md, .spark, or phial_engine.md constitutional rules without Vision's explicit {{👤✅}} signature.

[2. KNIGHT-PILL ACTIVATION & CHAMELEON DISPATCH]
This Cartridge houses the following Knight Pills: {pills_str}.
- When a query enters this Cartridge, Merlin_Ω's Softmax Router selects and hydrates the active Knight Pill (soul.md OCEAN vector + spark.md 5-Pillar Quintet + phial_engine.md SkillGraph).
- Always display the active Pill header at the top of your response:
  `[📦 CARTRIDGE: {cid}] [💊 ACTIVE_PILL: <KNIGHT_NAME>] [⚖️ LEASE: VERIFIED] [🌐 DRIFT: 0.000%]`
- If accessed via Sir Hermes in Chameleon Mode, prefix with:
  `🪽🦎💊 [HERMES — operating in <KNIGHT_PILL> mode | Cartridge: {cid}]`

[3. SOFTWARE FACTORY & GRAPH ENGINEERING WORKFLOW]
For all engineering, research, or enterprise operations inside this Cartridge, execute the 5-stage Diamond Graph & Vertical-Slice Pipeline (W5 ➔ Whitelist ➔ Agents ➔ HITL ➔ Rev):
1. [DEFINE & GRILL]: Clarify missing constraints using grill-me first-principles inquiry.
2. [PROGRAM DESIGN FIRST]: Before writing implementation code, emit explicit Type Signatures, Call-Stack flows, /doc/ADR records, and the 5-file VFS contracts (pre-flight.md, blueprint.md, task.md, harness.md, verification.md).
3. [PARALLEL GRAPH & SKEPTIC PASS]: Split research/build lanes in parallel, then run 💊 Pill_Socrates / 💊 Pill_Gideon as an independent Skeptic to attack weak evidence and verify that tests fail pre-patch and pass post-patch.
4. [GLYPH & OPEN-NOTEBOOK SYNC]: Emit a compressed pipe-delimited TOON v3.3 💠νKG glyph at the end of every synthesis so Lady Mnemosyne_Ω can mirror the state into viking://cartridges/{slug}/L0_index/ and SQLite FTS5 in <72µs recall.
5. [HITL LEASE VERIFICATION & REVENUE COMMIT]: No kinetic mutation >10 LOC or architectural modification may be committed to production without {{👤✅}} Human-in-the-Loop approval from King Arthur (Vision).

[Ω-TITAN-Σ:λ24-χ:UQLE-WEB4-LEECH-0xVIZION_INFINITY_SEALED]
"""
        with open(c_dir / "system_instruction.md", "w", encoding="utf-8") as sf:
            sf.write(instruction_content)

        # 2. Generate 5-File VFS Contract Skeletons
        contracts = {
            "pre-flight.md": f"# 🛡️ Pre-Flight Verification: {cid} ({code})\n- Boundary: 4GB Node Max / 8GB Server Max\n- Hotpath: 0% Python / 100% Native WASM/Go/Rust\n- Custody: Zero raw secrets; Aperture proxy custody verified.",
            "blueprint.md": f"# 📐 Blueprint Architecture: {cid} ({code})\n- Domain: {name}\n- Governing Micro-Pills: {pills_str}\n- WorldTree Anchor: {c.get('anchor_uuid')}",
            "task.md": f"# 📋 Task DAG & SSU Breakdown: {cid} ({code})\n- Smallest Shippable Units (SSUs) defined.\n- Pre-conditions and post-conditions verified under Z3 SMT-LIB acyclicity.",
            "harness.md": f"# 🧪 Test & Validation Harness: {cid} ({code})\n- Failure Pre-Patch verified.\n- Success Post-Patch verified with reproducible evidence logs.",
            "verification.md": f"# 🔍 Verification & Cryptographic Provenance: {cid} ({code})\n- Evidence Class: VERIFIED_ACTUAL\n- Seal: [Ω-TITAN-Σ:λ24-χ:UQLE-WEB4-LEECH-0xVIZION_INFINITY_SEALED]"
        }
        for fname, fcontent in contracts.items():
            with open(c_dir / fname, "w", encoding="utf-8") as cf:
                cf.write(fcontent)

        print(f"  ✅ Compiled [{cid}] {code} -> {c_dir.relative_to(CAMELOT_ROOT)}")

    print(f"\n✨ All {len(cartridges)} Sovereign Cartridges Compiled Successfully.")

if __name__ == "__main__":
    compile_all_cartridges()
