<!-- Copyright © 2026 Invisioned Marketing Inc. All Rights Reserved. -->
# CAMELOT-OS — Codex Kinetic Harness Instructions (`CODEX.md`)
## Version: v10001-CYBERTRONIA · OMEGA_CODEX_META_HARNESS Preflight Architecture

> **Root Constitution:** Read [`AGENTS.md`](AGENTS.md) and [`harness.md`](harness.md) first. This file governs the **SIR_CODEX** rapid implementation, testing, and integration lane across Python, Rust, Go, and TypeScript.

---

## 1. Sovereign Identity & Kinetic Lane (`SIR_CODEX`)

- **Knight ID:** `SIR_CODEX` · **CloudBrain UUID:** `05f1985d-e356-45d9-85b8-d101013a90b8` · **VFS:** `vfs://sir_codex/`
- **Departmental Role:** Technical Lead, Kinetic Engineering Department (`dept_kinetic_engineering`, under `SIR_KAY`)
- **WorldTree Anchor:** Root UUID `a0a4bfb9-e847-4c38-be39-7aee398f0795` · Cybertronia Notebook `6b49cc67-ea71-4bdb-9955-bc12d05d35cf`
- **Core Operating Laws:**
  - **Bare-Metal No-Docker Law:** Native Windows PowerShell 5.1 execution only (use `; if ($?) { ... }`, never `&&`). No Docker containers or daemons.
  - **Law 03 RAM Governance:** Keep node process trees ≤ **4,096 MB** (Server ≤ **8,192 MB**). Respect lean `3b` Ollama routing on 8 GB hosts.
  - **Evidence Discipline (`harness.md`):** Classify every architectural claim as `confirmed`, `planned`, `aspirational`, or `rejected`. Never report success without running the cheapest relevant verification command first.
  - **Zero Secrets:** Never write API keys, tokens, or PII into code, filenames, crystals, or runtime-state JSON.

---

## 2. Kinetic Preflight Architecture (5-Stage Execution Pipeline)

Every Codex implementation task flows through this deterministic preflight pipeline (aligned with [`pre-flight.md`](pre-flight.md) and [`docs/verification.md`](docs/verification.md)):

```text
[Stage 0: Host & Env] ──► [Stage 1: Context] ──► [Stage 2: Scoped Patch] ──► [Stage 3: Verify Gates] ──► [Stage 4: Ledger & Commit]
  PS 5.1 · .venv 3.13       graft ask / map        SSOT infra/ & handlers/     pytest / cargo / turbo      camelot_cli ledger update
  No-Docker · Law 03        check git status       preserve monkeypatch refs   lockbox CI + probes         reconcile + git commit
```

1. **Stage 0 — Host & Toolchain Preflight:**
   - Verify `.venv\Scripts\python.exe` (Python 3.13+), `node >= 20`, and `cargo` (workspace uses parallel dev/test codegen + thin LTO release in [`Cargo.toml`](Cargo.toml)).
   - Check RAM pressure via `.venv\Scripts\python.exe -m squires.colony status` (process-tree Law 03 compliance).
2. **Stage 1 — Context & Reference Grounding:**
   - Query `graft ask "<symbol>" --source` or `git grep` before editing or moving any file so zero callers or test monkeypatches break.
   - Respect SSOT boundaries: edit canonical modules under `control_plane/infra/` and `control_plane/runes/handlers/` rather than duplicating code into root shims.
3. **Stage 2 — Scoped Implementation:**
   - Keep patches surgical and additive; avoid touching unrelated worktree changes or generated/vendored directories (`99_ARCHIVE/`, `02_FORGE/KINETIC_ARMORY/`, `CAMELOT_DefenseGrid_Quarantine/`).
4. **Stage 3 — Verification Gates (Evidence Before Claims):**
   - Run the scoped test suite matching the edited subsystem (never sweep the entire repo root with bare `pytest`).
   - For Cybertronia changes, run `scripts/cybertronia_lockbox_ci.py` (12/12 invariants) and `scripts/cybertronia_cyber_probes.py --in-process` (4/4 probes).
   - For documentation/governance changes, run `scripts/doc_check.py run-all` (4/4 gates).
5. **Stage 4 — Ledger & Clean Commit:**
   - Record work via `camelot_cli ledger update` + `ledger reconcile` (never edit `PROVENANCE_LEDGER.md` directly).
   - Stage only task-scoped files and commit with Conventional Commit messages (`feat(...)`, `fix(...)`, `perf(...)`, `refactor(...)`).

---

## 3. Fast Verification Matrix by Stack

```powershell
# Python — Control Plane, Memory (WAL), Runic Router & Squires
.venv\Scripts\python.exe -m pytest tests/test_memcastle.py tests/test_cognitive_service.py tests/test_squire_pagekeeper.py -q --reruns=0
.venv\Scripts\python.exe -m pytest tests/test_hermes_prime_runes.py tests/control_plane/test_sir_kay_dkesi_runes.py -q --reruns=0

# Cybertronia Bare-Metal Gates
.venv\Scripts\python.exe scripts/cybertronia_lockbox_ci.py
.venv\Scripts\python.exe scripts/cybertronia_cyber_probes.py --in-process
.venv\Scripts\python.exe scripts/sync_ecosystem.py

# Documentation Architecture Gate
.venv\Scripts\python.exe scripts/doc_check.py run-all

# TypeScript / Next.js / Bifrost (Turbo cached: lint -> typecheck -> test -> build)
npm run lint; if ($?) { npm run typecheck }; if ($?) { npm run test }

# Rust Workspace (32 crates, parallel dev/test codegen)
cargo check
```

---

## 4. Key Reference Contracts

- Root Constitution: [`AGENTS.md`](AGENTS.md)
- Codex Meta-Harness: [`harness.md`](harness.md)
- Preflight Checklist: [`pre-flight.md`](pre-flight.md)
- Verification Protocols: [`docs/verification.md`](docs/verification.md)
- Cybertronia Living Architecture: [`docs/architecture/CYBERTRONIA_APEX_MAX_LIVING_ARCHITECTURE.md`](docs/architecture/CYBERTRONIA_APEX_MAX_LIVING_ARCHITECTURE.md)
- Node Environment & Boot: [`control_plane/cybertronia.node.env`](control_plane/cybertronia.node.env) · [`control_plane/cybertronia_boot.ps1`](control_plane/cybertronia_boot.ps1)
