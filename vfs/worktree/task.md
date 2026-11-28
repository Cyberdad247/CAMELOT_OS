# MULTI-PERSONA VOICE ROUTER & SIR HERMES INTEGRATION — TASK DAG
@ctx|camelot-os.dev/ukg/v10001/tasks @typ|Task_DAG id|Ω_TASKS_MULTIVOICE_HERMES_V1

---

## 🎯 Phased Execution DAG

- [x] **Phase 1: Architecture Forensics & Cross-Branch Discovery**
  - [x] Survey `multivoice-remote/main` (VOICE-001 to VOICE-005 security gates).
  - [x] Survey `multivoice-remote/feature/bifrost-bridge-implementation` (GenesisTerminal, Distiller Prime).
  - [x] Survey `multivoice-remote/feat/multivoice-router` (OmniRoute, FreeLLM gateway, MagSafe ambient).
  - [x] Survey active `packages/multivoice-router` and `apps/camelot-vps-hub/src/components/HermesDashboard.tsx`.

- [x] **Phase 2: Sir Hermes Wrapper & Dashboard Integration**
  - [x] Port `HermesDashboard.tsx` into `packages/multivoice-router/src/components/HermesDashboard.tsx`.
  - [x] Register `hermes` as the Apex Sovereign Persona in `packages/multivoice-router/src/constants/personas.ts`.
  - [x] Mount the `'hermes'` tab into `packages/multivoice-router/src/App.tsx` alongside Live Transcript, Sources, NotebookLM, and FastMCP.
  - [x] Fix `tsconfig.json` scoping (`include: ["src"]`) to eliminate compiler Out-Of-Memory exceptions.
  - [x] Validate TypeScript compilation with 0 errors via `tsc --noEmit`.

- [x] **Phase 3: Workspace Contract Materialization (`vfs/worktree/`)**
  - [x] Materialize `vfs/worktree/blueprint.md` (unified cross-branch architecture).
  - [x] Materialize `vfs/worktree/task.md` (this DAG tracker).
  - [x] Materialize `vfs/worktree/tasks.md` (isomorphic mirror).
  - [x] Materialize `vfs/worktree/verification.md` (evidence assertions & WebMCP checks).
  - [x] Materialize `vfs/worktree/harness.md` (execution contract & safety envelopes).

- [x] **Phase 4: Multi-Suite Production Testing & Verification**
  - [x] Run Vitest on `packages/multivoice-router/src/voice/omnivoice-router.test.ts` (9/9 PASS).
  - [x] Run PWA TypeScript typecheck (`tsc --noEmit`, 100% PASS).
  - [x] Run HTMX Server WebGPU unit test suite (22/22 PASS).
  - [x] Run Doc-Check gates (`scripts/doc_check.py`, 4/4 PASS).

- [x] **Phase 5: Provenance Inscription & Mirror Re-Alignment**
  - [x] Inscribe Milestone 1953 in `PROVENANCE_LEDGER.md`.
  - [x] Chain Entry 653 in `03_VAULT/Missions/verification_ledger.jsonl`.
  - [x] Synchronize all 6 mirrors via `python scripts/sync_provenance.py` and verify parity (`--check`).
