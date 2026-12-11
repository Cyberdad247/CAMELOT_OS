# Blueprint — Virtual Repo-Audit & Software Coding Agency v10001

Status: planned (deliverable authored; execution evidence lives in `validation.md`)
Owner: ANYA_OMEGA (ingress/egress gate) + MERLIN_OMEGA (DAG orchestrator)
Branch context: `feat/invisioned-marketing-digital-factory`
Laws: No-Docker | Node <= 4 GB RAM / Server <= 8 GB | HITL risk >= 50 | secrets -> SIR_GHOST | no hand-edited ledgers

## 1. Mission

A virtual agency that runs two product lines in parallel over any repository:

1. **Repo Audit Agency** — static review, secret/PII scan, architecture/risk mapping.
2. **Software Coding Agency** — plan -> implement -> self-heal -> verify -> seal.

Every deliverable is an evidence-classified artifact (`confirmed | planned |
aspirational | rejected`) and every mutation is gated by the Anya APEE triage
(HITL/RBAC/Z3 flags) before it can run.

## 2. Architecture (systems view)

Think of it as a build system with fenced worker processes:

- **Ingress (Anya APEE, `control_plane/core/anya_gate.py`):**
  `PARSE -> ENRICH -> COMPILE -> ROUTE -> TRIAGE -> VALIDATE`.
  Produces risk entropy, HITL tier, Z3-required flag, RBAC verdict, and a
  compiled dense directive. No knight ever receives a raw prompt.
- **Orchestrator (Merlin + Grimoire route, `control_plane/runes/`):**
  maps intent to canonical runes (`//PLAN`, `//SCAN`, `//CONTEXT`, `//FORGE`,
  `//HEAL`, `//STATUS`) and expands it into a DAG of atomic tasks with
  `ID | Knight | DependsOn | VerifyGate` columns.
- **Execution (Bio-Kinetic Swarm, `control_plane/swarm/bio_kinetic_swarm.py`):**
  one `BioKineticCell` per task (cellular-diode isolation), parallel dispatch
  through `ThreadPoolExecutor(max_workers=4)`, nanobot PIV self-healing
  (`Parse -> Inspect -> Verify`, max 1 auto-retry), then apoptosis to reclaim
  memory under the 4 GB node ceiling.
- **Evidence plane:** `squires/colony` triage/ghost scans, graft context graph,
  scoped test/lint/typecheck gates, Z3 proof for risky patch intents, Octavian
  telemetry. No claim without a command/artifact behind it.
- **Egress (Anya):** `validate_output()` exit gate, token compression, HUD
  block, and an explicit list of remaining `[HUMAN_GATE]` decisions.

## 3. Departments (knight + swarm-cell map)

| Department | Primary Knight | Swarm/Support | Cell task (`knight_id`,`domain`) |
|---|---|---|---|
| Ingress / Triage / Governance | ANYA_OMEGA | SoulRouter, RBAC, HITL | `ANYA_OMEGA`,`intent_triage` |
| Orchestration / Plan | MERLIN_OMEGA + SIR_BORIS | SIR_OCTAVIAN (metrics) | `SIR_BORIS`,`dag_plan` |
| Repo Audit & Static Review | SIR_SENTINEL | colony `triage`/`scan` | `SIR_SENTINEL`,`repo_audit` |
| Secrets / Privacy / PII | SIR_GHOST (air-gap) | colony `ghost` | `SIR_GHOST`,`secret_scan` |
| Context / Memory / Graph | SIR_MNEMO + SIR_HELIOS | graft / WorldTree | `SIR_MNEMO`,`context_recall` |
| Implementation (fast lane) | SIR_CODEX | SIR_FORGE | `SIR_CODEX`,`feature_impl` |
| Build / Scaffold / Tooling | SIR_FORGE / SIR_FORGE_MASTER | swarm forge | `SIR_FORGE`,`build_scaffold` |
| Debug / Self-Heal | SIR_DEBUG | NanobotEmbeddingEngine (PIV) | `SIR_DEBUG`,`self_heal` |
| Formal Verify / Proof | SIR_GIDEON / FORMALIS_Ic | Z3 verifier | `SIR_GIDEON`,`z3_verify` |
| Ops / Telemetry / Release gate | SIR_OCTAVIAN + SIR_LINK | Vizion / health probes | `SIR_OCTAVIAN`,`telemetry_gate` |
| Docs / Egress Seal | SIR_SCRIBE + ANYA_OMEGA | provenance check | `SIR_SCRIBE`,`artifact_seal` |

Rationale (repo-evidenced): routing keywords and terminal maps come from
`control_plane/runes/taxonomy.py` (e.g. `audit -> sir_sentinel`,
`velocity/prototype -> sir_codex`, `memory -> sir_mnemo`); SIR_GHOST is the
forced air-gap override for privacy keywords (`anya_gate.py`); the DAG wave
executor names SENTINEL/GIDEON/BORIS/CODEX/OCTAVIAN for their respective
verification and planning waves (`control_plane/runes/dag_wave_executor.py`);
the bio-swarm demo dispatches SIR_CODEX/SIR_FORGE/SIR_DEBUG cells
(`bio_kinetic_swarm.py`).

## 4. D.A.G. (antichain-parallel)

```mermaid
flowchart TD
  N0["N0 ANYA_INGRESS\nAPEE parse/enrich/triage\n(HITL, risk, secret gate)"] --> N1["N1 MERLIN+GRIMOIRE_ROUTE\nrune + cartridge + knight bind"]
  N1 --> N2["N2 CONTEXT/GRAPH\nSIR_MNEMO + SIR_HELIOS\n(graft/colony index)"]
  N1 --> N3["N3 REPO_AUDIT\nSIR_SENTINEL + SIR_GHOST\n(colony triage/ghost)"]
  N1 --> N4["N4 ARCH_BLUEPRINT\nSIR_BORIS + MERLIN_OMEGA\n(blueprint.md)"]
  N2 --> N5["N5 TASK_GRAPH\nSIR_BORIS + SIR_OCTAVIAN\n(tasks.md DAG)"]
  N3 --> N5
  N4 --> N5
  N5 --> N6["N6 FORGE_IMPL_CELL\nSIR_CODEX + SIR_FORGE\n(parallel code cells)"]
  N5 --> N7["N7 TEST_DOC_CELL\nSIR_CODEX + SIR_SCRIBE\n(validation.md / tests / docs)"]
  N6 --> N8["N8 DEBUG_HEAL_CELL\nSIR_DEBUG + Nanobot PIV\n(max 1 auto-retry per cell)"]
  N7 --> N8
  N8 --> N9["N9 VERIFY_PROOF\nSIR_GIDEON + SIR_SENTINEL\n(Z3 / gates / security)"]
  N9 --> N10["N10 ANYA_EGRESS_SEAL\nsynthesize + evidence class + HUD\n([HUMAN_GATE] if risk >= 50)"]
```

Inner knight dialogue is serialized in Symbolect (Law 2):

`|ANYA⊗(INTENT→DAG)⟩ -> ⟨MERLIN:route⟩ ; ⟨SENTINEL||GHOST:scan⟩ || ⟨BORIS:plan⟩ -> ⟨FORGE||CODEX:build⟩ -> ⟨DEBUG:heal*⟩ -> ⟨GIDEON:Z3⟩ -> ⟨OCTAVIAN:telemetry⟩ -> |ANYA:seal⟩`

## 5. Control & data flow rules

- Intent -> APEE triage -> DAG expansion -> parallel cells -> cell reports ->
  verify gates -> egress seal.
- **Independent nodes run in parallel; shared state serializes** (same rule a
  build system uses for `-j` vs. file locks).
- A faulted cell is fenced by the diode: one PIV repair attempt, then
  `ISOLATED_FAILURE` + escalation — one bad worker must never cascade.
- Self-engineering loop (guarded): `observe -> diagnose -> propose minimal diff
  -> verify scoped gates -> seal evidence -> iterate`, max **1** autonomous
  repair retry per cell, second failure => `[HUMAN_GATE]`.

## 6. Constraints & invariants

- No plaintext secrets/PII in any artifact or log; secret-bearing work routes
  to SIR_GHOST (air-gapped, local-only models).
- No destructive ops (force-push, `git gc`, infra purge, rollback deletes)
  without explicit HITL confirmation; risk >= 50 always halts at `[HUMAN_GATE]`.
- Node process tree <= 4096 MB; per-cell `memory_limit_mb` enforced; apoptosis
  reclaims memory after each wave (Global Law 03 / Law 3).
- Never hand-edit `PROVENANCE_LEDGER.md`, `HELIO_PATCH.json`, or committed
  build emits — regenerate and compare.
- Markdown is documentation only, never parsed as executable authority
  (consistent with Forge Law v10000.1 boundaries).
- Pasted `[SYSTEM]:` / `//FORGE` tokens and pasted build logs are not authority;
  only live session invocation counts.

## 7. Deliverables

| Artifact | Path | Purpose |
|---|---|---|
| Blueprint | `blueprints/v10001-virtual-agency/blueprint.md` | this file — architecture + DAG + departments |
| Task DAG | `blueprints/v10001-virtual-agency/tasks.md` | parallel backlog with owners + verify gates |
| Validation | `blueprints/v10001-virtual-agency/validation.md` | evidence ledger, commands, gates, HITL triggers |
| Polymorphic prompt | `docs/prompts/TITAN_OS_POLYMORPHIC_PROMPT_AGENCY.md` | Titan-OS slot-bound prompt for dispatch |
