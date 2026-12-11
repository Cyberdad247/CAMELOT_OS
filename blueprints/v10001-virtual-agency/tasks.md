# Tasks — Parallel Agency DAG v10001 (self-engineering enabled)

Status: planned | Executor: `BioKineticSwarmCoordinator(max_workers=4)` | Mode: antichain-parallel
Gates: every task lists a `verify:` command; a task is done only when its verify output is captured in `validation.md`.

## Wave 0 — Ingress / Context (serial gate)

- [ ] T0.1 | ANYA_OMEGA | deps: none | APEE triage of the Northstar intent; emit risk/hitl/z3 flags | verify: `python -c "from control_plane.core.anya_gate import AnyaGate; ..."` prints triage JSON | gate: `[HUMAN_GATE]` if risk >= 50
- [ ] T0.2 | SIR_MNEMO + SIR_HELIOS | deps: T0.1 | gather context (graft graph / colony index) | verify: `graft ask "<intent>" --source` returns ranked nodes; evidence refs listed

## Wave 1 — Audit (parallel, diode-isolated)

- [ ] T1.1 | SIR_SENTINEL | deps: T0.2 | repo audit: lint/type/test surface map | verify: `python -m squires.colony triage <scope> --json` report artifact
- [ ] T1.2 | SIR_GHOST | deps: T0.2 | secret/PII scan (air-gap, local only) | verify: `python -m squires.colony ghost <scope>` — no secret values emitted, findings redacted
- [ ] T1.3 | SIR_BORIS + MERLIN_OMEGA | deps: T0.2 | architecture/risk map + this blueprint | verify: blueprint.md reviewed against repo evidence (no `aspirational` claims presented as done)

## Wave 2 — Plan / Tasking (serial merge)

- [ ] T2.1 | SIR_BORIS + SIR_OCTAVIAN | deps: T1.1, T1.2, T1.3 | emit `tasks.md` DAG + owners + verify commands | verify: every row has `ID | Knight | DependsOn | VerifyGate` (this file)

## Wave 3 — Build (parallel cells)

- [ ] T3.1 | SIR_CODEX | deps: T2.1 | implement scoped change cell A (rapid lane) | verify: scoped tests pass — `.venv\Scripts\python.exe -m pytest tests/<file>.py -x -q`
- [ ] T3.2 | SIR_FORGE | deps: T2.1 | implement/scaffold cell B | verify: `npm run lint; if($?){npm run typecheck}` (JS scope) or `cargo check` (Rust scope)
- [ ] T3.3 | SIR_SCRIBE | deps: T2.1 | docs + `validation.md` updates | verify: doc links resolve; no hand-edited provenance/generated artifacts

## Wave 4 — Heal / Verify (serial convergence)

- [ ] T4.1 | SIR_DEBUG | deps: T3.* | nanobot PIV on failures (max 1 retry per cell) | verify: `NanobotReport.status == HEALED` or cell `ISOLATED_FAILURE` escalated
- [ ] T4.2 | SIR_GIDEON / FORMALIS_Ic | deps: T4.1 | Z3/proof gate for risky patch intents | verify: `control_plane/runes/dag_wave_executor.py` wave-5 Z3 verdict `Z3_PASS` or HITL raised
- [ ] T4.3 | SIR_SENTINEL | deps: T4.1 | security/secret regression check | verify: fresh `colony ghost` clean

## Wave 5 — Seal (Anya egress)

- [ ] T5.1 | ANYA_OMEGA | deps: T4.1, T4.2, T4.3 | classify evidence (`confirmed|planned|aspirational|rejected`), synthesize HUD report, list HITL decisions | verify: `AnyaGate.validate_output()` exit gate passes
- [ ] T5.2 | SIR_OCTAVIAN | deps: T5.1 | telemetry snapshot (RAM ceilings, cell deltas) | verify: metrics captured, node tree <= 4096 MB

## Self-engineering automation (continuous, guarded)

- [ ] A1 | SIR_OCTAVIAN + SIR_DEBUG | trigger: test-fail / regression delta | `observe -> diagnose -> minimal-fix -> verify` loop | max 1 auto-retry then `[HUMAN_GATE]`
- [ ] A2 | SIR_GHOST | trigger: scan delta on changed files | re-scan for secrets | block + HITL on any finding (never auto-approve risk >= 50)
- [ ] A3 | SIR_SENTINEL | trigger: pre-merge | policy/gate audit (pre-commit parity gates, CRLF/filter parity) | block on violation
- [ ] A4 | MERLIN_OMEGA | trigger: graph drift | `graft build` refresh after big changes (deterministic, $0) | warning-only on memory-pressured hosts — never a hard failure

## Explicit non-goals (rejected class)

- No Docker daemons, no new hot-path `.py` files in `01_KERNEL/`, `04_KINETIC/`, `kinetic_edge/`, `crates/` (Native Pentad law).
- No direct-vendor LLM primaries (Bifrost-first routing law); local runs stay <= 4B quantized / sub-1B audio.
- No autonomous `//MERGE_TO_MAIN` or destructive git operations without live HITL.
