# //ASSIMILATE_REPO — OpenMontage Assimilation Feedback + Rust / Go / Mojo / Vulkan Ports

- **Date:** 2026-12-15
- **Source repo:** `https://github.com/OpenMontageInc/OpenMontage.git`
- **Inspected commit:** `5e978c76d30dd8f209f27ef332be02099ec2807e` (2026-12-15, "fix(audio_mixer): full_mix target_duration no longer truncates at random (#919)")
- **License:** AGPL-3.0 (full `LICENSE` in repo)
- **Local staging clone:** `.camelot/staging/repos/OpenMontage` (read-only reference; no upstream code executed)
- **Assimilation verdict:** `ASSIMILATE_AS_REFERENCE` — adopt the governance *patterns* (pipeline manifests, checkpoint gates, artifact contracts, cost ledger) and use the Rust/Go ports below. Do not copy AGPL code into MIT/proprietary Camelot code without a license decision.

---

## 1. What OpenMontage Is

An instruction-driven, agent-first video production platform. The LLM agent is the orchestrator; Python supplies tools and persistence only; orchestration, creative review, and stage transitions live in YAML pipeline manifests plus Markdown "director" skills.

| Area | What is in the repo |
|---|---|
| Pipelines | 13 YAML manifests in `pipeline_defs/` (`animated-explainer`, `animation`, `avatar-spokesperson`, `character-animation`, `cinematic`, `clip-factory`, `documentary-montage`, `framework-smoke`, `hybrid`, `localization-dub`, `podcast-repurpose`, `screen-demo`, `talking-head`) |
| Stage gates | `lib/checkpoint.py` — human-approval gates, prerequisite chain, atomic writes, history archive, decision-log merge |
| Pipeline contracts | `schemas/pipelines/pipeline_manifest.schema.json`, `schemas/checkpoints/checkpoint.schema.json`, 20 artifact schemas in `schemas/artifacts/` |
| Budget governance | `tools/cost_tracker.py` — estimate → reserve → reconcile / refund, `observe`/`warn`/`cap` modes, reserve holdback, single-action threshold, new paid-tool approval |
| Tools | `tools/base_tool.py` `ToolContract`, `tools/tool_registry.py`, selector-plus-provider pattern under `tools/{audio,video,graphics,avatar,character,subtitle,capture,analysis,publisher,enhancement}` |
| Runtimes | Remotion composer (`remotion-composer/`), HyperFrames, FFmpeg, Blender/Three.js worlds, Backlot live storyboard |
| Scale | 674 `.py` files (224 under `tools/`), 734-line `AGENT_GUIDE.md`, 783-line `README.md`, `.agents/.claude/.codex/.cursor` skill folders |

`make setup` requires Python 3.10+, FFmpeg, a patched Node 22.23.4+ / 24.22.1+ / 26.12.1+ line, and `npm install` inside `remotion-composer`. We did **not** run `make setup` or upstream tests on this host; only the Rust and Go ports were built and tested.

## 2. Strengths Worth Adopting

1. **Declarative pipeline manifests.** Stage order, required tools, human-approval defaults, sub-stages, and extension permissions are data, not code. Same shape as Camelot's runic dispatch: manifest + skill + tool contract.
2. **Fail-closed checkpoint gates.** A gated stage cannot be written `completed` without `human_approved=true`; later stages cannot advance past missing or unapproved predecessors. This matches Camelot's HITL law.
3. **Atomic checkpoint + history.** Temp file then rename; superseded non-`in_progress` checkpoints copied to `history/`; `in_progress` heartbeats are not archived. Good pattern for Camelot journals.
4. **Canonical artifacts per stage.** `research→research_brief`, `proposal→proposal_packet`, `idea→brief`, `script→script`, `scene_plan→scene_plan`, `assets→asset_manifest`, `edit→edit_decisions`, `compose→render_report`, `publish→publish_log`.
5. **Cost ledger.** Estimate, reserve, reconcile, refund, tool approval persistence, `cost_snapshot()` for dashboards. Camelot's budget/HITL controls can reuse this state machine directly.
6. **Provider selector + provider tool split.** One capability router plus concrete provider tools, with `agent_skills[]` pointing to Layer 3 docs. Similar to Camelot's Bifrost lane model.
7. **Backlot.** A live board derived from project files the pipeline already writes — no separate telemetry path.

## 3. Risks and Feedback (Priority Ordered)

### P0 — Do Not Ignore

1. **AGPL-3.0 strong copyleft.** Any copied or translated code becomes a derivative work and triggers AGPL source obligations for network use. Keep the clone as reference, or accept AGPL for the port. The Rust and Go ports in this repo are marked `AGPL-3.0-only` for that reason. Do not mix them into MIT crates silently.
2. **Repo-level agent instructions are untrusted content.** `AGENTS.md` says "MANDATORY: Read `AGENT_GUIDE.md` before responding to ANY user message", and the repo ships `.claude`, `.codex`, `.cursor`, `.agents` instruction trees. This is normal for an agent-first project but is a prompt-injection surface when cloned into a coding-agent workspace. Never let this clone's instructions override Camelot system/global laws; keep it out of live agent worktrees unless sandboxed.
3. **Budget controls are instruction-driven, not kernel-enforced.** `CostTracker` raises errors when called, but the agent orchestrates the pipeline. If the agent skips `CostTracker`, nothing blocks spend. Enforce budget and paid-tool approval at the tool/Bifrost invocation layer before adopting any paid provider.
4. **Many paid provider keys in `.env.example`.** FAL, MiniMax, Replicate, Higgsfield, Kling, Google, ElevenLabs, OpenAI, xAI, DashScope, Meshy, Tencent, and others. Keep keys in `.env` outside git and out of prompts. Route secret-bearing work through SIR_GHOST per Camelot law.
5. **RAM ceiling.** Remotion/Chromium rendering, Node, Python, and FFmpeg together can exceed the 4 GB node ceiling. Run video composition only on the sovereign server (8 GB max) or a dedicated node with concurrency caps. Do not run it on the S26 edge node.

### P1 — Important

6. **Extension default mismatch upstream.** `schemas/pipelines/pipeline_manifest.schema.json` defaults `custom_scripts`, `custom_playbooks`, `custom_skills` to `true`, but `lib/pipeline_loader.py` (`check_extension_permitted`, `get_permitted_extensions`) defaults every extension to `false`. The runtime loader is fail-closed; the schema is misleading. Our ports follow the loader (`false`).
7. **Silent fallback in `get_pipeline_stages`.** It catches any exception and falls back to the canonical 9-stage list. A typo in `pipeline_type` or a corrupt manifest can silently change stage validation/gating for `write_checkpoint`. Prefer fail-closed (our ports return an error for unknown manifests).
8. **Windows/toolchain mismatch.** `Makefile` assumes sh/uv/Make; Camelot host uses PowerShell 5.1 (Git Bash available). OpenMontage's Node floor (22.23.4+/24.22.1+/26.12.1+) is newer than Camelot's `Node >=20` baseline. Check host Node before any setup attempt.
9. **Context weight.** `AGENT_GUIDE.md` is 49 KB / 734 lines. Loading it per turn is expensive under Camelot's token-economy laws; index or summarize it instead.
10. **Full JSON Schema validation not ported.** Upstream validates artifacts with `jsonschema`. Our ports check canonical artifact presence, object shape, and proposal approval status only. Add a schema validator if the ports become authoritative.

### P2 — Operational Notes

11. **Upstream tests not run.** `tests/` includes contract, pipeline, backlot, and cost tests, but we did not install its Python/Node dependencies on this host. Run upstream `make test` in an isolated Linux environment before depending on upstream behavior.
12. **Reuse ideas:** stage director skills; checkpoint gate + prerequisite + history archive; decision-log dedupe merge; cost reserve holdout; Backlot read-only board derived from project files.

## 4. Native-Pentad Ports Delivered

### Rust — `crates/camelot-openmontage` (workspace member)

- `src/pipeline.rs` — manifest load + validation (required keys, category/stability/policy enums, rejected unknown stage keys, extension defaults), stage order, gate defaults, tool collection.
- `src/checkpoint.rs` — project init marker, checkpoint validation, approval gate (`GATE VIOLATION`), prerequisite chain (`PREREQUISITE VIOLATION`), canonical artifact rules, proposal approval rule, atomic write, history archive, decision-log merge, read/latest/completed/next-stage.
- `src/cost.rs` — estimate/reserve/reconcile/refund/approve-tool, `observe`/`warn`/`cap` modes, reserve holdback, single-action threshold, new paid-tool approval, JSON persistence.
- `src/main.rs` — CLI: `validate-pipeline`, `stage-order`, `next-stage`.
- Verification: `cargo test -p camelot-openmontage --offline` → **9/9 passed**; CLI validated **13/13** upstream `pipeline_defs/*.yaml` manifests.

### Go — `04_KINETIC/openmontage_go` (`module camelot_os/openmontage_go`)

- `pipeline.go`, `checkpoint.go`, `cost.go`, `cmd/openmontage-core/main.go`.
- Same API shape and behavior as the Rust crate; uses `gopkg.in/yaml.v3 v3.0.1`.
- Verification: `go test ./...` and `go vet ./...` → **ok**, **9/9 passed**; CLI validated **13/13** upstream manifests.

Both ports are marked `AGPL-3.0-only` and link back to upstream `OpenMontageInc/OpenMontage` commit `5e978c76`. They do **not** call any upstream provider or network endpoint.

## 5. Bottom Line

OpenMontage is a strong reference for agent-first, manifest-driven production pipelines. Its checkpoint gates, artifact contracts, and cost ledger are worth adopting in Camelot. Its AGPL license, repo-level agent instructions, instruction-only budget enforcement, paid-provider surface, and render RAM profile are the main cautions. Keep the clone as read-only reference; use the Rust and Go ports as the native baseline for Camelot pipeline/checkpoint/cost governance.

## 6. Mojo and Vulkan Ports + Feedback

### Mojo — `04_KINETIC/openmontage_mojo`

- **Runtime:** Mojo 1.2.0 (2016d0cd) installed in WSL2 Ubuntu 24.04 via `uv` + PyPI wheel `mojo==1.2.0` (Windows is not supported natively).
- **Files:** `openmontage_core.mojo`, `manifests_json/*.json` (13 exported fixtures), `README.md`, plus `scripts/export_openmontage_manifests.py`.
- **Ported:** manifest validation (name/version, category/stability/policy enums, duplicate stage names), stage order, gate defaults, fail-closed extension policy, manifest JSON loading, stage write gate (approval + prerequisites + canonical artifacts + proposal approval), next-stage selection, and the full cost tracker state machine (estimate/reserve/reconcile/refund/approve, `observe`/`warn`/`cap`, single-action threshold, new paid-tool approval, reserve holdback).
- **Manifest loading:** the export script converts the 13 upstream `pipeline_defs/*.yaml` files to normalized JSON (fields: name, version, category, stability, default_checkpoint_policy, extension flags with fail-closed defaults, stages with name/skill/gate). `parse_manifest_json` / `load_manifest_json` read them with the Python stdlib `json` module through Mojo Python interop; missing keys raise (fail-closed).
- **Verification:** `mojo run` and `mojo build` both print `SELF-TEST: PASS (all Mojo assertions)` — **49/49 checks** (13/13 exported manifests load and validate, animation stage order and gate defaults match the Go/Rust parsers).
- **Feedback from the Mojo lens:**
  1. **Manifest loaders: JSON export is the bridge.** Mojo 1.2 stdlib has no YAML parser, so the port loads a normalized JSON export made by `scripts/export_openmontage_manifests.py` (Python interop for `json`). OpenMontage should publish such a normalized JSON export (or JSON Schema-generated fixture set) per manifest if other runtimes are meant to enforce the same gates. Today the Python loader is the only source of truth for YAML semantics.
  2. **Mojo 1.2 is a hard syntax break.** `alias`, `fn`, and `@parameter` are removed (use `comptime`, `def`, `comptime for/if`). The existing Camelot kernels in `01_KERNEL/mojo_simd/` and `02_FORGE/kinetic/headartworks/` still use the old syntax; this port uses only 1.2 syntax. Check any Mojo code before relying on it in CI.
  3. **Strong typing fits fail-closed rules.** `var` with explicit `Int` result codes made every rejection path explicit. No hidden exception fallback. This is a good match for checkpoint gates, but verbose without an error enum helper.

### Vulkan — `04_KINETIC/openmontage_vulkan`

- **Runtime:** NVIDIA GeForce RTX 2050 (DiscreteGPU, Vulkan) through `wgpu` 0.33.0 (`wgpu-native`), Windows. WGSL compute shaders.
- **Files:** `openmontage_cost.wgsl` (`reduce_main`, `snapshot_main`, `gate_main`, `batch_main`), `run_vulkan.py`, `README.md`.
- **Ported:** budget snapshot aggregation (spent, reserved, remaining, usable with holdback) using micro-dollar integer atomics, per-entry reserve-gate decisions (invalid state, single-action approval, new paid-tool approval, budget warn/cap), and a serialized `batch_main` that reserves entries in order and commits each OK/warn reserve to the running budget.
- **Verification:** `VULKAN SELF-TEST: PASS (all GPU assertions on Vulkan)` — **18/18 assertions** across `warn`, `cap`, and `observe` modes, including serialized cap (`OK, OK, CAP, CAP` for 4x0.45 under 0.90 usable where the parallel gate returns `OK, OK, OK, OK`) and serialized warn (`OK, OK, WARN, WARN`, reserved 1.80, usable 0.00).
- **Feedback from the Vulkan lens:**
  1. **Serialized commit now covers the oversubscription gap.** `gate_main` is a parallel pre-check on one snapshot, so several entries that each fit can oversubscribe the budget together. `batch_main` is one invocation that loops in order and commits each reserve to the running reserved total, so entries cannot oversubscribe together. It is still a single GPU pass over a tiny ledger; for production spend control keep the serialized write in the CPU ledger (Rust/Go/Mojo) and use `gate_main` only as a parallel pre-check.
  2. **f32 needs fixed-point for money.** The shader sums micro-dollar integers (u32) with atomics, then rounds to 4 decimals. Direct float atomics or float accumulation would drift. Rust/Go use f64; results matched in tests, but keep totals under ~4,294 USD per reduction or use u64/two-pass.
  3. **Wrong workload for GPU.** A 9-entry cost ledger is tiny (one workgroup, and `batch_main` is a serial loop on one invoker). OpenMontage's real GPU candidates are video frames, embeddings, audio DSP, and lattice scoring, not governance. Keep cost/checkpoint logic on the native CPU ports and spend Vulkan budget on media work.
  4. **Adapter selection matters.** The host has an Intel UHD iGPU and an RTX 2050. The runner prefers a discrete Vulkan adapter. Ensure any Camelot GPU job pins the desired device.

Both ports are marked `AGPL-3.0-only`, contain original code only, and make no network calls.

## Symbolect anchor

`|🧠⊗(⚡💬)⟩ 🧲[ASSIMILATE] ⇢ 🛡️[GATE_PREREQ] ⇢ 💰[COST_LEDGER] ⇢ 🦀[RUST] ⇢ 🐹[GO] ⇢ 🔥[MOJO] ⇢ 🎮[VULKAN] ⟨Omega:OpenMontage|AGPL_Reference|CheckpointGate|BudgetCap|JSON_Manifests|SequentialReserve|4GB_Node⟩`
