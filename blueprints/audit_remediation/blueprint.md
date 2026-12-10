# Audit remediation bootstrap

Status: source contract; execution status lives in separate receipts.

## Objective and acceptance

Resolve audit findings A1 (unauthenticated Bifrost ingress), A2 (fixture-based
approvals), A3 (quality gate regression), A4 (dependency audit coverage),
A5 (volatile state churn), and A6 (documentation drift).

Acceptance requires authenticated legitimate command flows, real manifest-bound
evidence, zero Biome errors, at most 460 Ruff diagnostics in control_plane/ and
tests/ with zero F821, and passing required verification on the final candidate.
Passing source validation is not proof of remediation completion.

## Trust and resource boundaries

- Reuse cockpit session authentication. Browser tickets are short-lived,
  single-use, and origin-bound. Long-lived credentials never enter URLs or
  browser bundles. Native clients authenticate through headers.
- Only trusted server-side producers register manifests and approval evidence.
  Public evidence ingestion, fixture receipts, and URI prefixes confer no
  execution authority. Absent, stale, failed, mismatched, or replayed evidence
  must fail closed.
- Preserve existing workspace edits. Baseline metadata and original diff are
  in data/audit_remediation/2026-12-09; task-local original bytes/hashes bind
  each changed path. Reinspect external edits before replacing any file.
- One operation per executor; each node is limited to 4096 MB, central server
  to 8192 MB. Compiler heap limits alone do not prove total process-tree RSS.
  Verify the runtime envelope before dispatching a cartridge.
- No deployments, merges, history rewrite, bulk deletion, generated-artifact
  hand edits, ledger hand edits, or automatic HUMAN_GATE approvals.

## Artifact authority

This directory is the human-reviewed source bundle. forge.json declares the
existing Forge Law verification operations; tasks.md describes remediation
dependencies, including manual checks unsupported by the argv policy.
Do not widen the policy or hide commands behind an allowed wrapper.

Freeze blueprint.md, tasks.md, verification.md, and forge.json together. A
source change creates a new hash-bound revision. Runtime status, logs, and
results must be separate from these frozen files. The existing mission layout
retains its own JSON artifacts and SHA256 receipts; mission flows do not write
global governance documents.

Use the existing Forge Law validator and executor. Its rollback covers its
recorded write_file operations, not arbitrary subprocess side effects. Its
executor is sequential; task-level resume is not promised. Revalidate inputs
before rerunning a bounded task. Cartridge execution requires an authentic
Iron Gate grant for the exact digest and target; source validation needs none.

## Requirement mapping

| Finding | Task | Verification |
|---|---|---|
| A1 | S1 | HTTP and WS authentication, ticket replay/origin, legitimate client |
| A2 | S2 | Missing/stale/mismatched evidence, fixture denial, valid manifest |
| A3 | Q1 | Biome 0; Ruff <=460 and F821=0; typecheck, tests, builds |
| A4 | C1 | Project dependency resolution, scanner errors, exception expiry |
| A5 | H1 | Bounded volatile logs, outbox preservation, legacy readability |
| A6 | D1 | Manifest versions and runnable command references |
