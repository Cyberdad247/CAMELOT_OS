# Software Requirements Specification (SRS): CitationParsing Module

**Document ID:** MINERVA-SRS-CITATIONPARSING  
**Module Name:** `pipeline/CitationParsing`  
**Role:** Reference Graph Resolution & Citation Context Extraction  
**Status:** RATIFIED  

---

## 1. Functional Requirements (FR)

- **FR-CitationParsing-01 (Payload Ingress & Schema Validation):**
  The component must ingest input messages matching the `ICitationParsingPayload` schema and validate strict typing within $\le 250\text{ms}$. Any payload failing schema constraints must be rejected with an `INVALID_PAYLOAD_SCHEMA` error code and quarantined.
- **FR-CitationParsing-02 (Deterministic Execution & Core Transformation):**
  The module must execute its core transformation (Cross-reference resolution, DOI unravelling, and in-text citation sentiment/stance analysis) deterministically. Given identical input bits, the emitted output artifact digest must be 100% reproducible.
- **FR-CitationParsing-03 (Error Containment & Dead-Letter Isolation):**
  Any unexpected internal panic, timeout, or external process failure must be caught by an isolated circuit-breaker without crashing the host worker daemon. Failed jobs must be emitted to `03_VAULT/quarantine/citationparsing_dead_letter.jsonl`.
- **FR-CitationParsing-04 (Telemetry & Observability Emission):**
  The module must report execution metrics (`latency_ms`, `input_bytes`, `output_bytes`, `heap_rss_mb`) to the Prometheus exporter on every invocation.

---

## 2. Non-Functional Requirements (NFR)

- **NFR-CitationParsing-01 (Memory Ceiling):** Private heap memory utilization must never exceed **$512\text{ MB}$**, guaranteeing compliance with the global **$4,096\text{ MB}$** node limit.
- **NFR-CitationParsing-02 (Concurrency):** Must support thread-safe parallel processing across at least 4 concurrent worker threads.
- **NFR-CitationParsing-03 (Idempotency):** Duplicate processing of the same paper digest must return the cached output without re-executing heavy computation.
