<!-- Copyright © 2026 Invisioned Marketing Inc. All Rights Reserved. -->
# CAMELOT-OS — Claude Code Harness Instructions (`CLAUDE.md`)
## Version: v10001-CYBERTRONIA · Bare-Metal Preflight Architecture

> **Root Constitution:** Read [`AGENTS.md`](AGENTS.md) first. This file specializes Claude Code execution, preflight gating, and multi-agent swarm orchestration without overriding `AGENTS.md`, HITL Iron Gate rules, or Global Laws.

---

## 1. Sovereign Role & Harness Lane

- **Harness:** Claude Code CLI / IDE (`SIR_BORIS` Crucible Conductor · `ANYA` Default Egress Router · `MERLIN_OMEGA` System 2)
- **Skill Registry:** `.claude/skills/` (41 skills) + `.agents/skills/` (23 skills), synced into [`vfs/skills.md`](vfs/skills.md) via `python scripts/sync_skills_markdown.py`
- **WorldTree Anchor:** Root UUID `a0a4bfb9-e847-4c38-be39-7aee398f0795` · Cybertronia Notebook `6b49cc67-ea71-4bdb-9955-bc12d05d35cf`
- **Hard Laws:**
  - **No-Docker Law:** Strictly native bare-metal execution on Windows (`PowerShell 5.1`). Do not introduce Docker daemons or container stacks.
  - **No-Python / Native Pentad + Vulkan Law (Global Law 6):** Strict **0 new `.py` files repo-wide** (no LOC exception). All project languages and new runtime systems MUST use the **Native Pentad** (**C++20, Rust, Zig, Go, Mojo**) + **Vulkan 1.4 (WGSL/GLSL/SPIR-V)** for GPU compute, or non-Python alternatives (**TypeScript, PowerShell/sh, WASM**) for glue/UI/scripting. Legacy Python (`control_plane/`, `.venv\Scripts\python.exe`) is frozen solely for migration/deletion; enforced by `crates/camelot-lang-gate`.
  - **Law 03 RAM Governance:** Node process tree ≤ **4,096 MB** · Sovereign Server ≤ **8,192 MB**. On ≤ 8 GB hosts, `control_plane/worker.py` auto-downshifts Ollama to `3b` models (`qwen2.5-coder:3b` / `qwen2.5:3b`).
  - **Zero Secrets & HITL Gate:** Never store plaintext credentials; pause for explicit `y/N` whenever risk score ≥ 50 or secrets are detected.
  - **Provenance Ledger:** Never edit `PROVENANCE_LEDGER.md` manually—always use `python -m control_plane.camelot_cli ledger update` + `ledger reconcile`.

---

## 2. Preflight Architecture (5-Stage Deterministic Gate)

Before dispatching `//FORGE`, `//SWARM`, or architectural refactors, execute the preflight sequence (mirrors [`pre-flight.md`](pre-flight.md)):

| Stage | Gate | Command / Check | Pass Criteria |
| :--- | :--- | :--- | :--- |
| **0. Bare-Metal & RAM** | Law 03 process-tree audit (No-Docker) | `.venv\Scripts\python.exe -m squires.colony status` | `Node Compliance: PASS` (tree ≤ 4,096 MB) |
| **1. Context Graph** | Query Graft before grepping source | `graft map` / `graft ask "<q>" --source` | Respects `.graftignore` (degrades gracefully on host RAM pressure) |
| **2. Router & MCP** | Runic dispatch + Cloudbrain MCP | `.venv\Scripts\python.exe -m control_plane.runic_router --detect "//SWARM <task>"` | JSON route emitted; `cloudbrain_status` healthy |
| **3. Skills & Sandbox** | Verify skill index & signed cartridges | `python scripts/doc_check.py run-all` | **4/4** Doc-Check gates PASS |
| **4. Verification & Sync** | Scoped tests + ledger mirror alignment | Scoped `pytest` + `camelot_cli ledger reconcile` | 0 regressions; `mirrors_aligned: true` |

---

## 3. Canonical Architecture Map (Post-Modularization)

| Subsystem | Canonical Path(s) | Notes |
| :--- | :--- | :--- |
| **Runic Router Facade** | [`control_plane/runes/runic_router.py`](control_plane/runes/runic_router.py) | 809-line core facade (`route_rune`, `parse_rune`, `_HANDLERS`) |
| **Modular Rune Handlers** | `control_plane/runes/{aliases.py,router_cli.py,registry.py}` & `control_plane/runes/handlers/{core_rune,forge_swarm,ops_governance,factory,mobile_edge,reya}_handlers.py` | Domain-isolated handlers using `get_camelot_home()` |
| **Control Plane & Worker** | [`control_plane/main.py`](control_plane/main.py), [`control_plane/worker.py`](control_plane/worker.py) | Pooled `httpx.AsyncClient`, bounded `message_log`, byte-offset queue cursor + `--parallel` watch |
| **Tier-2 Memory & Cognitive** | [`control_plane/infra/memcastle.py`](control_plane/infra/memcastle.py), [`control_plane/infra/cognitive_service.py`](control_plane/infra/cognitive_service.py) | SQLite WAL (`busy_timeout=5000`), `ThreadingHTTPServer`; root `control_plane/{memcastle,memcastle_sync,cognitive_service}.py` are SSOT shims |
| **Squire Colony & RAM** | [`squires/pagekeeper.py`](squires/pagekeeper.py), [`squires/scan.py`](squires/scan.py) | Process-tree Law 03 audit + scoped child trimming; SQLite WAL scan cache |
| **Cybertronia Blueprint** | [`docs/architecture/CYBERTRONIA_APEX_MAX_LIVING_ARCHITECTURE.md`](docs/architecture/CYBERTRONIA_APEX_MAX_LIVING_ARCHITECTURE.md) | 17 Web5 Cartridges under `03_VAULT/runtime_state/open_notebook/cartridges/` |

---

## 4. Standard Verification Commands (PowerShell 5.1)

```powershell
# Control plane + MemCastle WAL + Threaded Cognitive Service
.venv\Scripts\python.exe -m pytest tests/test_memcastle.py tests/test_memcastle_sync.py tests/test_cognitive_service.py tests/test_cognitive_mcp.py -q

# PageKeeper + Colony CLI + Doc-Check Gate
.venv\Scripts\python.exe -m pytest tests/test_squire_pagekeeper.py tests/test_squires_colony_cli.py tests/test_doc_check.py -q
.venv\Scripts\python.exe scripts/doc_check.py run-all

# Cybertronia Lockbox CI + In-Process Probes
.venv\Scripts\python.exe scripts/cybertronia_lockbox_ci.py
.venv\Scripts\python.exe scripts/cybertronia_cyber_probes.py --in-process

# Provenance Ledger Update & Mirror Sync (never edit PROVENANCE_LEDGER.md directly)
.venv\Scripts\python.exe -m control_plane.camelot_cli ledger update --title "<title>" --actor "SIR_BORIS" --tag "<TAG>" --scope "<files>" --verification "<evidence>"
.venv\Scripts\python.exe -m control_plane.camelot_cli ledger reconcile
```
