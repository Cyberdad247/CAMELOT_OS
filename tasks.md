# CAMELOT OS Review Remediation Tasks

**Compiler:** Anya Gate / Prompt Engineering Cartridge  
**Date:** 2026-05-14

## P0 - Command Surface

- [x] Restore `camelot` and `Camelot-OS` entrypoints to `control_plane.camelot_cli:main`.
- [x] Keep `ks` and `knight-session` pointed at `bin.knight_session:main`.
- [x] Decide whether `ai` should stay with the knight wrapper or control plane; prefer no regression for existing Camelot control-plane commands.
- [x] Verify `camelot --json ledger status`.
- [x] Verify `ks --list`.

## P0 - Ledger Safety

- [x] Change `ForensicEngine.log_check()` to append JSONL runtime events to `03_VAULT/runtime_state/forensic_checks.jsonl`.
- [x] Stop passive forensic checks from writing to `PROVENANCE_LEDGER.md`.
- [x] Reconcile provenance mirrors after the write-path fix.
- [x] Verify `mirrors_aligned: true`.

## P0 - Support Mutation Auth

- [x] Add `X-Camelot-Operator-Token` validation in `scripts/serve_anya_dashboard.py`.
- [x] Require `CAMELOT_DASHBOARD_OPERATOR_TOKEN` for support activate/revoke and node registration.
- [x] Return `403` when mutation is attempted without a configured token or with a bad token.
- [x] Update dashboard client to send the token only when provided by local operator environment/session storage.

## P1 - Vox Fallback

- [x] Wrap Kitten/Redis cache lookup in `VoxService.synthesize()`.
- [x] Ignore malformed cache hits and continue fallback.
- [x] Verify the fallback path with a forced failing Kitten import/cache call.

## P1 - Regression Verification

- [x] Run Python compile checks for touched Python files.
- [x] Run Anya Dashboard `npm run verify`.
- [x] Run CLI smoke checks for `camelot`, `ks`, and `knight-session`.
- [x] Record remaining known risks, especially deleted Kinetic Edge MCP source, without broad cleanup.

## P1 - Architecture Source Of Truth

- [x] Rebuild root `entiremap.md` from live runtime surfaces.
- [x] Sync `docs/SEPTEM_REGNA/L7_ETHEREAL/entiremap.md` to the root map.
- [x] Replace broken manifest mirrors with source-of-truth redirect docs.
- [x] Mark historical architecture docs as historical where they still contain stale path references.
- [x] Add a repo-local architecture doc validator and pytest check.

## P0 - OmniVoice Integration
**Date:** 2026-06-07
**Objective:** Bridge Sir Sonus and VoxService to the Edge PWA WebRTC interface.

- [x] **Phase 1: Audio Ingestion & VAD Extraction**
  - [x] Modify `omnivoice-router.ts` to persist `utteranceBuffer` (PCM frames) to an ephemeral `.wav` file in `03_VAULT/runtime_state/audio/`.
  - [x] Update `vad_utterance` queue event to include the `file_path`.
- [x] **Phase 2: Runic STT & Cognitive Routing**
  - [x] Expand `control_plane/worker.py` to route `vad_utterance` tasks to Sir Sonus.
  - [x] Implement `faster_whisper` STT in Sir Sonus to transcribe the `.wav` file.
  - [x] Inject the transcript into the `L1_REDIS` hydration manager for `sir_boris`.
- [x] **Phase 3: TTS Synthesis**
  - [x] Intercept cognitive response via `//vocal` rune.
  - [x] Route text to `01_KERNEL/senses/audio/vox_service.py` for synthesis.
- [x] **Phase 4: WebRTC Audio Egestion**
  - [x] Bind `vox_service` output to Kitten TTS (`:8300`) or WebRTC `answer` channel.
  - [x] Broadcast PCM stream back to Edge PWA.

## P0 - v10002-CYBERTRONIA Bare-Metal Scalability Swarm DAG
**Date:** 2026-12-08
**Blueprint:** `docs/architecture/V10002_SCALABILITY_IMPLEMENTATION_BLUEPRINT.md`
**Law:** No-Docker Bare-Metal · Law 03 (Node ≤ 4,096 MB | Server ≤ 8,192 MB)

- [x] **Wave 0 — Contracts:** Forge `V10002_SCALABILITY_IMPLEMENTATION_BLUEPRINT.md`, update `tasks.md`, and add Section 4 to `docs/verification.md`.
- [x] **Wave 1A (Squire Formica):** Add `SquirePageKeeper.can_admit(priority, max_concurrency)` 3-tier RAM admission gate + unit tests (`squires/pagekeeper.py`, `tests/test_squire_pagekeeper.py`).
- [x] **Wave 1B (Squire Castor):** Implement zero-daemon SQLite WAL atomic job queue (`control_plane/infra/sqlite_queue.py`, `tests/test_sqlite_queue.py`).
- [x] **Wave 1C (Squire Arachne):** Add FTS5 BM25 + `sqlite-vec` Reciprocal Rank Fusion `hybrid_search()` to `control_plane/infra/memcastle.py` + unit tests (`tests/test_memcastle.py`).
- [x] **Wave 2 — Integration:** Wire `PageKeeper.can_admit()` into `control_plane/worker.py` and `control_plane/infra/cognitive_service.py` (`/forage` HTTP `503 Retry-After: 15` under `>=90%` RAM).
- [x] **Wave 3 — Sentinel Gate:** Run full pytest sweep + Lockbox 12/12 + Probes 4/4 + Doc-Check 4/4 + `camelot_cli ledger update/reconcile` + `git commit` + `git push`.
