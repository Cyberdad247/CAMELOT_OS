---
name: icm-architect
description: "0-MB folder-based multi-agent workflow skill assimilated from Cyberdad247/RayCodes_icm-architect (arXiv:2603.16021). Replaces heavy Python agent frameworks with numbered folders (01_, 02_, 03_), Markdown state files, Quote Fact-Checking, SIR_GHOST sanitization, and Anya/Plannotator HITL gates under Global Law 3."
---

# ICM Architect — 0-MB Folder-Based Multi-Agent Workflows (Camelot-OS)

## Core Principle (Global Law 3 — `<= 4 GB` Node Cap)
Never spin up heavy multi-agent Python runtimes (CrewAI/AutoGen) when a sequential numbered folder pipeline (`01_intake/`, `02_synthesis/`, `03_verified/`) with plain Markdown state files achieves the same result at **~0 MB orchestration RAM**.

## Mandatory Camelot-OS Invariants
1. **Bifrost 11-Leg Routing (No Hardcoded Ollama):** Route stage inference through the unified **Bifrost Matrix** (`Strata :8085` → `vLLM :8000` → `Atlas :8090` → `CLIProxy :8080`).
2. **Inter-Stage `SIR_GHOST` + Sanitization:** Every Markdown handoff between folders MUST pass `sanitize_untrusted_web()` and `SIR_GHOST` raw-secret blocking.
3. **Instant HITL Checkpoints (`ANYA_HUMAN_GATE` / Plannotator):** Pause between stages so a human operator can inspect/edit Markdown directly (or review in Excalibur `/api/plannotator/inbox`).
4. **Quote Fact-Checking:** Every research dossier extracted by **Lady Apis** runs `verify_dossier_claims()` in `control_plane/infra/research_agency_bridge.py` to verify snippets against exact fetched source paragraphs before **Lady Mnemosyne** routes them to 60 WorldTree notebooks.
5. **SHA-256 Stage Resumability:** Use `python -m control_plane.infra.icm_folder_runner --workspace <dir>` to execute numbered stages idempotently with SHA-256 receipts.
