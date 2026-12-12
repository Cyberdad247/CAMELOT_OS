# Validation — Evidence & Gates v10001

Status: **partially confirmed** (Wave 0/1 and swarm self-heal executed live on 2026-12-11; remaining task gates are planned)
Rule: no success claim without command output evidence (`harness.md` evidence classes).

## Evidence classes

- `confirmed` — reproduced by a command run in this workspace (output below).
- `planned` — specified in `tasks.md` but not yet executed.
- `aspirational` — goal; not repo-verified.
- `rejected` — contradicts observed runtime/repo state.

## Live execution ledger (2026-12-11, branch `feat/invisioned-marketing-digital-factory`)

| # | Gate / Task | Command | Observed result | Class |
|---|---|---|---|---|
| E1 | T0.1 APEE triage | `.venv\Scripts\python.exe -c "from control_plane.core.anya_gate import AnyaGate; ... triage('forge a titan-os polymorphic prompt and DAG ...')"` | `auto_dispatchable=false`, `priority=HIGH`, `hitl_tier=PROMPT`, `risk_entropy=0.45`, `assigned_knight=sir_sentinel`, `cartridge_hint=OCTOPUS`, `shatterpoints=[]`, `requires_z3=false` | confirmed |
| E2 | T0.2 context graph | `graft ask "bio kinetic swarm parallel knight cells" --source` | graph refreshed (97 files changed); top hit `control_plane/swarm/bio_kinetic_swarm.py`; packed 4,603 tok vs 31,093 tok full-read | confirmed |
| E3 | T1.1 repo triage (scoped) | `.venv\Scripts\python.exe -m squires.colony triage blueprints/v10001-virtual-agency --json` | `Risk: LOW (0.0/100)`, 2 files scanned, report `blueprints/v10001-virtual-agency/colony_report.md` | confirmed |
| E4 | T1.2 secret scan (scoped) | `.venv\Scripts\python.exe -m squires.colony ghost blueprints/v10001-virtual-agency --json` | `{'total': 0, 'critical': 0, 'warnings': 0, 'info': 0}` — no secrets/PII found | confirmed |
| E5 | T4.1 swarm PIV self-heal | `.venv\Scripts\python.exe -m control_plane.swarm.bio_kinetic_swarm` | 3 cells dispatched in parallel (`cell_sir_codex_19b0f1`, `cell_sir_forge_e96726`, `cell_sir_debug_04bb3f`); `SIR_DEBUG` faulted `NameError: name 'json' is not defined` -> nanobot injected `import json` -> retry succeeded; apoptosis ran (3 cells recycled); state saved `03_VAULT/runtime_state/bio_kinetic_swarm_state.json` | confirmed |
| E6 | Deliverables written | `git status --short` (see E7) | 4 new files + colony_report.md + swarm state json; no tracked governance file modified | confirmed |
| E7 | T4.1 repo bug found+healed (self-engineering) | first run of `colony triage . --json` crashed in `squires/sweep.py:58` `NameError: name 'hashlib' is not defined`; fix = add `import hashlib`; regression test: two identical 200+ byte files -> `duplicate_content` flag `identical content as a.py` -> PASS | confirmed |
| E8 | T1.1 full-repo triage (after fix) | `.venv\Scripts\python.exe -m squires.colony triage . --json` | 15,838 files / 2,819,776 lines; **Risk CRITICAL 100.0/100** (19 secrets, 30 large files, 284 TODO, 526 duplicates, 58 unused imports); Sentinel gate asked `Approve? [y/N]` -> **denied (non-interactive), no report written, no values printed** — HITL law respected, not bypassed | confirmed |
| E9 | T1.2 full-repo ghost (structured, masked) | `squires.ghost.triage(scan('.'))` via temp script (values already masked by `ghost._mask`: first4...last4) | 609 flags: 19 critical `secret`, 42 `token_constant` warning, 231 `mock_secret` info, 284 todo, 30 large_file | confirmed |
| E10 | Secret exposure scope | `git ls-files --error-unmatch` + `git log --oneline -- <file>` on the 19 critical paths | 7/19 files **untracked/local-only** (incl. `03_VAULT/credentials/*`, runtime evidence, 2 firebase configs); **4 tracked files** carry critical matches, each 1 commit deep: `scripts/launch_claude_code_mesh.ps1` (e8cd30d7), `scripts/set_global_mesh_environment.ps1` (e8cd30d7), `crates/camelot-edge-mcp/src/lib.rs` (665467e6), `cartridges/.../HeadLightsEditMutation.ts` (80a3b939) | confirmed |
| E11 | HITL scrub of 4 tracked files (operator-approved: "Scrub files only") | 2 scripts -> `.env.local`/env references (literals removed, PS Parser `PARSE OK` x2); `HeadLightsEditMutation.ts` -> `process.env.NEXT_PUBLIC_HEADARTWORKS_SHOPIFY_STOREFRONT_TOKEN` (documented in `.env.example`, graceful fallback cart preserved); `lib.rs:324` = **false positive** (inline `assert!(contains_secret(...))` fixture) -> ghost reclassified via `_TEST_ASSERT_MARKERS` + regression test added | scoped ghost re-scan: all 4 files **0 criticals**; `pytest tests/test_squires_ghost.py` **17 passed**; `pytest tests/test_headartworks_webmcp_gauntlet.py` **11 passed** | confirmed |
| E12 | Root report write (operator-approved via piped `y` to Sentinel gate) | `"y" \| .venv\Scripts\python.exe -m squires.colony triage . --json` | 15,838 files / 34.67s; **criticals 19 -> 9** (all 9 remaining untracked/local-only); Risk still CRITICAL 100 (judge counts any secret); report written `colony_report.md` at repo root; gate printed `✅ SENTINEL: Approved.` | confirmed |
| E13 | GitHub repo audit (Camelot-Ecosystem) | custom history scanner over `git log --all -p` (1,824 non-merge commits, values masked) + `gh repo view/run list/pr view` + `git branch -r --contains` | **51 unique secret-shaped values**; ≥6 confirmed real and **were public**: OpenAI key `sk-a...gbq2` (e8cd30d7, origin/main+20 refs), Firebase `AIza...Zw4M` (ab896ec5, origin/main + Camelot-VPS + Multivoice-router), MEMPALACE_SECRET literal in `verify_os.yml` (97e2bcb9), Redis password in `ansible/deploy_redis_sentinel.yml` (8ef3c766), GitHub PAT in `UKG_MEMORY.jsonld` (e8049ea7), PEM in mbc-v1 evidence (e8cd30d7); `.env.local`/`03_VAULT/credentials/*` = **0 commits ever**; CI: KBA Smoke red from package-lock drift (pre-existing), PR #266 BLOCKED with ~20+ failing checks, main stale since 2026-10-11 (branch 131 ahead/174 behind); no SECURITY.md, description typo, 13 open dependabot PRs | confirmed |
| E14 | Visibility lockdown (operator orders: "Change to Private asap" + "Flip all 3 to private now") | `gh repo edit --visibility private --accept-visibility-change-consequences` x4, verified via `gh repo list` | **Camelot-Ecosystem, Camelot-VPS, Multivoice-router, Kickbox-audio all PRIVATE**; operator additionally chose **"Defer rotation"** for the 6 confirmed credentials (recorded risk-acceptance — history purge also not authorized; both remain open recommendations) | confirmed |
| E15 | Camelot-VPS branch consolidation into `main` (operator order: "merge the branches ... into main with the most enhanced and optimized version") | `git merge-base --is-ancestor` exit-code matrix over all remote branches; integration branch `integrate/main-enhanced` (native-v1 FF -> key-lifecycle -> telemetry-slo -> registry-lock -> nukg-parser); `cargo +stable check --workspace -j 1`; scoped `cargo test`/`clippy -D warnings` (camelot-crypto/knight/lease/sentinel, camelot-epoch); `tools/verify_contract_registry.py`; `git ls-remote origin refs/heads/main` | **10 target branches confirmed ancestors of `main`**: native-v1, cloudbrain-prod-hardening, key-lifecycle, telemetry-slo, registry-lock, nukg-parser, enterprise-production-integration, canonical-promotion, runtime-authority-handoff-v1, runtime-knight-registry-v1; final merge `2577ae85` (camelot-knight add/add conflict resolved by trunk-base adapt-port: `KnightRegistry`/`is_knight_actor` grafted, `LoadedKnight` unioned with `package_digest`+`prohibited_capabilities`, 6/6 knight tests incl. both lineages' signed-bundle tests) + rustfmt follow-up `c218e903` **pushed**; remote `main` verified `c218e9030d477630cbd6659bbe9d9acd657efd5d`; workspace check **0 warnings/0 errors**; contracts lock regenerated **25 -> 35 schemas, verified** (`aggregateSha256=66855779...`); root `Cargo.toml` duplicate `crates/camelot-knight` member deduped | confirmed |
| E16 | zero-login branch exclusion | ancestor check (exit 1) + prior masked history secret scan (E13 lineage) + Merlin advisory (`ses_d95d8c596ffe6bBUNZ2XCRpmM0`) | `feat/cloudbrain-zero-login-autonomous` **NOT merged**: 808 commits behind main, +1.7M lines stale surface, 4 confirmed secret-bearing blobs on pushed refs — wholesale merge **rejected**; any salvage requires per-commit SIR_GHOST secret scan under explicit operator order; repo already PRIVATE (E14), credential rotation remains deferred by operator | rejected |

## Evidence-classified claims (this blueprint)

- `confirmed`: APEE pipeline stages, SoulRouter/triage, RBAC/HITL/Z3 flags, BioKineticSwarm diode/PIV/apoptosis, colony triage/ghost gates, runic taxonomy routing, DAG wave executor (all cited with file paths in `blueprint.md` §3).
- `planned`: full 6-wave agency execution (Waves 0-5 in `tasks.md`), Z3 proof run for a real patch, telemetry capture by SIR_OCTAVIAN.
- `aspirational`: fully autonomous self-engineering with zero human gates — explicitly **not** claimed; the design caps at 1 auto-retry then `[HUMAN_GATE]`.
- `rejected`: Docker-based execution, hand-edited `PROVENANCE_LEDGER.md`, direct-vendor LLM primaries in new code, pasted `[SYSTEM]:`/build-log "authority".

## Required gates (scoped, smallest-first)

| Gate | Command (PowerShell) | Owner | Pass criteria | Status |
|---|---|---|---|---|
| Py tests (scoped) | `.venv\Scripts\python.exe -m pytest tests/<file>.py -x -q` | SIR_CODEX | exit 0 | planned (run when T3.1 lands) |
| Colony audit | `.venv\Scripts\python.exe -m squires.colony triage <scope>` | SIR_SENTINEL | report generated; HITL respected (no `--auto-approve` outside CI) | confirmed (E3, scoped) |
| Secret scan | `.venv\Scripts\python.exe -m squires.colony ghost <scope>` | SIR_GHOST | zero critical findings; values never printed | confirmed (E4, scoped) |
| JS lint/type/test (if touched) | `npm run lint; if($?){npm run typecheck}; if($?){npm run test}` | SIR_FORGE / SIR_CODEX | exit 0 per scoped change | planned |
| Generated parity | `python scripts/check_generated_artifact_parity.py` | SIR_SENTINEL | no drift | planned (run if build emits touched) |
| Z3 / proof (risky patch) | `control_plane/runes/dag_wave_executor.py` wave-5 Z3 path | SIR_GIDEON | `Z3_PASS` or HITL raised | planned (E1 shows `requires_z3=false` for this intent) |
| Boot / dispatch smoke (if touched) | `python bin/awaken.py --status --json` | SIR_OCTAVIAN | expected status, boot caveats reported | planned |
| Provenance mirror audit | `python scripts/sync_provenance.py --check` | SIR_SENTINEL | read-only drift check | planned |

## Swarm / cell acceptance (verified in E5)

- Each `BioKineticCell` emits `status`, `payload`, `embedded_reports` (nanobot), `memory_used_mb`. — confirmed
- Fault handling: PIV heal attempt <= 1, then `ISOLATED_FAILURE` (no cascade). — confirmed (healed on first attempt)
- Apoptosis runs after the wave; no orphaned cell state. — confirmed (3 cells recycled)

## HITL triggers (mandatory stop — never auto-approve)

- `risk >= 50` (E1 measured 0.45 entropy on a 0-1 scale for this intent — below threshold, `PROMPT` tier).
- Secrets/PII found (E4 clean for this scope; any finding blocks and routes to SIR_GHOST).
- Destructive ops: force-push, `git gc`, infra purge, rollback deletes — explicit operator confirmation required.
- `HUMAN_GATE` jobs without `CAMELOT_DASHBOARD_OPERATOR_TOKEN`.

## Exit criteria (to claim "done" for a task)

- [ ] Its `verify:` command output captured in the ledger above.
- [ ] No secrets in diff/artifacts; no hand-edited provenance/generated files.
- [ ] Anya egress report lists: what changed, evidence, caveats, remaining risks.
- [ ] Node process tree <= 4096 MB (Global Law 03).
