# Tasks — Engineering Deck v10002

Status: planned
Owner: MERLIN_OMEGA (DAG) + ANYA_OMEGA (gate) + SIR_HEIMDALL (mesh)

## Wave 0 — Ingress (serial)

| ID | Task | Owner | Depends | Verify gate |
|---|---|---|---|---|
| T0.1 | Run Anya APEE triage on this intent (risk, HITL, secrets) | ANYA_OMEGA | none | `python -m control_plane.core.anya_gate --test` |
| T0.2 | Confirm no secrets in new files | SIR_GHOST | T0.1 | `python -m squires.colony ghost .` |

## Wave 1 — Context + Audit (parallel, antichain)

| ID | Task | Owner | Depends | Verify gate |
|---|---|---|---|---|
| T1.1 | Build router registry JSON from current lanes | SIR_LINK | T0 | file exists + valid JSON |
| T1.2 | Update `scripts/check_router_bridge.py` to read registry | SIR_LINK | T1.1 | `python scripts/check_router_bridge.py` READY |
| T1.3 | World Tree knight/source map refresh | SIR_MNEMO | T0 | `python scripts/optimize_cybertronia_worldtree_max.py` |
| T1.4 | Secret/PII scan of new artifacts | SIR_GHOST | T0 | colony ghost clean |

## Wave 2 — Plan + Registry (parallel)

| ID | Task | Owner | Depends | Verify gate |
|---|---|---|---|---|
| T2.1 | Add fallback chain to go_router (primary -> CLIProxyAPI -> Morgana -> local) | SIR_LINK | T1.1 | health probe shows fallback |
| T2.2 | Add /fallback status endpoint to Morgana or go_router | SIR_LINK | T2.1 | `curl /fallback` returns active lane |
| T2.3 | Install bitrouter binary and add to supervisor | SIR_FORGE | T1.1 | `check_router_bridge.py` shows bitrouter LIVE |
| T2.4 | Free-only rule extended to all lanes (env flag + gate) | SIR_LINK | T2.1 | paid path blocked test |

## Wave 3 — Implementation (parallel cells)

| ID | Task | Owner | Depends | Verify gate |
|---|---|---|---|---|
| T3.1 | Create Engineering Deck dashboard in PWA (status grid + fallback view + registry table) | SIR_CODEX | T2 | `npm --prefix apps/pwa run typecheck` |
| T3.2 | Add Tailscale mesh status panel (Sir Heimdall) to dashboard | SIR_CODEX | T2 | typecheck + lint |
| T3.3 | Add RAM telemetry widget (4 GB ceiling) | SIR_OCTAVIAN | T2 | typecheck |

## Wave 4 — Verify + Heal (serial-ish)

| ID | Task | Owner | Depends | Verify gate |
|---|---|---|---|---|
| T4.1 | Run scoped tests for changed modules | SIR_DEBUG | T3 | pytest/vitest green |
| T4.2 | Z3 verify for risky patch intents (if any) | SIR_GIDEON | T4.1 | z3 check passes |
| T4.3 | Nanobot PIV self-heal (max 1 retry per cell) | SIR_DEBUG | T4.1 | repair or ISOLATED_FAILURE |

## Wave 5 — Egress seal (serial)

| ID | Task | Owner | Depends | Verify gate |
|---|---|---|---|---|
| T5.1 | Provenance check (`sync_provenance.py --check`) | SIR_SCRIBE | T4 | 6/6 IN SYNC |
| T5.2 | Knight registry health check | SIR_SCRIBE | T4 | `check_knight_registry.py` HEALTHY |
| T5.3 | Anya egress: HUD + evidence class + remaining HITL list | ANYA_OMEGA | T5.1,T5.2 | final report |

## Parallelization notes
- Wave 1 tasks T1.1-T1.4 are independent (antichain).
- Wave 2 tasks T2.1-T2.4 depend on T1.1; T2.3 also needs binary available.
- Wave 3 tasks T3.1-T3.3 depend on Wave 2 but are independent among themselves.
- Wave 4 and 5 are serial gates.

## Wave 6 — Cyberdad247 assimilation (planned, HITL-gated)

| ID | Task | Owner | Depends | Verify gate |
|---|---|---|---|---|
| T6.1 | Audit 9router repo (license + build) | SIR_SENTINEL | T5 | license OK + build OK |
| T6.2 | Install 9router and register lane | SIR_FORGE | T6.1 | check_router_bridge shows 9router LIVE |
| T6.3 | Add BYOK persona-model binding to voice router | SIR_CODEX | T6.1 | typecheck + unit test |
| T6.4 | Add local-first inference toggle (ClaraVerse pattern) | SIR_CODEX | T6.3 | typecheck |
| T6.5 | Lazy-load persona list (cherry-studio pattern) | SIR_CODEX | T6.3 | typecheck + RAM check |
| T6.6 | Add Rust agent update channel (agents-router pattern) | SIR_FORGE | T6.1 | build + health probe |

## Rollback notes
- If fallback chain causes loops, revert go_router to single-lane mode and disable fallback env flag.
- If bitrouter install fails, mark lane DARK in registry (do not block).
- If RAM exceeds 3.5 GB, turn off optional lanes and trim caches.
