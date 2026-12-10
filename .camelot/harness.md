---
@context: "https://camelot-os.dev/ukg/v10001/vfs/harness"
@type: "Execution_Harness_Specification"
id: "PILL_WASM_SANDBOX_HARNESS_vMAX"
version: "vMAX-20261110"
authority: "SIR_CODEX ⊕ SIR_OCTAVIAN"
status: "ARMED"
---

# ⚡ HARNESS.MD — ZERO-DOCKER WASM/PILL EXECUTION SANDBOX

## 1. RUNTIME ISOLATION & RESOURCE CEILINGS
- **Isolation Mode:** Native WASM32-WASI runtime via Wasmtime / microVM Pills (Zero heavy Docker daemon overhead).
- **Per-Task Memory Ceiling:** Strict \(\le 72\text{ MB}\) RSS per task runner instance.
- **Node Memory Boundary:** Strict \(\le 4.0\text{ GB}\) (4096 MB) RSS for any Camelot-OS distributed node / edge drone / local worker.
- **Server Memory Boundary:** Strict \(\le 8.0\text{ GB}\) (8192 MB) RSS reserved exclusively for the central sovereign server (Bifrost Gateway / DB).
- **Control Plane Kernel Ceiling:** \(\le 16\text{ MB}\) resident memory for orchestrator apex.

## 2. EXECUTION HARNESS CONTRACT
- **Smallest Shippable Unit (SSU):** All code modifications, AST refactorings, and distillations are packaged as minimal, atomic patches or immutable crystals.
- **Git Worktree Isolation:** Experimental and multi-branch audits run inside ephemeral git worktrees under `.worktrees/`.
- **Zero Disk Leakage:** Ephemeral execution state writes exclusively to `tmpfs` / in-memory RAM buffers via `memfd_create`.
- **Process Supervision:** Governed by `janitord` and `Lukas_Ω` bare-metal PID monitoring with sub-5ms heartbeat tripwires and auto-reaping.

## 3. ZERO HOT-PATH BLOAT
- Performance-critical hot paths enforce 0% Python/Node runtime execution; 100% native Rust, Go, WASM, and systemd daemons.
- Python and Node are restricted to control plane orchestration, schema validation, and Next.js PWA presentation layers.
