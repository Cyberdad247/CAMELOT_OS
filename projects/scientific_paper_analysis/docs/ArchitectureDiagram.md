# System Architecture Diagram & Topology Specification

**Document ID:** MINERVA-DOC-008  
**Pattern:** Event-Driven Micro-Pipelines with Ephemeral CoW Sandboxes  
**Status:** APPROVED  

---

## 1. End-to-End System Component Topology

```mermaid
flowchart TB
    subgraph INGRESS_INGESTION["1. Ingress & Acquisition Subsystem (Lady Apis)"]
        direction TB
        A1["arXiv Harvester Daemon"]
        A2["IEEE Xplore Harvester"]
        A3["PubMed / Europe PMC"]
        A4["OpenAlex Harvester"]
        RATE["Adaptive Token-Bucket Limiter"]
        A1 --> RATE
        A2 --> RATE
        A3 --> RATE
        A4 --> RATE
    end

    subgraph ISOLATION_RUNTIME["2. Ephemeral Sandbox & Layout Normalization (Sir Codex)"]
        direction TB
        CAS["SHA-256 CAS Hasher"]
        LFS["crates/camelot-layerfs<br/>Copy-on-Write Memory Jail"]
        GROB["Containerized GROBID 0.8.1"]
        AST["LaTeX Math AST Extractor"]
        TAB["Tabular Struct Parser"]
        RATE --> CAS --> LFS --> GROB
        GROB --> AST
        GROB --> TAB
    end

    subgraph REASONING_CORE["3. Cognitive Reasoning & Invariant Prover (Merlin Ω & Anya Gate)"]
        direction TB
        Z3["Z3 Theorem Prover (4.13.0)"]
        GRIM["GRIM / SPRITE Consistency Checker"]
        LLM1["Claude 3.5 Sonnet (Temp=0.0)"]
        LLM2["Gemini Pro (Temp=0.0)"]
        ARB["Kappa Arbitration Gate (>= 0.85)"]
        
        AST --> Z3
        TAB --> GRIM
        GROB --> LLM1
        GROB --> LLM2
        LLM1 --> ARB
        LLM2 --> ARB
    end

    subgraph STORAGE_BUS["4. Sovereign Storage Bus & Memory Cascade"]
        direction TB
        OASIS["apps/bifrost/src/oasis_holon_adapter"]
        PARQ["DuckDB / Parquet Cold Store"]
        MEM["MemCastle SQLite-vec KNN (Tier 2)"]
        GRAPH["Graphiti Temporal Graph DB (Tier 3)"]
        
        ARB --> OASIS
        Z3 --> OASIS
        OASIS --> PARQ
        OASIS --> MEM
        OASIS --> GRAPH
    end

    subgraph PRESENTATION_SURFACE["5. Dissemination & Presentation (Sir Sonus & Helios)"]
        direction TB
        BIFROST["Bifrost Gateway (:3001)"]
        HTMX["HTMX HATEOAS Cockpit (/htmx/minerva)"]
        AOEDE["OmniVoice Aoede S2S (:7680)"]
        MOBILE["Excalibur Mobile Cockpit (100.106.246.126)"]
        
        GRAPH --> BIFROST
        PARQ --> BIFROST
        BIFROST --> HTMX
        HTMX --> AOEDE
        HTMX --> MOBILE
    end

    ISOLATION_RUNTIME --> REASONING_CORE
    REASONING_CORE --> STORAGE_BUS
    STORAGE_BUS --> PRESENTATION_SURFACE
```

---

## 2. Memory Isolation & Hardware Envelopes
In strict compliance with **Camelot-OS Global Knight Law 03**:
- **Distributed Ingress & Parser Nodes:** Enforced maximum ceiling of **4,096 MB RAM** (4 GB). Any node crossing 3,800 MB triggers proactive working-set trimming, memory-mapped cache evictions, and garbage collection.
- **Sovereign Server Hub (VPS KVM563):** Allocated up to **8,192 MB RAM** (8 GB) to accommodate multi-model context buffering, DuckDB columnar aggregation, and dual-speaker Aoede S2S audio synthesis.
