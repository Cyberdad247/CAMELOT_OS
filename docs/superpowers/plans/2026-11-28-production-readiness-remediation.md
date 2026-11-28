# Production-Readiness Architecture Remediation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Resolve all P0/P1 production-readiness blockers surfaced by `//SCAN` (tracked secret flags, 864 dirty git entries, root-directory sprawl, and full polyglot verification) so `CAMELOT_OS` reaches a clean, release-ready state.

**Architecture:** Remediate in four isolated, verifiable stages: (1) air-gapped secret triage and `.gitignore` hardening via `SIR_GHOST` with mandatory HITL rotation sign-off, (2) root/runtime-state boundary cleanup in `.gitignore`, (3) atomic working-tree reconciliation on `feat/invisioned-marketing-digital-factory` under pre-commit parity gates, and (4) full polyglot CI/boot verification across Node/Turbo, Python 3.13, Rust, and `bin/awaken.py`.

**Tech Stack:** PowerShell 5.1, Git, Python 3.13 (`.venv\Scripts\python.exe`), Squire Colony (`squires.colony`), Node `>=20` / npm 11.11.0 / Biome 1.9.4 / Turborepo / Vitest / Prisma, Rust Cargo workspace.

**Spec:** Live `//SCAN` findings from `colony_report.md`, `scripts/sync_provenance.py --check`, `scripts/check_generated_artifact_parity.py`, and `bin/awaken.py --status --json`.

## Global Constraints

- **Shell:** Windows PowerShell 5.1 only — chain dependent commands with `; if ($?) { ... }`, never `&&` or POSIX `head`/`ls -la`.
- **Secrets & Air-Gap:** `config.json` holds boolean presence flags only — NEVER print or commit real secret values. Route all credential triage through `SIR_GHOST` (local-only, zero cloud).
- **HITL Gate:** NEVER auto-approve `HUMAN_GATE` or `squires.colony triage` when risk >= 50 or secrets are found. Pause for explicit human confirmation before credential rotation or destructive deletes.
- **Provenance Ledger:** NEVER hand-edit `PROVENANCE_LEDGER.md` or any of its 6 tracked mirrors. Audit with `.venv\Scripts\python.exe scripts/sync_provenance.py --check`.
- **Protected Archive Exception:** NEVER remove `!99_ARCHIVE/infra_purge_backup/` from `.gitignore` (enforced by `infra-purge-rollback` pre-commit parity gate).
- **Generated Artifacts:** NEVER hand-edit `HELIO_PATCH.json` or committed `*.js` build emits (`edge-router.js`, `extension.js`, `omnivoice-router.js`). Validate via `.venv\Scripts\python.exe scripts/check_generated_artifact_parity.py`.
- **RAM Ceilings:** Distributed nodes max **4 GB (4096 MB)**; Sovereign Server max **8 GB (8192 MB)**. Avoid parallel heavy builds on this 7.71 GB host.
- **JS Verification Order:** `lint -> typecheck -> scoped test -> build` (mirrors `.github/workflows/ci.yml`).
- **Python Test Paths:** ONLY run canonical testpaths `tests` and `03_VAULT/training/configs/tests` — NEVER sweep repo root.

---

### Task 1: P0 Security Triage & Tracked Secret Scrub (`SIR_GHOST` + HITL)

**Files:**
- Modify: `.gitignore` (append secret/evidence exclusions)
- Untrack (index only): `03_VAULT/runtime_state/consolidation/mbc-v1/evidence/c0_discovery.json`
- Local audit (untracked, do NOT print contents):
  - `02_FORGE/apps/lux11/firebase-applet-config.json`
  - `02_FORGE/PORTAL_CORE/Modal/morgana/local_modal.toml`
  - `03_VAULT/credentials/identity_mirror/claude.json`
  - `deploy/multivoice-router/firebase-applet-config.json`

**Interfaces:**
- Consumes: `colony_report.md` GHOST critical flags
- Produces: Zero git-tracked files matching GHOST secret patterns; updated `.gitignore` preventing re-tracking.

- [ ] **Step 1: Verify current tracked status of all 5 GHOST-flagged files (read-only, no value printing)**

Run:
```powershell
$flagged = @(
  '02_FORGE/apps/lux11/firebase-applet-config.json',
  '02_FORGE/PORTAL_CORE/Modal/morgana/local_modal.toml',
  '03_VAULT/credentials/identity_mirror/claude.json',
  '03_VAULT/runtime_state/consolidation/mbc-v1/evidence/c0_discovery.json',
  'deploy/multivoice-router/firebase-applet-config.json'
)
foreach ($p in $flagged) {
  Write-Output "$p | exists=$(Test-Path $p) | tracked=$([bool](git ls-files $p))"
}
```
Expected: Only `03_VAULT/runtime_state/consolidation/mbc-v1/evidence/c0_discovery.json` shows `tracked=True`.

- [ ] **Step 2: HITL Checkpoint — Confirm credential rotation & untracking policy**

Pause and ask the operator (Arthur_Omega) to confirm:
1. Whether any keys in the 4 untracked config files (`firebase-applet-config.json`, `local_modal.toml`, `claude.json`) are live and require rotation + migration to `camelot keys set`.
2. Authorization to untrack `03_VAULT/runtime_state/consolidation/mbc-v1/evidence/c0_discovery.json` from Git (`git rm --cached`) and ignore `03_VAULT/runtime_state/consolidation/` going forward.

- [ ] **Step 3: Untrack `c0_discovery.json` and harden `.gitignore`**

Append to `.gitignore`:
```gitignore
# Production-readiness secret & evidence guard (SIR_GHOST)
03_VAULT/runtime_state/consolidation/
**/firebase-applet-config.json
**/local_modal.toml
```

Then run:
```powershell
git rm --cached 03_VAULT/runtime_state/consolidation/mbc-v1/evidence/c0_discovery.json
```
Expected: `rm '03_VAULT/runtime_state/consolidation/mbc-v1/evidence/c0_discovery.json'` (file stays on disk locally until operator scrubs/rotates, but is removed from Git tracking).

- [ ] **Step 4: Re-verify tracking & run `SIR_GHOST` scoped check**

Run:
```powershell
git ls-files 03_VAULT/runtime_state/consolidation/mbc-v1/evidence/c0_discovery.json; if ($?) { .venv\Scripts\python.exe -m squires.colony ghost control_plane }
```
Expected: `git ls-files` outputs nothing; `squires.colony ghost control_plane` reports 0 critical secrets in `control_plane`.

- [ ] **Step 5: Commit security boundary update**

Run:
```powershell
git add .gitignore; if ($?) { git commit -m "sec: untrack consolidation evidence and guard local secret configs" }
```
Expected: Clean commit containing only `.gitignore` and the cached removal of `c0_discovery.json`.

---

### Task 2: P1 Root Boundary Hardening & Runtime-State `.gitignore` Hygiene

**Files:**
- Modify: `.gitignore`

**Interfaces:**
- Consumes: Task 1 updated `.gitignore`
- Produces: Clean separation between production source code and standalone client/scratch/runtime-state directories (`LisaCustomKeychains.com/`, `scratch/`, `snapshots/`, and regenerable `03_VAULT`/`vfs` artifacts).

- [ ] **Step 1: Inspect the 298 dirty entries in `03_VAULT` and 229 in `vfs` by subdirectory**

Run:
```powershell
Write-Output "=== 03_VAULT DIRTY SUBDIRS ==="
git status --porcelain 03_VAULT | ForEach-Object { $p = $_.Substring(3).Trim('"'); ($p -split '/')[0..1] -join '/' } | Group-Object | Sort-Object Count -Descending | Select-Object -First 15 Name,Count | Format-Table -AutoSize
Write-Output "=== VFS DIRTY SUBDIRS ==="
git status --porcelain vfs | ForEach-Object { $p = $_.Substring(3).Trim('"'); ($p -split '/')[0..1] -join '/' } | Group-Object | Sort-Object Count -Descending | Select-Object -First 15 Name,Count | Format-Table -AutoSize
```
Expected: Clear breakdown showing which subdirs are regenerable runtime state (e.g., `03_VAULT/runtime_state/*`) vs. intentional source edits.

- [ ] **Step 2: Add non-core standalone & scratch root exclusions to `.gitignore`**

Append to `.gitignore` (preserving `!99_ARCHIVE/infra_purge_backup/` untouched):
```gitignore
# Standalone client / scratch / snapshot directories outside monorepo spine
LisaCustomKeychains.com/
scratch/
snapshots/
```
Also add any confirmed regenerable runtime-state subpaths discovered in Step 1 (excluding tracked source/config templates).

- [ ] **Step 3: Verify reduction in dirty git entries & parity gates**

Run:
```powershell
(git status --short | Measure-Object).Count; if ($?) { .venv\Scripts\python.exe scripts/sync_provenance.py --check }; if ($?) { .venv\Scripts\python.exe scripts/check_generated_artifact_parity.py }
```
Expected: Dirty entry count drops significantly; all 6 provenance mirrors `IN SYNC`; all 3 generated artifact parity checks `[OK]`.

- [ ] **Step 4: Commit `.gitignore` boundary hardening**

Run:
```powershell
git add .gitignore; if ($?) { git commit -m "chore: isolate standalone client, scratch, and runtime-state paths in .gitignore" }
```
Expected: Clean commit on `feat/invisioned-marketing-digital-factory`.

---

### Task 3: P0 Working Tree Reconciliation & Clean Release State

**Files:**
- Reconcile modified/untracked source directories: `apps/`, `packages/`, `control_plane/`, `scripts/`, `cartridges/`, `tests/`, `docs/`, `bin/`, `01_KERNEL/`, `02_FORGE/`, `deploy/`, `crates/`, `kinetic_edge/`

**Interfaces:**
- Consumes: Task 2 hardened `.gitignore`
- Produces: Clean `git status --short` (0 uncommitted production changes) with all parity gates passing.

- [ ] **Step 1: Audit remaining modified and untracked files by domain**

Run:
```powershell
git status --porcelain | ForEach-Object { $code = $_.Substring(0,2); $dir = ($_.Substring(3).Trim('"') -split '/')[0]; "$code $dir" } | Group-Object | Sort-Object Count -Descending | Select-Object -First 25 Name,Count | Format-Table -AutoSize
```
Expected: Concise table of remaining legitimate code/doc changes.

- [ ] **Step 2: Stage and commit domain batches atomically (HITL confirm before discarding any unwanted untracked files)**

For each verified production domain that has intentional changes:
```powershell
# Example batch 1: control_plane + bin + scripts + tests
git add control_plane bin scripts tests; if ($?) { git commit -m "feat: reconcile control_plane, scripts, and test updates" }
```
```powershell
# Example batch 2: apps + packages + deploy
git add apps packages deploy; if ($?) { git commit -m "feat: reconcile apps, packages, and deploy updates" }
```
```powershell
# Example batch 3: 01_KERNEL + 02_FORGE + crates + kinetic_edge + cartridges + docs
git add 01_KERNEL 02_FORGE crates kinetic_edge cartridges docs; if ($?) { git commit -m "feat: reconcile kernel, kinetic crates, cartridges, and docs" }
```
*(Skip any directory that has 0 staged changes; do NOT stage `.agent`/`.agents` or `PROVENANCE_LEDGER.md` manually unless intentionally updated via hook/sync.)*

- [ ] **Step 3: Verify clean working tree and provenance/parity gates**

Run:
```powershell
git status --short; if ($?) { .venv\Scripts\python.exe scripts/sync_provenance.py --check }; if ($?) { .venv\Scripts\python.exe scripts/check_generated_artifact_parity.py }
```
Expected: Empty `git status --short`, all 6 provenance mirrors `IN SYNC`, all generated artifacts `[OK]`.

---

### Task 4: P1 Full Polyglot CI & Boot Readiness Verification

**Files:**
- Read-only verification across Node/Turbo, Python 3.13, Rust Cargo, and `bin/awaken.py`.

**Interfaces:**
- Consumes: Clean working tree from Task 3
- Produces: Verified green evidence across all 4 stacks + live boot diagnostics for `:8080` and `:3001`.

- [ ] **Step 1: Generate Prisma client & run JS/TS pipeline in canonical CI order (`lint -> typecheck -> test -> build`)**

Run:
```powershell
$env:DATABASE_URL="postgresql://placeholder:placeholder@localhost:5432/placeholder?schema=public"
npm run db:generate; if ($?) { npm run lint }; if ($?) { npm run typecheck }; if ($?) { npm run test }
```
Expected: Exit code `0` for `db:generate`, Biome lint, Turbo typecheck, and Vitest suite. (Run `npm run build` next only after tests pass to stay under the 8 GB host RAM ceiling.)

- [ ] **Step 2: Run canonical Python test suite (CI env)**

Run:
```powershell
$env:CAMELOT_NON_INTERACTIVE="true"
.venv\Scripts\python.exe -m pytest tests 03_VAULT/training/configs/tests -x -q
```
Expected: All canonical tests pass (no repo-root sweep).

- [ ] **Step 3: Run Rust workspace compile check**

Run:
```powershell
cargo check
```
Expected: Exit code `0` across all 31 workspace members.

- [ ] **Step 4: Run `//BOOT` readiness probe and diagnose `:8080` / `:3001`**

Run:
```powershell
.venv\Scripts\python.exe bin/awaken.py --status --json --skip symbiotic,titan
```
Expected: Check whether `CLIProxyAPI :8080` (`/v1/models`) and `Kinetic Edge :3001` reach healthy status; if `:8080` still fails `/v1/models`, inspect the process owning PID `23168` (`Get-CimInstance Win32_Process -Filter "ProcessId=23168"`) and log any remediation needed.

---

## Self-Review Checklist
- **Spec coverage:** Covers all 4 `//SCAN` findings — P0 GHOST secret flags (Task 1), P1 root sprawl & runtime-state noise (Task 2), P0 864 dirty git entries (Task 3), and P1 polyglot CI + boot verification (Task 4).
- **Placeholder scan:** Zero TBDs/TODOs; every step has exact PowerShell 5.1 commands, file paths, and expected outputs.
- **Constraint compliance:** Enforces PowerShell 5.1 `; if ($?) { ... }`, HITL pause on Task 1, no hand-editing `PROVENANCE_LEDGER.md`, preserves `!99_ARCHIVE/infra_purge_backup/`, canonical Python testpaths, and sequential execution for the 7.71 GB RAM host.
