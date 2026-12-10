# Audit remediation verification contract

This file defines procedures, not a success claim. Record observed outcomes in
data/audit_remediation/2026-12-09 and the established mission/run receipt surface.
Keep source validation, software verification, and operator approval distinct.

## Receipt requirements

Each result identifies task, candidate revision, relevant input hashes, command
argv, cwd, tool versions, UTC start/end, exit status, and sanitized log reference.
Statuses: PASS, FAIL, BLOCKED, NOT_RUN. Missing evidence is never PASS. Recheck
hashes before accepting results after concurrent edits; rerun affected checks.
Never place credential values or raw private runtime payloads in receipts.

## Ordered checks

1. B1: validate this source with Forge Law; run tests/test_forge_law.py and
   tests/test_approval_grants.py for cycle/path/command/hash/approval rejection.
2. Q1 JavaScript: `npm run lint`, `npm run typecheck`, scoped tests, then
   `npm run build`. Run each as an independent recorded step; no shell chaining
   that masks a nonzero exit. Prisma generation uses a placeholder connection
   only when required and must not contact a real database.
3. Q1 Python: `.venv/Scripts/ruff.exe check control_plane/ tests/ --config
   pyproject.toml --output-format=json --no-cache`; require <=460 diagnostics
   and zero F821. Ruff may exit nonzero for accepted legacy debt; parse the JSON
   and record the actual count. Execution errors are BLOCKED, not accepted debt.
4. S1/S2: run Bifrost and affected PWA tests for missing/invalid identity,
   unauthorized actions, WS ticket expiration/replay/origin, legitimate native
   and browser callers, absent/failed/stale/mismatched approval receipts, fixture
   isolation, valid real manifests, and replayed approvals.
5. C1/H1: run focused dependency policy, bounded producer, legacy fallback, and
   outbox migration/backpressure tests; run native watcher tests when changed.
6. V1: canonical Python suites only (`tests` and
   `03_VAULT/training/configs/tests`), affected Rust tests, and root Node tests.
   Do not sweep vendored/root Python tests. Record unavailable dependencies.
7. V1: `sync_provenance.py --check`, `check_generated_artifact_parity.py`,
   `check_omnivoice_router_build.py`, `check_excalibur_filter_parity.py` from
   scripts/ using the local interpreter. Regenerate artifacts through their
   documented generator only when a source change requires it.
8. D1/R1: inspect final diff relative to task baselines, update operational
   references, refresh the graph after large changes, and report limits.

## Executor boundaries

forge.json contains only checks supported directly by the existing exact argv
policy. Lint, policy scans, parity scripts and provenance recording remain
explicit external verification steps. The cartridge receipt alone cannot
establish full remediation completion; every check above must have evidence.

Before source crystallization, freeze all four source files, validate the
contract and its regression tests, and record a genuine source-verification
event through existing provenance APIs. Never hand-author a production ledger
entry. Before execution, obtain the existing digest-bound Iron Gate approval
and verify the memory envelope; do not treat source verification as approval.
