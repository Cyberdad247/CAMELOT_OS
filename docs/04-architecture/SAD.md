---
document_id: SAD-0001
artifact_type: SAD
version: 4.1.0
status: CANONICAL
authority_layer: L2
owner: merlin_omega
applies_to:
  - Camelot-OS
  - Cybertronia
  - Camelot-VPS
supersedes: []
related:
  - SRS-0001
  - NFR-CATALOG-0001
  - ADR-0003
implementation_state: COMPLETE
last_verified: 2026-10-04
traces:
  - PR-001
  - PR-002
contracts: []
code_paths:
  - control_plane/
  - 01_KERNEL/
  - 04_KINETIC/
tests:
  - tests/test_htmx_webgpu_and_jev.py
evidence: []
---

# System Architecture Document (SAD)
@ctx|camelot-os.dev/ukg/v10001/architecture/sad @typ|System_Architecture_Doc id|Ω_SAD_0001

## 1. The 7-Layer Septem Regna Architecture
```
L7: Modality Hypervisor & User Glass (HTMX, AION-HUD, WebGPU/Vulkan)
L6: Runic Router & Agent Council (Merlin, Helios, Boris, Codex, Sentinel)
L5: Security Perimeters & Z3 Proofs (Paladin Octem, Aegis Shield, WASM Sandboxes)
L4: Transport & Networking Mesh (Go Bifrost Bridge, mTLS, Tailscale Sockets)
L3: Cognitive Kernel & Memory Lattice (Ouroboros 1.58-bit SSM, 24D Leech Lattice)
L2: Kinetic Actuator & Hardware Engine (Rust 1.96, Zig IPC, Reya OS Daemons)
L1: Bare-Metal Substrate (Windows Host, Linux MicroVMs, CoW Memory Slabs)
```

## 2. Distributed Node Topologies & Dynamic Forefront Architecture
Camelot-OS operates on a **VPS-First Dynamic Architecture** governed by control_plane/dispatch/vps_fabric_toggle.py and control_plane/dispatch/vps_fallback_governing_law.py:

- **Primary Mode (TopologyMode.VPS_FOREFRONT)**:
  - **VPS Hub / Hermes Prime (100.110.180.18 / 162.35.107.134)**: Serves as the active SOVEREIGN_FOREFRONT_HUB. It hosts the central cognitive loop, persistent relational/vector state (Postgres/Qdrant), and 8.0 GB RAM capacity.
  - **Cybertronia (100.118.224.52)**: Operates as the EDGE_FABRIC_EXTENSION. It serves as the local kinetic hardware execution node, executing dispatched tasks within a strict 4.0 GB RAM boundary.
  - **Excalibur Mobile Sentinel (100.106.246.126)**: Mobile kinetic cockpit and biometric HITL approval terminal.

- **Dynamic Fallback Mode (TopologyMode.LOCAL_FOREFRONT)**:
  - **Automatic Failover**: If the Bifrost bridge socket or Tailscale link latency exceeds 2000ms or drops entirely, DynamicTopologyManager.trigger_local_fallback() elevates Cybertronia to SOVEREIGN_FOREFRONT_HOST.
  - **Bounded Outbox Invariant**: During offline fallback, all local mutations and outbound messages are buffered into SQLite WAL via BoundedEdgeOutbox (capped at 1,000 entries and <256 MB RSS), strictly preserving the 4.0 GB node ceiling.
  - **Zero-Loss Mesh Reconnection**: Once Tailscale/Bifrost heartbeat ping succeeds, the edge outbox drains in FIFO order with jittered exponential backoff, and 
estore_vps_forefront() re-establishes VPS primacy without state divergence.

## 3. Canonical 2-Strand HTMX Architecture
Aligned with the canonical specification at `https://htmx-docs.vercel.app/` and implemented via `control_plane/infra/htmx_server.py` (:8096) and `apps/bifrost/src/htmx_router.ts` (:3001):

### Strand 1: Pure Hypermedia Server (Zero Client JS Bloat)
- **HATEOAS State Transitions**: Backend directly renders semantic HTML fragments for DOM injection.
- **Declarative Interactivity**:
  - `hx-get="/docs/{doc}" hx-target="#content" hx-push-url="true"`: Instant sub-millisecond document swapping.
  - `hx-get="/docs/slabs" hx-trigger="load, every 5s" hx-target="#content"`: Live IPC memory slab inspection.
  - `hx-get="/docs/minerva" hx-target="#content"`: Project Minerva living empirical literature review, dynamic SVG forest plots, and Aoede S2S multi-speaker audio briefings.
  - `hx-post="/api/cloudbrain/search" hx-trigger="keyup changed delay:300ms" hx-target="#search-results"`: Debounced semantic search.
  - `hx-post="/api/mcp" hx-target="#mcp-stream" hx-swap="innerHTML"`: Live runic symbolect execution stream.
- **Branding & Theme Tokens**: Obsidian Void (`#050505`), Cinzel engraved headers, Luxora Gold (`#D4AF37`) highlights, and JetBrains Mono code blocks.

### Strand 2: Client WebGPU WGSL Tensor Offload
- **Client VRAM Vector Computation**: Mathematical operations for cosine vector similarity search are compiled to native WebGPU compute shaders (`COSINE_SIMILARITY_WGSL`).
- **Workgroup Topology**: 64-thread parallelized workgroups executed directly on client GPU hardware.
- **Host Resource Invariant**: Host CPU load = **0%**; Host RAM consumption = **0 MB**, ensuring strict edge compliance.

## 4. The 5 Pillars of HTMX HATEOAS Assimilation
Derived from canonical crystal `UKG_HTMX_HATEOAS_ASSIMILATION_v10001` (`03_VAULT/UKG/nodes/UKG_HTMX_HATEOAS_ASSIMILATION.toon`):

1. **Eradicate VDOM**: Replace virtual DOM diffing and heavy client JavaScript bundles with atomic HTML fragment swaps via `hx-swap`.
2. **Bifrost SSE Telemetry**: Maintain sub-50ms live telemetric streams through Server-Sent Events (`htmx-ext="sse"`) mounted on Bifrost Port `:3001`.
3. **Locality of Behavior (LoB)**: Graft user actions and agentic symbolect dispatches directly to DOM element definitions via declarative `hx-post="/api/mcp"`.
4. **Paladin Octem Security Gate**: Enforce Z3 formal theorem proofs and WASM32-WASI DOM sanitization prior to committing any dynamic HTML mutations.
5. **Living Scientific Evidence (Project Minerva)**: Mount continuous, PRISMA-compliant literature synthesis surfaces (`/htmx/minerva` and `/docs/minerva`) where empirical claims are isolated via LayerFS, proven via Z3, and pooled via random-effects meta-regression.

## 5. UI Verified-State Machine (8 Fail-Closed Badges)
In accordance with `docs/07-experience/VERIFIED-STATE-SEMANTICS.md`, frontend hypermedia strictly renders cryptographically verified badges:
1. `PENDING` — Awaiting lease clearance or Anya Gate evaluation.
2. `DENIED` — Rejected by Anya Gate or Sentinel invariant audit.
3. `APPROVED` — Validated and signed by human or automated policy.
4. `EXECUTING` — Active kinetic execution within WASM microVM sandbox.
5. `VERIFIED` — Proven by Z3 and recorded in authoritative provenance ledger.
6. `FAILED` — Kinetic run terminated due to exception or timeout.
7. `STALE` — Lease epoch expired or state superseded by newer receipt.
8. `REVOKED` — Manually or automatically revoked by Sentinel authority.

## 6. Hardware Scarcity Invariants (Global Law 03)
- **Camelot-OS Node Ceiling**: Strictly constrained to **4,096 MB RAM** max (Cybertronia Edge Node / Cleveland Anchor).
- **Sovereign Server Instance**: Constrained to **8,192 MB RAM** max (Bifrost Gateway / central DB / Core Hub).
- **PageKeeper Memory Governance**: `SquirePageKeeper` triggers proactive working-set compaction upon crossing 80.0% utilization.
- **Process Delta Invariant**: $\Delta M \le 0.12\text{ MiB}$ per microVM execution slice.

## 7. Sovereign Bare-Metal Polyglot Matrix: Optimization & Efficiency
To eliminate runtime interpreter drag and strictly enforce the 4.0 GB node RAM ceiling, the entire Camelot-OS infrastructure is mapped to five high-efficiency native compilation substrates:

```
┌────────────────────────────────────────────────────────────────────────┐
│             SOVEREIGN 5-PILLAR NATIVE COMPILATION MATRIX               │
├─────────────┬─────────────────────────────────┬────────────────────────┤
│ Language    │ Subsystem Domain & Role         │ Efficiency Invariant   │
├─────────────┼─────────────────────────────────┼────────────────────────┤
│ RUST        │ Security, Sandboxing & Proofs   │ 0-Cost Borrow Checker  │
│ GO          │ Bifrost Bridge, mTLS & Stream   │ <10ms Goroutine I/O    │
│ C++         │ BitNet b1.58 Ternary SIMD Math  │ Zero-Copy Native SIMD  │
│ MOJO        │ Cognitive Kernel & AI DAGs      │ Zero-GIL MLIR Pipeline │
│ VULKAN      │ Hardware GPU Compute & 3D HUD   │ 0 MB Host RAM VRAM     │
└─────────────┴─────────────────────────────────┴────────────────────────┘
```

### 1. Rust — L5 Security Perimeters & Kinetic WASM Sandbox
- **Aegis Shield & MicroVMs**: Isolates untrusted agent execution within WASM32-WASI microVMs.
- **Formal Verification Gate**: Powers the Paladin Octem Z3 theorem prover and Kyber-768 post-quantum cryptographic logic.
- **Zero-Cost Abstractions**: Compile-time borrow checking eliminates garbage collection latency and prevents memory safety vulnerabilities at zero runtime cost.

### 2. Go — L4 Transport, Bifrost Bridge & Telemetry Multiplexing
- **Bifrost Gateway (`:3001`)**: Multiplexes thousands of concurrent agent state synchronizations and WebSocket telemetry tunnels using lightweight goroutines.
- **mTLS Network Mesh**: Enforces mutual TLS zero-trust network boundaries across Cybertronia, Hermes Prime, and Excalibur Edge with sub-10ms packet dispatch.
- **HTMX Server-Sent Events (SSE)**: Streams real-time agentic telemetry directly to browser hypermedia without virtual DOM drag.

### 3. C++ — L1/L2 Substrate & Hardware Tensor Engine
- **BitNet b1.58 Ternary Matrix Engine (`bitnet.cpp`)**: Executes ultra-quantized ternary matrix additions (`{-1, 0, 1}`) using AVX2/AVX-512 and ARM NEON hardware vector instructions.
- **Zero-Copy Memory Linkage**: Native dynamic libraries provide sub-microsecond vector operations without intermediate memory allocations or serialization overhead.

### 4. Mojo — L3 Cognitive Kernel & MLIR Vectorization
- **Eradication of Python GIL**: Completely eliminates the Global Interpreter Lock from high-frequency agent control loops.
- **Hardware-Vectorized MLIR Pipelines**: Compiles System-2 reasoning DAGs down to Multi-Level Intermediate Representation (MLIR) machine code, matching C performance with expressive syntax.

### 5. Vulkan — L7 Ethereal & GPU Hardware Acceleration
- **Cross-Platform GPU Compute**: Leverages Vulkan 1.4 compute pipelines without proprietary CUDA driver bloat.
- **Ouroboros SSM Recurrence**: Offloads state-space recurrence and Leech Lattice vector quantization directly into client GPU VRAM.
- **3D Spatial HUD**: Renders the 120fps WorldTree visual interface with zero CPU utilization and zero host RAM overhead.

### ⚡ Rule 7 Mandate: Absolute Zero-Interpreter Drag
All hotpath operations across Camelot-OS strictly forbid unoptimized interpreted execution. Python and Node.js are restricted to peripheral CLI glue, developer tooling, and non-blocking administrative shims. All production hotpaths run 100% on native compiled machine code.
