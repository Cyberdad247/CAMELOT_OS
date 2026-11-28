#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""
Push Enhanced 11-Dimension Character Sheet Notes to Live Google NotebookLM
========================================================================
Pushes each Round Table Knight's full algorithmic character sheet
(Emergence 5 Pillars, Alexandrian Father's Camelot contracts, AegisShield,
Negative Prompting, Vocal weights, OCEAN rubric, EXP formula, and 8K Luxora Gold Visage)
directly as a Note inside their live Google NotebookLM Sovereign Workspace.
"""

import asyncio
import json
import logging
import os
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "vfs"))

from vfs.notebooklm_client import push_note_async, list_notebooks

logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")
LOG = logging.getLogger("PushSheets")

SHEETS_FILE = ROOT / "03_VAULT" / "training" / "configs" / "knight_character_sheets.json"


async def main():
    if not SHEETS_FILE.exists():
        LOG.error(f"Character sheets file not found: {SHEETS_FILE}")
        return

    sheets_data = json.loads(SHEETS_FILE.read_text(encoding="utf-8"))
    knights = sheets_data.get("knights", {})
    LOG.info(f"Loaded {len(knights)} knight character sheets from vault.")

    LOG.info("Fetching live Google NotebookLM workspaces...")
    nbs = list_notebooks()
    LOG.info(f"Retrieved {len(nbs)} live notebooks from Google cloud.")

    # Build workspace mapping: Normalized Knight Name -> Notebook ID
    workspace_map = {}
    for nb in nbs:
        title = nb.get("title", "")
        if "sovereign_workspace:" in title.lower():
            raw_name = title.split(":", 1)[1].strip()
            norm_name = raw_name.replace(" ", "_").replace("-", "_").upper()
            workspace_map[norm_name] = nb.get("id")

    LOG.info(f"Indexed {len(workspace_map)} Sovereign Workspaces on live NotebookLM.")

    pushed_count = 0
    skipped_count = 0

    for kid, sheet in knights.items():
        norm_kid = kid.replace(" ", "_").replace("-", "_").upper()
        nb_id = workspace_map.get(norm_kid)

        # Fallback partial matching
        if not nb_id:
            for k_name, nid in workspace_map.items():
                if norm_kid in k_name or k_name in norm_kid:
                    nb_id = nid
                    break

        if not nb_id:
            # Also check World Tree main notebook as fallback
            nb_id = "a0a4bfb9-e847-4c38-be39-7aee398f0795"

        title = f"📜 Character Sheet: {sheet.get('name', kid)} (Emergence v10001)"
        
        # Format comprehensive markdown note
        pillars = sheet.get("emergence_5_pillars", [])
        alex = sheet.get("alexandrian_matrix", {})
        aegis = sheet.get("aegis_shield", {})
        neg = sheet.get("negative_prompting", [])
        vocal_p = sheet.get("vocal_prompting", {})
        vocal_w = sheet.get("vocal_weights", {})
        bg = sheet.get("randomized_background_story", "")
        cult = sheet.get("humanistic_cultural_anchoring", {})
        mf = sheet.get("mental_framework", {})
        ocean = sheet.get("ocean_mathematical_rubric", {})
        exp = sheet.get("exp_system", {})
        visage = sheet.get("visage_prompt", "")

        pillars_md = "\n".join([f"- **{p.get('name')}** ({p.get('domain')}): {p.get('core_mantra')}" for p in pillars if isinstance(p, dict)])
        neg_md = "\n".join([f"- {n}" for n in neg]) if isinstance(neg, list) else str(neg)
        anchors = vocal_p.get("keyword_anchors", []) if isinstance(vocal_p, dict) else []

        content = f"""# 🏛️ SOVEREIGN CHARACTER SHEET: {sheet.get('name', kid)}
**Knight ID**: `{sheet.get('knight_id', kid)}`
**Title / Domain**: {sheet.get('title', 'Sovereign Sentinel')}
**Substrate**: {sheet.get('primary_engine', 'Gemini / Claude / Wasm')}
**AegisShield SPIFFE ID**: `{aegis.get('spiffe_id', 'spiffe://camelot-os.dev/knight/' + kid.lower())}`

---

### 🌟 EMERGENCE 5 PILLARS
{pillars_md}

---

### 🛡️ ALEXANDRIAN FATHER'S CAMELOT CONTRACT (Alexandrian Matrix)
- **Empathy**: {alex.get('empathy', 0.9)}
- **Justice**: {alex.get('justice', 0.95)}
- **Wisdom**: {alex.get('wisdom', 0.95)}
- **Magnanimity**: {alex.get('magnanimity', 0.9)}
- **Discipline**: {alex.get('discipline', 0.95)}

---

### 📖 HUMANISTIC CULTURAL ANCHORING & BACKGROUND
- **Persona Name**: {cult.get('persona_name', sheet.get('name', kid))}
- **Cultural Heritage**: {cult.get('cultural_heritage', 'Global Sovereign')}
- **Historical Archetype**: {cult.get('historical_archetype', 'Philosopher-Engineer')}

**Background Narrative**:
{bg}

---

### 🧠 MENTAL FRAMEWORK
- **Methodology**: {mf.get('methodology', 'First Principles AST Decomposition')}
- **Decision Boundary**: {mf.get('decision_boundary', 'Zero-Entropy Gate')}
- **Verification Loop**: {mf.get('verification_loop', 'Z3 Formal Invariant Prover')}

---

### 📊 O.C.E.A.N. PERSONALITY MATHEMATICAL RUBRIC
| Trait | Score (0.0 - 1.0) |
| :--- | :--- |
| **Openness** | {ocean.get('openness', 0.9)} |
| **Conscientiousness** | {ocean.get('conscientiousness', 0.95)} |
| **Extraversion** | {ocean.get('extraversion', 0.6)} |
| **Agreeableness** | {ocean.get('agreeableness', 0.8)} |
| **Neuroticism** | {ocean.get('neuroticism', 0.1)} |

*Formula*: `{ocean.get('formula', 'O.C.E.A.N. = sum(w_i * P_i) / sum(w_i)')}`

---

### 🎙️ VOCAL WEIGHTS & SPEECH ANCHORS
- **Timbre**: {vocal_p.get('timbre', 'Crisp, resonant')}
- **Pacing**: {vocal_p.get('pacing', 'Measured')}
- **Speech Anchors**: {', '.join(anchors) if anchors else 'Aegis, Sovereign, Telemetry'}
- **Stability**: {vocal_w.get('stability', 0.85)} | **Similarity Boost**: {vocal_w.get('similarity_boost', 0.8)}

---

### 🚫 NEGATIVE PROMPTING
{neg_md}

---

### ⚔️ EXP & LEVEL PROGRESSION SYSTEM
- **Rank Title**: {exp.get('rank_title', 'Knight Vanguard')}
- **Current Level**: {exp.get('level', 1)}
- **Current EXP**: {exp.get('current_exp', 0)}
- **EXP Next Level**: {exp.get('exp_to_next_level', 1000)}

---

### 🎨 8K LUXORA GOLD VISAGE PROMPT (TEXT-TO-IMAGE)
```text
{visage}
```

---
*Anchor Hash: Ω-TITAN-CHARACTER-SHEET-v10001*
"""
        try:
            ok = await push_note_async(nb_id, title, content)
            if ok:
                LOG.info(f"✓ Pushed sheet to [{nb_id}] for {kid}")
                pushed_count += 1
            else:
                LOG.warning(f"✗ Failed pushing sheet for {kid}")
                skipped_count += 1
        except Exception as e:
            LOG.error(f"Error pushing sheet for {kid}: {e}")
            skipped_count += 1

        # Rate limit pacing
        await asyncio.sleep(0.3)

    LOG.info(f"Finished: {pushed_count} character sheets successfully pushed to Google NotebookLM! (Skipped: {skipped_count})")


if __name__ == "__main__":
    asyncio.run(main())
