# System Architecture Document: Camelot-VPS Hub

## 1. Component DAG

```mermaid
graph TD
    Browser[Operator Browser / VNC]
    Bifrost[Bifrost Hub]
    Console[Operator Console HTMX]
    WorldTree[World Tree Service]
    Neo4j[(Neo4j)]
    Qdrant[(Qdrant)]
    Multivoice[Multivoice Bridge]
    Hermes[Hermes Adapter]
    VFS[VFS Guardian]
    Receipts[Receipt Ledger]
    Gideon[Gideon Verifier]
    Ollama[Ollama]
    NCNN[NCNN Inference]

    Browser --> Bifrost
    Bifrost --> Console
    Bifrost --> WorldTree
    WorldTree --> Neo4j
    WorldTree --> Qdrant
    Bifrost --> Multivoice
    Bifrost --> Hermes
    Hermes --> Ollama
    Hermes --> NCNN
    Bifrost --> VFS
    VFS --> Receipts
    VFS --> Gideon
```

## 2. Deployment Topology

- **VPS:** InterServer KVM, Ubuntu 22.04/24.04, 8GB RAM, 2+ vCPU.
- **VNC:** TightVNC :1, UFW allow from IPv6 `2603:6010:fb00:2e52:8831:f263:3cd7:1bfb` only.
- **Services:** systemd units for Bifrost, WorldTree, Multivoice, Hermes, VFS, Receipts, Gideon.

## 3. Sovereign 5-Pillar Polyglot Architecture & Subsystem Mapping

In strict compliance with Camelot-OS Global Laws and the Bare-Metal Polyglot Matrix, the VPS Hub executes entirely across five high-efficiency native compilation substrates (Zero Docker / 0% unoptimized interpreted hotpath):

```
┌────────────────────────────────────────────────────────────────────────┐
│               VPS KVM563 SOVEREIGN COMPILATION MATRIX                  │
├─────────────┬─────────────────────────────────┬────────────────────────┤
│ Language    │ VPS Subsystem Services          │ Role & Bound           │
├─────────────┼─────────────────────────────────┼────────────────────────┤
│ RUST        │ gideon, sentinel, node-agent,   │ L5 Security, Sandboxes │
│             │ receipt-service, vfs-guardian   │ & Formal Z3 Proofs     │
├─────────────┼─────────────────────────────────┼────────────────────────┤
│ GO          │ bifrost-hub, task-scheduler,    │ L4 Transport, mTLS &   │
│             │ world-tree-api, hermes-adapter  │ HTMX SSE Multiplexing  │
├─────────────┼─────────────────────────────────┼────────────────────────┤
│ C++         │ bitnet-worker (bitnet.cpp)      │ L1/L2 1.58b SIMD Math  │
├─────────────┼─────────────────────────────────┼────────────────────────┤
│ MOJO        │ System-2 Cognitive Inference    │ L3 MLIR Zero-GIL Logic │
├─────────────┼─────────────────────────────────┼────────────────────────┤
│ VULKAN      │ WorldTree 3D HUD & Compute      │ L7 VRAM GPU Offload    │
└─────────────┴─────────────────────────────────┴────────────────────────┘
```

### Subsystem Allocations:
1. **Rust (L5 Security & Formal Sandboxing):**
   - `apps/gideon`: Neurosymbolic Z3 theorem prover and safety validator.
   - `apps/sentinel`: Zero-trust capability lease and cryptographic fence guardian.
   - `apps/node-agent`: WASM32-WASI sandbox execution (<64MB linear memory per cell).
   - `apps/receipt-service`: Immutable SHA-256 cryptographic audit ledger.
   - `apps/vfs-guardian`: Position-addressed virtual filesystem security filter.

2. **Go (L4 High-Concurrency Transport):**
   - `apps/bifrost-hub`: Central mTLS gateway and agent switchboard on port `:3001`.
   - `apps/task-scheduler`: Low-overhead goroutine DAG task scheduler.
   - `apps/world-tree-api`: High-throughput JSON and graph streaming API.
   - `apps/operator-console`: Native Go HTTP and HTMX hypermedia server.
   - `adapters/hermes-adapter`: High-speed trajectory bridge for Hermes Prime.

3. **C++ (L1/L2 High-Throughput Matrix SIMD):**
   - `apps/bitnet-worker`: Native C++ binary executing ternary 1.58-bit matrix additions (`{-1, 0, 1}`) with AVX2/AVX-512 SIMD vectorization and zero heap allocations.

4. **Mojo (L3 Cognitive Kernel & MLIR Vectorization):**
   - Eradicates Python GIL for background trajectory planning, multi-agent arbitration, and high-frequency System-2 decision loops.

5. **Vulkan / WebGPU (L7 Acceleration & Spatial HUD):**
   - Renders 3D WorldTree spatial visualizer and executes vector cosine similarity compute shaders directly in client VRAM, offloading host compute.

## 4. 8GB Sovereign Server Scarcity Protocol (Global Law 03)
The VPS Hub enforces strict memory governance via Linux `cgroups v2` systemd slices:
- `camelot-critical.slice`: `896M - 1152M` (Bifrost, Sentinel, VFS Guardian)
- `camelot-control.slice`: `768M - 1024M` (Task DAG, Operator Console)
- `camelot-data.slice`: `2304M - 3072M` (PostgreSQL RLS, Qdrant Vector Engine)
- `camelot-workers.slice`: `1536M - 2304M` (BitNet C++ Worker, Hermes Prime)
- **Total Ceiling**: Strictly capped at **8,192 MB RAM** max with automated memory page compaction.
