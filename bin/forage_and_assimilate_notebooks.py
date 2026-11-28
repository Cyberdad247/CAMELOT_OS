#!/usr/bin/env python3
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Camelot Apex OS — Lady Apis & Lady Mnemosyne Foraging & Assimilation Engine
"""
Forages the 294-notebook WorldTree Atlas, maps high-value sources into the
17 Living Department Cartridges, and isolates obsolete/duplicate purge candidates.
"""

import json
from collections import defaultdict
from pathlib import Path

CAMELOT_ROOT = Path(__file__).resolve().parent.parent
MANIFEST_PATH = CAMELOT_ROOT / "01_KERNEL" / "memory" / "NOTEBOOK_MANIFEST.json"
CARTRIDGES_MANIFEST_PATH = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "cartridges" / "17_cartridge_manifest.json"
OUTPUT_DIR = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "cartridges"

DEPARTMENT_RULES = {
    "NB_00": {"keywords": ["compendium", "master construction", "constitution", "alpha-omega", "father's camelot", "apex", "sovereign", "pantheon"], "category": "CAMELOT_SYSTEMS_ARCHITECTURE"},
    "NB_01": {"keywords": ["systems architecture", "process", "topology", "supervision", "bifrost architecture", "vfs", "kernel"], "category": "CAMELOT_SYSTEMS_ARCHITECTURE"},
    "NB_02": {"keywords": ["agent", "multi-agent", "ouroboros", "superagi", "cmux", "swarm", "autonomous", "mitosis", "cognitive"], "category": "AI_MULTIAGENT_RESEARCH"},
    "NB_03": {"keywords": ["rust", "wasm", "go", "bare-metal", "pwa", "compile", "codebase", "desktop_grid", "terminal"], "category": "CODEBASES_DEV_TOOLING"},
    "NB_04": {"keywords": ["did", "identity", "w3c", "ed25519", "pqc", "custody", "key", "credential", "auth"], "category": "SPECIALIZED_SUBSTRATES"},
    "NB_05": {"keywords": ["dwn", "decentralized web node", "crdt", "encrypted", "p2p", "vfs", "open_notebook", "sqlite", "sync"], "category": "CAMELOT_SYSTEMS_ARCHITECTURE"},
    "NB_06": {"keywords": ["security", "audit", "trust", "agentarmor", "waf", "cloudflare", "iron gate", "sentinel", "guard"], "category": "SPECIALIZED_SUBSTRATES"},
    "NB_07": {"keywords": ["smart contract", "kinetic", "deterministic", "edge execution", "solidity", "execution engine"], "category": "CODEBASES_DEV_TOOLING"},
    "NB_08": {"keywords": ["consulting", "enterprise", "governance", "institutional", "c-suite", "advisory", "strategic", "framework"], "category": "SPECIALIZED_SUBSTRATES"},
    "NB_09": {"keywords": ["bifrost", "bridge", "excalibur", "mobile", "scrcpy", "adb", "webrtc", "interoperability", "voice", "audio", "s26"], "category": "SPECIALIZED_SUBSTRATES"},
    "NB_10": {"keywords": ["leech lattice", "quantization", "bitnet", "1.58-bit", "comparch", "lambda24", "math", "vector", "knn"], "category": "SPECIALIZED_SUBSTRATES"},
    "NB_11": {"keywords": ["chimera", "bio-kinetic", "swarm", "foraging", "apis", "nullclaw", "bashr", "r&d", "formica", "beaver", "horde"], "category": "SPECIALIZED_SUBSTRATES"},
    "NB_12": {"keywords": ["z3", "lean4", "verification", "formal logic", "smt-lib", "prover", "theorem", "proof", "acyclicity", "gideon"], "category": "SPECIALIZED_SUBSTRATES"},
    "NB_13": {"keywords": ["commerce", "shopify", "headartworks", "artisan", "tokenomics", "storefront", "zerocls", "payments", "monetization"], "category": "MARKETING_WEALTH_BRAND"},
    "NB_14": {"keywords": ["migration", "legacy", "modernization", "ast", "refactoring", "monorepo", "transformer"], "category": "CODEBASES_DEV_TOOLING"},
    "NB_15": {"keywords": ["treasury", "proprius", "real estate", "capital", "wealth", "reserve", "financial", "cash flow", "investing"], "category": "PERSONAL_FINANCE_REALESTATE"},
    "NB_16": {"keywords": ["invisioned marketing", "marketing", "brand", "luxury", "brutalist", "aeo", "geo", "seo", "content strategy", "growth"], "category": "MARKETING_WEALTH_BRAND"}
}

def forage_and_assimilate():
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        manifest = json.load(f)
    
    nbs = manifest.get("notebooks", {})
    total_count = len(nbs)

    # 1. Classification & Mapping
    cartridge_mapping = defaultdict(list)
    empty_or_untitled = []
    duplicate_groups = defaultdict(list)
    purge_candidates = []
    high_value_jewels = []

    # Title trackers for duplicate detection
    for uid, data in nbs.items():
        title = (data.get("title") or "").strip()
        cat = data.get("category", "")
        desc = (data.get("description") or "").lower()
        title_lower = title.lower()

        if not title:
            empty_or_untitled.append({"id": uid, "reason": "EMPTY_TITLE_NO_METADATA"})
            continue
        
        duplicate_groups[title_lower].append(uid)

        # Non-Camelot / Stale / Consumer purge detection
        consumer_fluff = [
            "arctic's edge", "finding reddit users", "charlotte duckworth", 
            "neomes", "the old english eternity", "20 best android apps of 2026",
            "music medicine: healing the body", "palmetto publishing",
            "the hidden power of potential", "fast cash flow", "a welcoming inquiry",
            "fast tracks to high-paying tech jobs without a degree"
        ]
        is_consumer_fluff = any(f in title_lower for f in consumer_fluff)
        if is_consumer_fluff:
            purge_candidates.append({
                "id": uid,
                "title": title,
                "category": cat,
                "reason": "CONSUMER_FLUFF_OR_OFF_TARGET_DOMAIN"
            })
            continue

        # Departmental routing score
        best_dept = "NB_00"
        best_score = 0
        for dept_id, rules in DEPARTMENT_RULES.items():
            score = 0
            for kw in rules["keywords"]:
                if kw in title_lower:
                    score += 3
                if kw in desc:
                    score += 1
            if cat == rules["category"]:
                score += 1
            if score > best_score:
                best_score = score
                best_dept = dept_id

        # Classify as jewel if high-density or primary sovereign workspace
        is_jewel = "sovereign_workspace" in title_lower or "camelot" in title_lower or best_score >= 4
        if is_jewel:
            high_value_jewels.append({"id": uid, "title": title, "department": best_dept, "score": best_score})

        cartridge_mapping[best_dept].append({
            "id": uid,
            "title": title,
            "category": cat,
            "score": best_score
        })

    # Add duplicate overage to purge list
    for t, uids in duplicate_groups.items():
        if len(uids) > 1:
            # Keep the first or canonical one, mark the rest as duplicates
            canonical = uids[0]
            for redundant_uid in uids[1:]:
                purge_candidates.append({
                    "id": redundant_uid,
                    "title": t,
                    "reason": f"DUPLICATE_REDUNDANT_NODE (Canonical: {canonical})"
                })

    # Summary Statistics
    catalog_summary = {
        "timestamp": "2026-11-09T05:48:00Z",
        "total_foraged_notebooks": total_count,
        "empty_or_untitled_count": len(empty_or_untitled),
        "total_purge_candidates_count": len(purge_candidates) + len(empty_or_untitled),
        "high_density_jewels_count": len(high_value_jewels),
        "cartridge_distribution": {k: len(v) for k, v in cartridge_mapping.items()},
        "purge_candidates": purge_candidates + empty_or_untitled,
        "cartridge_mapping": cartridge_mapping
    }

    # Write JSON catalog
    json_out = OUTPUT_DIR / "FORAGE_ASSIMILATION_AND_PURGE_CATALOG.json"
    with open(json_out, "w", encoding="utf-8") as f:
        json.dump(catalog_summary, f, indent=2)

    # Write Markdown Report
    md_out = OUTPUT_DIR / "FORAGE_ASSIMILATION_AND_PURGE_REPORT.md"
    with open(md_out, "w", encoding="utf-8") as f:
        f.write(f"""# 🍯 Lady Apis, Lady Mnemosyne & Sir Helios: Forage, Assimilation & Purge Report
**Protocol:** `//ASSIMILATION_PROTOCOL_vMAX`  
**Governing Conclave:** SIR_HELIOS (Telemetry) ⊕ LADY_MNEMOSYNE (Living Memory) ⊕ LADY_APIS (Bio-Kinetic Forager)  
**Total Foraged Workspaces:** `{total_count} NotebookLM Nodes`  
**High-Density Architectural Jewels:** `{len(high_value_jewels)} Nodes`  
**Identified Purge Candidates:** `{len(purge_candidates) + len(empty_or_untitled)} Nodes`  

---

## 📊 Cartridge Enhancement Allocation (The 17 Web5 Departments)
| Cartridge ID | Department Name | Assigned Foraged Nodes | Primary Jewels / Anchors |
| :--- | :--- | :---: | :--- |
| **`NB_00`** | Master Compendium & Sovereign Apex | {len(cartridge_mapping['NB_00'])} | `8c656cfa...` (Camelot v1000 Compendium), Arthur Omega |
| **`NB_01`** | Systems Architecture (SysArch) | {len(cartridge_mapping['NB_01'])} | `cbbb0c32...` (Bifrost Architecture), Sir Boris |
| **`NB_02`** | AI Architecture & Agents (AIArch) | {len(cartridge_mapping['NB_02'])} | `ab8aa359...` (Sir Helios/AntiGravity), Ouroboros |
| **`NB_03`** | Foundational Dev & Rust (FoundDev) | {len(cartridge_mapping['NB_03'])} | `05f1985d...` (Sir Codex), Desktop Grid, WASM |
| **`NB_04`** | Decentralized Identity (DIDSpec) | {len(cartridge_mapping['NB_04'])} | `07cbb441...` (Sir Sentinel), Ed25519 Custody |
| **`NB_05`** | Decentralized Web Nodes (DWNArch) | {len(cartridge_mapping['NB_05'])} | `a0a4bfb9...` (WorldTree Root), CRDT Open-Notebook |
| **`NB_06`** | Trust, Sec & Cryptography (TrustOff) | {len(cartridge_mapping['NB_06'])} | `422a184b...` (Sir Ghost), Cloudflare WAF, AgentArmor |
| **`NB_07`** | Smart Contracts & Edge (SCDev) | {len(cartridge_mapping['NB_07'])} | `2b3b6ec3...` (Sir RustClaw), Kinetic Execution |
| **`NB_08`** | Sovereign Enterprise Consulting (SovCons) | {len(cartridge_mapping['NB_08'])} | `cbb310bd...` (Arthur Omega Anchor), Strategic Matrix |
| **`NB_09`** | Bifrost Bridge & Mesh (BridgeEng) | {len(cartridge_mapping['NB_09'])} | `56820318...` (Sir Helio), Sir Sonus Voice Audio |
| **`NB_10`** | CompArch & Leech Lattice (CompArch) | {len(cartridge_mapping['NB_10'])} | `Lambda24` Lattice Quantization, Ternary BitNet |
| **`NB_11`** | Bio-Kinetic Swarm R&D (RDLab) | {len(cartridge_mapping['NB_11'])} | `378d6049...` (Lady Apis), Chimera v400 Protocol |
| **`NB_12`** | Verification Bureau (VerBureau) | {len(cartridge_mapping['NB_12'])} | Z3 Formal Logic, Lean 4 SMT-LIB Prover |
| **`NB_13`** | Economic Orchestration & Commerce (EcoOrc) | {len(cartridge_mapping['NB_13'])} | `cc426848...` (HeadArtworks), Lady Aurelia Commerce |
| **`NB_14`** | Enterprise Legacy Migration (MigDept) | {len(cartridge_mapping['NB_14'])} | `91c5da8b...` (Sir Forge), AST Code Refactor |
| **`NB_15`** | Treasury & Real Estate (Tres) | {len(cartridge_mapping['NB_15'])} | `c940302e...` (Proprius-Omega Asset Reserve) |
| **`NB_16`** | Invisioned Marketing & Brand (Brand) | {len(cartridge_mapping['NB_16'])} | `e6374819...` (Invisioned Marketing Strategy) |

---

## 🗑️ Purge Candidates (Duplicate & Stale Non-Camelot Workspaces)
Total Nodes recommended for pruning: **`{len(purge_candidates) + len(empty_or_untitled)} Nodes`**
1. **Empty Titles / Broken Nodes:** `{len(empty_or_untitled)} Nodes` (e.g. `f2ad7713...`, `d7f71718...`)
2. **Duplicate Workspaces:** Multiple duplicate instances of identical Knight workspaces.
3. **Consumer Fluff / Off-Target:** Generic consumer articles (*"Finding Reddit Users Without a Username"*, *"Survival at the Arctic's Edge"*, *"The 20 Best Android Apps of 2026"*).

[Ω-TITAN-Σ:λ24-χ:UQLE-WEB4-LEECH-0xVIZION_INFINITY_SEALED]
""")

    print(f"Forage complete:")
    print(f"  - Total nodes analyzed: {total_count}")
    print(f"  - High-density jewels harvested: {len(high_value_jewels)}")
    print(f"  - Purge candidates flagged: {len(purge_candidates) + len(empty_or_untitled)}")
    print(f"  - Output JSON: {json_out.relative_to(CAMELOT_ROOT)}")
    print(f"  - Output Markdown: {md_out.relative_to(CAMELOT_ROOT)}")

if __name__ == "__main__":
    forage_and_assimilate()
