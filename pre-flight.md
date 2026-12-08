---
context: "Camelot-OS Bio-Kinetic Swarm & Cybertronia Bare-Metal Ignition"
version: "v10001-CYBERTRONIA"
status: "GROUNDED — every item below maps to a real file, tool, or command in this repo"
---
# 🚀 PRE-FLIGHT SWARM IGNITION CHECKLIST

**[PRIME DIRECTIVE]**: Do not dispatch `//SWARM` or `//FORGE` until the MCP pipelines and Skill Matrices below are verified. Every checkbox names something that actually exists — if a check fails, fix the real system, don't skip the box.

### 1. MCP Gateway Validation
- [ ] **mcp_conductor**: wired in `.claude/settings.json` (`python -m control_plane.mcp_conductor`). Verify the module imports cleanly before trusting dispatch.
- [ ] **Filesystem / Shell**: Claude Code native Read/Write/Edit/Bash tools active (no separate MCP needed — these are built in).
- [ ] **Web grounding**: Claude Code native WebFetch/WebSearch + Context7 docs MCP available for zero-day documentation pulls.
- [ ] **Runic Router**: `python -m control_plane.runic_router --rune FORGE|SWARM` responds (kinetic + colony dispatch paths).

### 2. Skill Matrix Synchronization
> Live skill registries: `.claude/skills/` (41 skills) and `.agents/skills/` (23 skills), synchronized into `vfs/skills.md` via `python scripts/sync_skills_markdown.py`. Fictional names from earlier drafts map to these real skills:
- [ ] **`source-driven-development`** — replaces "last30days-skill". Grounds every new library/dependency in current official docs (pair with Context7). Protects against stale-knowledge hallucination.
- [ ] **`using-git-worktrees`** — replaces "shadow-workspace-skill". All kinetic coding happens in isolated worktrees / shadow branches (already a Titanium Law in the SIR_BORIS agent definition).
- [ ] **`doubt-driven-development` + `verification-before-completion`** — adversarial review and evidence-before-claims gates loaded.
- [ ] **`dispatching-parallel-agents` + `subagent-driven-development`** — swarm fan-out patterns loaded.

### 3. Bio-Kinetic Swarm Readiness
- [ ] **SIR_BORIS (Orchestrator)**: `.claude/agents/sir-boris.md` synced to v4.0-FABLE (source of truth: `docs/protocols/boris-fable-bootstrap.md`). DAG/Crucible conductor ready.
- [ ] **SIR_SENTINEL (Iron Gate)**: `.claude/agents/sir-sentinel.md` + `sentinel_asm.py` scanner ready. Zero-trust diff audit before merge.
- [ ] **Cartridge sandbox**: signed-manifest enforcement in STRICT mode (sig→deny→HITL→allow→budget). Unsigned cartridges do not execute.
- [ ] **Boot state**: `//boot` (15-phase `bin/awaken.py`) green. Known intentional WARNs: Local LT Memory :8200 (needs `MODAL_ENDPOINT`); watch for CIM outage / Octavian WARN gotchas.

### 4. Cybertronia Bare-Metal & WorldTree Gate (No-Docker Law)
- [ ] **No-Docker Law & Law 03 RAM Ceiling**: Native bare-metal execution only (no Docker daemon). Verify process-tree compliance (Node ≤ 4,096 MB / Server ≤ 8,192 MB) via `python -m squires.colony status` and `SquirePageKeeper.audit()`.
- [ ] **Cybertronia Node Env & Boot**: `control_plane/cybertronia.node.env` present; boot via `control_plane/cybertronia_boot.ps1` or `bin/awaken.py`.
- [ ] **WorldTree Cloudbrain Tether**: `camelot-cloudbrain` MCP healthy (`cloudbrain_status`), anchored to WorldTree Root `a0a4bfb9-e847-4c38-be39-7aee398f0795` and Cybertronia Notebook `6b49cc67-ea71-4bdb-9955-bc12d05d35cf`.
- [ ] **MemCastle WAL & Threaded Cognitive Service**: `PRAGMA journal_mode=WAL` + `ThreadingHTTPServer` active (`pytest tests/test_memcastle.py tests/test_cognitive_service.py`).
- [ ] **Cartridge Registry**: 17 Web5 Department Cartridges synced at `03_VAULT/runtime_state/open_notebook/cartridges/LIVING_17_CARTRIDGES_LIVE_REGISTRY.json`.

**[IGNITION_COMMAND]** (the real one — there is no `//TRANSCEND`):
```powershell
cd C:\Users\vizio\CAMELOT_OS
$env:PYTHONIOENCODING="utf-8"; .venv\Scripts\python.exe -X utf8 bin\awaken.py
```
Then dispatch via `/swarm` or `/forge` with SIR_BORIS as conductor.
