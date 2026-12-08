---
title: "v10002-CYBERTRONIA Bare-Metal Scalability Implementation Blueprint"
author: "ANYA_OMEGA & SIR_HELIOS (Bio-Kinetic Swarm)"
updated: 2026-12-08
status: live
version: "v10002-CYBERTRONIA"
---

# v10002-CYBERTRONIA — Bare-Metal Scalability Implementation Blueprint (DAG)

> Enforces **No-Docker Bare-Metal Law** and **Global Law 03** (Node ≤ 4,096 MB | Server ≤ 8,192 MB).

## 1. Execution DAG Topology

```mermaid
flowchart LR
  W0["Wave 0: Blueprint, tasks.md, verification.md"]
  W1A["Wave 1A (Formica): PageKeeper Adaptive Backpressure"]
  W1B["Wave 1B (Castor): SQLite WAL Atomic Job Queue"]
  W1C["Wave 1C (Arachne): MemCastle Hybrid FTS5 + Vector RRF"]
  W2["Wave 2 (Integration): Wire Backpressure into worker.py & cognitive_service.py"]
  W3["Wave 3 (Sentinel Gate): Pytest + Lockbox + Probes + Doc-Check + Ledger Push"]

  W0 --> W1A
  W0 --> W1B
  W0 --> W1C
  W1A --> W2
  W1B --> W3
  W1C --> W3
  W2 --> W3
```

## 2. Workstream Contracts (Zero-Overlap Parallel Tracks)

| Node | Squire | Owned Files | Deliverable |
|---|---|---|---|
| **W1A** | Formica | `squires/pagekeeper.py`, `tests/test_squire_pagekeeper.py` | `can_admit(priority, max_concurrency)` 3-tier RAM admission gate (`<80%` full, `80–90%` throttle=1 & defer P3+, `>=90%` shed P2+ while keeping P0/P1 alive) |
| **W1B** | Castor | `control_plane/infra/sqlite_queue.py`, `tests/test_sqlite_queue.py` | Zero-daemon SQLite WAL ACID queue (`enqueue`, `claim` via `BEGIN IMMEDIATE`, `complete`, `fail`, `reclaim_expired`, dead-letter transitions, `stats`) |
| **W1C** | Arachne | `control_plane/infra/memcastle.py`, `tests/test_memcastle.py` | FTS5 virtual table (`mc_fts`) + `hybrid_search(query, k)` Reciprocal Rank Fusion (RRF) over `sqlite-vec` KNN + BM25, backward-compatible with `search()` |
| **W2** | Conductor | `control_plane/worker.py`, `control_plane/infra/cognitive_service.py` | Enforce `PageKeeper.can_admit()` in `run_watch()` and `POST /forage` (`503 Retry-After: 15` under `>=90%` RAM pressure) |
| **W3** | Sentinel | `tasks.md`, `docs/verification.md`, `PROVENANCE_LEDGER.md` | Full pytest + Lockbox 12/12 + Probes 4/4 + Doc-Check 4/4 + ledger reconcile + git push |
