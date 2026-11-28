# Software Requirements Specification (SRS): Extraction Module

**Document ID:** MINERVA-SRS-EXTRACTION  
**Module Name:** `pipeline/Extraction`  
**Role:** Paper Ingestion, Ephemeral LayerFS Sandboxing & Layout Parsing  
**Status:** RATIFIED  

---

## 1. Functional Requirements (FR)

- **FR-Extraction-01 (Payload Ingress & Schema Validation):**
  The component must ingest input messages matching the `IExtractionPayload` schema and validate strict typing within $\le 250\text{ms}$. Any payload failing schema constraints must be rejected with an `INVALID_PAYLOAD_SCHEMA` error code and quarantined.
- **FR-Extraction-02 (Deterministic Execution & Core Transformation):**
  The module must execute its core transformation (PDF parser sandboxing, GROBID TEI-XML extraction, and mathematical AST tokenization) deterministically. Given identical input bits, the emitted output artifact digest must be 100% reproducible.
- **FR-Extraction-03 (Error Containment & Dead-Letter Isolation):**
  Any unexpected internal panic, timeout, or external process failure must be caught by an isolated circuit-breaker without crashing the host worker daemon. Failed jobs must be emitted to `03_VAULT/quarantine/extraction_dead_letter.jsonl`.
- **FR-Extraction-04 (Telemetry & Observability Emission):**
  The module must report execution metrics (`latency_ms`, `input_bytes`, `output_bytes`, `heap_rss_mb`) to the Prometheus exporter on every invocation.

---

## 2. Non-Functional Requirements (NFR)

- **NFR-Extraction-01 (Memory Ceiling):** Private heap memory utilization must never exceed **$512\text{ MB}$**, guaranteeing compliance with the global **$4,096\text{ MB}$** node limit.
- **NFR-Extraction-02 (Concurrency):** Must support thread-safe parallel processing across at least 4 concurrent worker threads.
- **NFR-Extraction-03 (Idempotency):** Duplicate processing of the same paper digest must return the cached output without re-executing heavy computation.
