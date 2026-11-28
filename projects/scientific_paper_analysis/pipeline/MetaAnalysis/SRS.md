# Software Requirements Specification (SRS): MetaAnalysis Module

**Document ID:** MINERVA-SRS-METAANALYSIS  
**Module Name:** `pipeline/MetaAnalysis`  
**Role:** Statistical Effect-Size Pooling, Heterogeneity & Bias Auditing  
**Status:** RATIFIED  

---

## 1. Functional Requirements (FR)

- **FR-MetaAnalysis-01 (Payload Ingress & Schema Validation):**
  The component must ingest input messages matching the `IMetaAnalysisPayload` schema and validate strict typing within $\le 250\text{ms}$. Any payload failing schema constraints must be rejected with an `INVALID_PAYLOAD_SCHEMA` error code and quarantined.
- **FR-MetaAnalysis-02 (Deterministic Execution & Core Transformation):**
  The module must execute its core transformation (Hedges' g calculation, DerSimonian-Laird random effects pooling, and Egger's regression) deterministically. Given identical input bits, the emitted output artifact digest must be 100% reproducible.
- **FR-MetaAnalysis-03 (Error Containment & Dead-Letter Isolation):**
  Any unexpected internal panic, timeout, or external process failure must be caught by an isolated circuit-breaker without crashing the host worker daemon. Failed jobs must be emitted to `03_VAULT/quarantine/metaanalysis_dead_letter.jsonl`.
- **FR-MetaAnalysis-04 (Telemetry & Observability Emission):**
  The module must report execution metrics (`latency_ms`, `input_bytes`, `output_bytes`, `heap_rss_mb`) to the Prometheus exporter on every invocation.

---

## 2. Non-Functional Requirements (NFR)

- **NFR-MetaAnalysis-01 (Memory Ceiling):** Private heap memory utilization must never exceed **$512\text{ MB}$**, guaranteeing compliance with the global **$4,096\text{ MB}$** node limit.
- **NFR-MetaAnalysis-02 (Concurrency):** Must support thread-safe parallel processing across at least 4 concurrent worker threads.
- **NFR-MetaAnalysis-03 (Idempotency):** Duplicate processing of the same paper digest must return the cached output without re-executing heavy computation.
