# Technology Stack Specification

**Document ID:** MINERVA-DOC-009  
**Version:** 2.0.0-EXPANDED  
**Status:** APPROVED  

---

## 1. Comprehensive Technology & Framework Matrix

| Subsystem | Component | Technology / Library | Pinned Version | Architectural Justification |
| :--- | :--- | :--- | :--- | :--- |
| **Control Plane** | Async Dispatcher | Python `asyncio` | `3.13.2+` | Native sub-millisecond coroutine scheduling |
| **Sandboxing** | Ephemeral File System | `crates/camelot-layerfs` | `0.1.0` (Rust 1.96) | Zero-copy CoW memory overlays; whiteout deletion |
| **PDF Extraction**| Document Layout | GROBID | `0.8.1` | TEI-XML extraction with high academic fidelity |
| **Math Proofing** | First-Order Logic | Z3 Theorem Prover | `4.13.0` | Formal verification of degrees-of-freedom invariants |
| **Tabular Store** | Analytical Engine | DuckDB | `1.1.0` | In-process vectorized OLAP queries on Parquet files |
| **Vector Index**  | Semantic Memory | SQLite-vec (`MemCastle`) | `0.1.6` | Lightweight, embedded KNN search ($< 50	ext{ms}$) |
| **Graph DB**      | Temporal Graph | Graphiti | `0.3.2` | Bi-temporal entity-relation-entity indexing |
| **Web Gateway**   | HATEOAS Gateway | Express / HTMX | `4.19.2` / `2.0.2` | Zero-bundle-overhead hypermedia interactions |
| **Voice Synthesis**| Duplex S2S Audio | Aoede S2S / Piper | Native Go / Python | Real-time multi-speaker conversational podcast briefs |
| **Mesh Transport**| Network Perimeter | Tailscale WireGuard | `1.76.0+` | Zero-trust encrypted mTLS interconnectivity |

---

## 2. Hardware Allocation & Resource Bounds
- **Local Ingress Worker (`cybertronia`):** 4 CPU Cores, 4,096 MB RAM max, 100 GB NVMe scratch space.
- **Sovereign VPS Hub (`vps-camelot-hub` / `100.110.180.18`):** 8 CPU Cores, 8,192 MB RAM max, 200 GB NVMe, hosting Aoede S2S (:7680) and Bifrost Gateway (:3001).
