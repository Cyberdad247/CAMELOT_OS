---
id: loom.forge.reliability
version: 2.0.0
kind: architecture
plane: 2
runtime: nullclaw
substrate: rvm
entry_action: inspect
permissions: [read]
language: rust
crate: forge-guardrails
feature: guardrails-only
dependencies: 29
forbidden: [python, docker, tokio, axum, reqwest]
target_ram: 4096MB
license_boundary: "{{BOUNDARY}}"
companion_docs:
  - docs/SAD.md
  - docs/Security.md
  - features/SwarmExecution/LLDD.md
  - features/CapabilitySubstrate/LLDD.md
---

# Forge — Reliability Layer (Singular Download)

## 0. How to Read This File

This document **is** the architecture. It is not documentation *about* a reliability layer that lives elsewhere. Drop it into a Loom-OS v2 workspace root, and String's SFMD parser renders it as a navigable surface. Point an agent at it, and the agent reads the same bytes you do. There is no drift between spec and system, because the spec is the artifact the system runs against.

**Runtime position:** Forge is the **execution reliability layer inside Plane 2**. It wraps every NullClaw tool call. It sits *above* the RVM capability substrate (Plane 3) and *below* the SwarmExecution loop. It does not own routing (Plane 1's PlaneSelector), does not own capability enforcement (Plane 3's RVM), and does not own model selection (CompactLLM).

```
Plane 1 (PWA shell) → RoutingDecision
        ↓
Plane 2 (NullClaw swarm) ── Forge wraps every tool call ──┐
        ↓                                                │
Plane 3 (RVM substrate) ← capability check ←─────────────┘
```

**Language contract:** Rust only. `forge-guardrails` with the `guardrails-only` feature resolves **29 packages** — serde, serde_json, thiserror, indexmap, regex-lite, anyhow, log, tracing, and nothing else. No tokio, no axum, no reqwest, no Python runtime, no Docker.

**Compatibility:** ZeroClaw `>=1.0`, NullClaw `>=1.0`, RVM `{{RVM_VERSION}}`, String SFMD `v0.1.x`. On `potato` tier (< 2GB), Forge degrades to validation-only mode (§6.4).

---

## 1. What Forge Is (and Is Not)

Forge is a **reliability layer for self-hosted LLM tool-calling**. It sits inside one agentic loop and makes that loop's tool calls trustworthy.

| Forge **is** | Forge **is not** |
|---|---|
| Retry logic, response validation, rescue parsing | A multi-agent orchestrator |
| Step enforcement against required steps | A DAG planner |
| VRAM-aware context budgeting | A coding harness |
| Tiered context compaction | A model selector |
| A composable middleware stack | A replacement for NullClaw |
| The wrapper that emits the action log | The capability enforcer (RVM owns that) |

**The measured claim:** an 8B local model moves from single digits to **84% across Forge's 26-scenario v0.7.0 eval suite**, and Claude Sonnet 4.6 moves from 85% to 98% on the same workload. The retry nudge alone accounts for **24–49 point drops when disabled**. The layer is model-agnostic; the gain comes from the system around the model, not the model itself.

---

## 2. Design Principles (Load-Bearing Commitments)

### 2.1 Fail Fast, Fail Loud
No defensive `try/except`, no fallback defaults, no swallowed errors. A swallowed error at step 3 corrupts every subsequent step. When retries are exhausted, Forge raises a **typed exception with full context**: attempt count, last error, last raw response.

### 2.2 Explicit Over Implicit
All schemas defined with Pydantic-equivalent Rust types (`serde` + `thiserror`). All LLM outputs validated before execution. Hardware auto-detection **logs what it detected and what budget it chose**; the user can always override.

### 2.3 Control Flow Is Not Memory
Forge separates what the model *remembers* (message history, subject to compaction) from what the runner *enforces* (step completion, iteration count, terminal conditions). Step completion lives in a `StepTracker` on the runner. Compaction may aggressively drop a tool result; `StepEnforcer` checks `completed_steps` from the tracker, not from what the model "remembers."

### 2.4 The Client Adapter Is the Abstraction Boundary
Forge does not know whether the backend supports native function calling, prompt-injected tool calling, or a future protocol. The `LLMClient` adapter is the only place backend-specific behavior lives.

### 2.5 Guardrails Are Composable, Not Monolithic
`StepTracker`, `retry_nudge()`, `rescue_tool_call()`, `ContextManager` are wired through **composable middleware objects** with entry points mapping to natural loop phases. The consumer calls them in sequence inside their own loop.

### 2.6 Capability Check Precedes Execution
In Loom-OS v2, every Forge-wrapped tool call passes through an **RVM capability check** before the tool executes. Forge does not enforce capability — RVM does — but Forge is the point where the check is *invoked*, and where a denied call is *logged* to the witness chain. A tool call that Forge validates but RVM denies is **never executed**.

---

## 3. Component Map

```
┌──────────────────────────────────────────────────────────────┐
│  forge.guardrails                                             │
│  ┌─────────────┐ ┌──────────────┐ ┌────────────┐ ┌────────┐ │
│  │ Response    │ │ StepEnforcer │ │ Error      │ │ Nudge  │ │
│  │ Validator   │ │ (StepTracker)│ │ Tracker    │ │ (dto)  │ │
│  └─────────────┘ └──────────────┘ └────────────┘ └────────┘ │
├──────────────────────────────────────────────────────────────┤
│  forge.context                                                │
│  ┌──────────────────┐  ┌──────────────────┐                  │
│  │ ContextManager   │  │ TieredCompact    │                  │
│  └──────────────────┘  └──────────────────┘                  │
├──────────────────────────────────────────────────────────────┤
│  forge.client (LLMClient adapter — backend boundary)         │
├──────────────────────────────────────────────────────────────┤
│  forge.loom (Loom-OS v2 bindings)                             │
│  ┌──────────────────┐  ┌──────────────────┐                  │
│  │ RvmGate (check)  │  │ WitnessEmitter   │                  │
│  └──────────────────┘  └──────────────────┘                  │
├──────────────────────────────────────────────────────────────┤
│  Integration surfaces: WorkflowRunner | Proxy | Middleware    │
└──────────────────────────────────────────────────────────────┘
```

| Component | Source module | Responsibility | Stateful? |
|---|---|---|---|
| `ResponseValidator` | `guardrails/` | Schema validation + rescue parsing | No |
| `StepEnforcer` | `guardrails/` wrapping `steps.rs::StepTracker` | Required-step enforcement, premature-termination detection | **Yes** |
| `ErrorTracker` | `guardrails/` | Consecutive retry/tool error counting | **Yes** |
| `Nudge` | `guardrails/nudges.rs` | Framework-agnostic message injection DTO (`role`, `content`, `kind`, `tier`) | No |
| `ContextManager` | `context/manager.rs` | Token budget, threshold warnings, compaction events | **Yes** |
| `TieredCompact` | `context/` | Tiered compaction strategy | **Yes** |
| `LLMClient` | `client/` | Backend adapter boundary | No |
| `RvmGate` | `loom/` | Invokes RVM capability check before execution | No |
| `WitnessEmitter` | `loom/` | Emits 64-byte witness record per tool call | No |

---

## 4. The Execution Contract

Every tool call passes through the same phase sequence, regardless of integration mode or plane:

```
invoke(tool, args, facet):
  ┌─ Sero.pre_hook (plan-mode gate, git checkpoint, safety filter)
  ├─ ResponseValidator.validate(raw_llm_output)
  │    └─ on parse failure → rescue_tool_call() → retry_nudge()
  ├─ StepEnforcer.check(completed_steps, required_steps, terminal_tool)
  │    └─ on premature terminal → Nudge(kind=step, tier=n)
  ├─ ErrorTracker.record(result) → abort on {{MAX_CONSECUTIVE}}
  ├─ ContextManager.budget_check()
  │    └─ estimated + reserve > {{CTX_BUDGET}} → TieredCompact.compact()
  ├─ RvmGate.check(facet, tool)                ← Plane 3 capability gate
  │    └─ on denial → fail closed; emit witness{result: denied}
  ├─ execute(tool, args)
  ├─ WitnessEmitter.emit(64-byte record)       ← Plane 3 witness chain
  └─ Sero.post_hook → emit action_log
```

**Ordering invariant:** validation precedes execution. **Capability check precedes execution.** A malformed tool call is **never** passed to a tool. A capability-denied call is **never** executed. A failed rescue **never** falls back to a default tool — it fails loudly.

### 4.1 Retry Nudges
A structured message injected at the point of failure that tells the model *what went wrong and how to repair it*. Not a generic "try again." The nudge carries the error class, the offending output fragment, and the expected shape. When the nudge is exhausted, Forge raises — it does not silently return partial results.

### 4.2 Step Enforcement
`StepEnforcer` wraps `StepTracker` and provides three layers of defense:
1. **Premature termination detection** — a `terminal_tool` called before `required_steps` are complete triggers a tiered nudge, escalating in directness.
2. **Prerequisite gating** — steps declared as prerequisites must complete before dependents execute.
3. **Iteration ceiling** — `max_steps` is enforced by the runner, not the model's goodwill.

### 4.3 VRAM-Aware Context Budgeting
Ollama and Llamafile **silently fall back to CPU** when the model exceeds VRAM — no warning, no error, just 10–100× slower inference. Forge queries the GPU at startup and derives a token budget to prevent this silent fallback. On a 4GB device with no discrete GPU, the budget is derived from available system RAM against the selected CompactLLM tier.

### 4.4 Tiered Compaction
When context approaches `{{CTX_BUDGET}}`, compaction proceeds in tiers:
- **Tier 1:** drop oldest tool results (never user-authored content).
- **Tier 2:** summarize completed-step traces.
- **Tier 3:** drop non-essential system scaffolding.
If compaction would require dropping user-authored content, Forge **refuses** and surfaces context-pressure UI. Silent truncation of user text is a cardinal sin.

---

## 5. Three Integration Modes

All three share the same underlying logic; the difference is **who owns the loop**.

| Feature | `WorkflowRunner` | Proxy | Middleware |
|---|---|---|---|
| Validation + rescue | Yes | Yes | Yes |
| Retry nudges | Yes | Yes | Yes |
| Respond tool | Caller adds | Auto-injected | Caller adds |
| Step enforcement | Yes | No | Caller wires |
| Prerequisites | Yes | No | Caller wires |
| Context compaction | Yes | Yes | Caller wires |
| RVM capability gate | Yes | No (Plane 1 only) | Caller wires |
| Witness emission | Yes | No (Plane 1 only) | Caller wires |
| Streaming | Token-by-token | Post-hoc SSE | Caller's responsibility |
| Tool execution | Yes | No (client executes) | No (caller executes) |

### 5.1 `WorkflowRunner` — Own the Loop
Forge owns LLM communication, guardrail policy, tool execution, RVM gating, and witness emission. You provide tools and a task. This is the **default mode for Loom-OS v2's Plane 2**.

```rust
use forge::WorkflowRunner;
let runner = WorkflowRunner::new(client, context_manager, rvm_gate, witness_emitter);
let result = runner.run(workflow, "{{TASK}}").await?;
```

### 5.2 Proxy — Drop-In, Zero Code Changes
Forge sits between any OpenAI-compatible client and your model server. The proxy applies **response-quality guardrails** (validation, rescue, retry, respond tool) without requiring workflow knowledge — step enforcement and prerequisites are unavailable because the chat-completions API carries no workflow structure. **Proxy mode runs in Plane 1 only** — it has no RVM gate because there is no RVM partition to gate against.

```bash
python -m forge.proxy --backend llamaserver --gguf {{MODEL_PATH}} --port 8081
# (Loom ships the Rust proxy binary; Python reference is upstream-only)
```

### 5.3 Middleware — Building Blocks for a Foreign Loop
Import guardrail components directly into your own orchestration loop. You control the loop; Forge validates responses, rescues malformed tool calls, enforces required steps, gates on capability, and emits witness records. This is the mode Loom uses when NullClaw owns the outer loop and Forge owns the inner reliability guarantees.

```rust
use forge::guardrails::{ResponseValidator, StepEnforcer, ErrorTracker, Nudge};
use forge::context::{ContextManager, TieredCompact};
use forge::loom::{RvmGate, WitnessEmitter};
```

---

## 6. Loom-OS v2 Bindings

This is the section that makes Forge a Loom artifact rather than a generic library. In a generic deployment, Forge is a crate. In Loom, Forge is a **runtime facet** governed by the PlaneSelector and the RVM substrate.

### 6.1 Plane Position
Forge runs **only in Plane 2**. It is not invoked in Plane 1 (the PWA shell runs WebLLM with its own lightweight validation, not the full guardrail stack). It does not run in Plane 3 (RVM is not an agent loop). A `RoutingDecision` with `plane = PwaLocal` bypasses Forge entirely.

### 6.2 RVM Gate Invocation
Every tool call passes through `RvmGate::check(facet, tool)` before execution. The gate:
1. Resolves the facet's capability mask from the RVM partition manifest.
2. Maps the tool to its required capability right (§6.3).
3. Fails closed if the mask does not contain the required right.
4. Emits a witness record with `result = denied` on failure.

### 6.3 Tool → Capability Mapping
| Tool class | Required right | Notes |
|---|---|---|
| `read_file`, `list_dir`, `retrieve` | `READ` | Default for all subagents |
| `write_file`, `edit_document` | `WRITE` | Requires parent's write scope |
| `exec_shell`, `run_command` | `EXECUTE` | Only granted to orchestrator by default |
| `spawn_subagent` | `GRANT_ONCE` | Non-transitive; a spawned subagent cannot spawn further by default |
| `delegate_task` | `GRANT` | Transitive; used only by orchestrator |
| `revoke_capability` | `REVOKE` | **Never granted to subagents** |
| `read_core`, `write_core` | `PROVE` | **Never granted to subagents**; Subconscious Core only |

A tool not in this table is rejected at manifest registration — it cannot be invoked, because Forge cannot map it to a capability right.

### 6.4 Degradation Matrix

| Host condition | Forge behavior |
|---|---|
| Tier `low` or `mid` | Full stack: validation, rescue, retry, step enforcement, compaction, RVM gate, witness |
| Tier `potato` (< 2GB) | **Validation-only mode**: no retry nudges (iteration cost exceeds budget), rescue parsing retained, compaction Tier 1 only, RVM gate retained (security is not optional) |
| No GPU, system RAM ≥ 3GB | Full stack; context budget derived from RAM, not VRAM |
| PWA shell (Plane 1) | Not invoked; shell uses its own lightweight validation |
| `{{DEGRADED_CONDITION}}` | `{{DEGRADED_BEHAVIOR}}` |

### 6.5 Witness Emission
Every Forge-wrapped call emits a **64-byte witness record** to the RVM witness chain:
```
seq: u64 · domain: PartitionId · syscall_class: u8
args_hash: [u8;16] · result: u8 · prev_hash: [u8;16] · this_hash: [u8;16]
```
Hash-chained, append-only, RVM-only write authority. Forge is the **producer**; RVM is the **authority**. A missing witness record for a completed action is a **security incident** (alert A-01).

---

## 7. Failure Taxonomy

| ID | Failure | Forge response | Never does |
|---|---|---|---|
| F-01 | Malformed tool call | Rescue parse → retry nudge → typed exception | Silently use a fallback tool |
| F-02 | Premature terminal call | Tiered step nudge → block terminal | Accept partial completion |
| F-03 | Retry budget exhausted | `ToolCallError` with full context | Return a "best effort" result |
| F-04 | Consecutive tool errors | `ErrorTracker` threshold → abort | Loop indefinitely |
| F-05 | VRAM overflow risk | Compaction before execution | Let the backend fall back to CPU silently |
| F-06 | User content would be truncated | Refuse; context-pressure UI | Drop user-authored text |
| F-07 | Backend adapter mismatch | `UnsupportedModelError` | Inherit backend defaults silently |
| F-08 | RVM capability denied | Fail closed; witness{result: denied} | Execute anyway or downgrade the right |
| F-09 | Witness emission failure | **Halt the task** (A-01) | Continue without audit |
| F-10 | Tool not in capability map | Reject at registration | Guess a capability right |

---

## 8. Metrics Emitted

Forge writes these to the local telemetry stream (`docs/Monitoring.md`):

| Metric | Type | Target |
|---|---|---|
| `forge.guardrail.rescue_total` | counter | — |
| `forge.guardrail.retry_nudge_total` | counter | — |
| `forge.guardrail.step_nudge_total` | counter | — |
| `forge.guardrail.abort_total` | counter | stable across phases |
| `forge.compact.events_total` | counter | — |
| `forge.compact.user_content_refusals` | counter | **0** |
| `forge.context.pressure_ratio` | gauge | < `{{PRESSURE_WARN}}` |
| `forge.loop.iterations_per_task` | histogram | p95 ≤ `{{ITER_P95}}` |
| `forge.rvm.denials_total` | counter | tracked per tool class |
| `forge.witness.emit_failures_total` | counter | **0** |

---

## 9. Placeholders & Open Decisions

| Placeholder | Meaning | Owner |
|---|---|---|
| `{{BOUNDARY}}` | AGPL isolation boundary for Sero-derived components | Legal |
| `{{RVM_VERSION}}` | Minimum RVM version Forge binds against | Architect |
| `{{MAX_CONSECUTIVE}}` | ErrorTracker abort threshold | Architect |
| `{{CTX_BUDGET}}` | Token budget derived from RAM/VRAM | Runtime |
| `{{ITER_P95}}` | Iteration ceiling target | Performance |
| `{{PRESSURE_WARN}}` | Context pressure warning ratio | Runtime |
| `{{DEGRADED_CONDITION}}` / `{{DEGRADED_BEHAVIOR}}` | Loom-specific degradation rule | Architect |

---

## 10. Residual Risk (Unresolved)

**Tool-description poisoning (T-04) is not solved by Forge.** The RVM gate enforces *whether* a tool can act; it does not solve *whether the agent was tricked into calling it*. A forged tool description in an MCP or WebMCP manifest can lead the model to request a legitimate capability against a malicious target. RVM's path-subset enforcement and Forge's capability mapping reduce the blast radius; neither eliminates the trust-channel problem. This is a **v2 blocker**, tracked in `docs/Security.md`, and must be re-reviewed before v3.

**The proxy mode has no RVM gate.** It runs in Plane 1 only, against a client-supplied tool executor. A deployment that uses proxy mode as its primary execution path is running without the capability substrate — acceptable only in single-user, fully-trusted deployments.

---

## 11. Install (Copy This File)

```bash
# The entire layer is this file.
cp forge.md <workspace-root>/forge.md
```

No build step. No registry. No install script. The file is the architecture; copying it is deploying it. When the agent reads `forge.md`, it reads the same contract a human reads — and when it rewrites a section, the rewrite is archived to `.history/forge.md/<timestamp>.md` before the new bytes land.

**Dependency check (guardrails-only feature):**
```
$ cargo tree --features guardrails-only --depth 1 | wc -l
29
```

No tokio. No axum. No reqwest. No Python. No Docker. A file is an app; installing it is just copying it.
