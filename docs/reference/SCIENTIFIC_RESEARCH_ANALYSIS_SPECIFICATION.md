# SPDX-License-Identifier: MIT
# Camelot-OS Scientific Research Paper Analysis Engine (Project Minerva / Lady Apis Scholastic)
# Master Architectural & Technical Documentation Suite
@ctx|camelot-os.dev/ukg/v10001/science/minerva @typ|Master_Specification id|Ω_MINERVA_SPEC_V10001

---

## 🏛️ Executive Summary & Governance Charter

### 1.1 Project Mission
The **Camelot-OS Scientific Research Paper Analysis Engine** (codenamed **Project Minerva**) is an autonomous, multi-modal, end-to-end scientific intelligence and evidence synthesis platform. It is engineered to ingest, deconstruct, verify, cross-reference, and synthesize complex scientific literature across computer science, biomedicine, genomics, and chemistry into living knowledge tissues and interactive voice council debates.

### 1.2 Knight Governance Matrix
| Knight ID | Substrate / Engine | Role & Operational Boundary |
| :--- | :--- | :--- |
| **LADY_APIS** | Bio-Kinetic Swarm / NullClaw | **The Scholastic Forager**: Autonomous multi-database retrieval across arXiv, bioRxiv, Europe PMC, PubMed, and OpenAlex. |
| **MERLIN_Ω** | Gemini Pro / Claude Opus | **Cognitive Simulator & DAG Reasoner**: Deconstructs research hypotheses, claims, methodologies, and statistical validity into dependency graphs. |
| **ANYA_Ω** | Sovereign Lattice Gate | **Modality Hypervisor & Entropy Scythe**: Validates paper extractions against factual ground truth, strips conversational noise, enforces zero-bypass verification. |
| **SIR_HELIOS** | FastMCP / Gemini 3.8 Flash | **CloudBrain Sentinel & Telemetry**: Dynamic synchronization into NotebookLM WorldTree (`a0a4bfb9-e847-4c38-be39-7aee398f0795`) and MemCastle SQLite-vec KNN. |
| **SIR_SONUS** | Go WebSocket / Aoede S2S | **Audio Dissemination Sentinel**: Renders multi-knight academic debates and podcast syntheses via VPS Sovereign Hub on port `:7680`. |
| **SIR_CODEX** | WASM32-WASI / LayerFS | **Kinetic Extraction Sandbox**: Executes untrusted document parsing and formula OCR inside ephemeral copy-on-write sandboxes. |

### 1.3 Resource Governance & Scarcity Protocol (Global Law 03)
- **Camelot-OS Node Ceiling (4 GB RAM Max)**: All edge ingestion drones, browser clients, and local parsing sandboxes are strictly bounded to **4,096 MB RAM** (4 GB). Working sets are actively trimmed via memory throttling and cache pruning.
- **Camelot-OS Server Allowance (8 GB RAM Max)**: The central sovereign server instance (`vps-camelot-hub` / `100.110.180.18`) is allocated up to **8,192 MB RAM** (8 GB) to handle multi-document context buffering, large language model inference relays, and Qdrant vector indexing.

---

## 📋 Business Requirements Document (BRD)

### 2.1 The Problem Statement
Modern scientific literature is expanding exponentially (>2.5 million papers published annually). Researchers and enterprises face critical bottlenecks:
1. **Literature Overload**: Inability to synthesize cross-disciplinary insights across dispersed silos (arXiv, bioRxiv, PubMed, IEEE).
2. **The Reproducibility Crisis**: Over 70% of researchers fail to reproduce another scientist's experiments due to obscure methodology descriptions, unreported parameters, and statistical anomalies (p-hacking).
3. **Multi-Modal Fragmentation**: Crucial evidence is trapped inside complex raster figures, unindexed supplementary PDFs, chemical SMILES, and 3D macromolecular coordinate files (PDB/mmCIF).
4. **Cloud API Token Inflation**: Relying on commercial cloud LLM APIs to read full-text papers costs thousands of dollars per week and exposes proprietary research to third-party data harvesters.

### 2.2 Core Business Objectives
- **BO-1 (Autonomous Cross-Silo Discovery)**: Discover and rank all relevant papers across 5+ academic repositories in <10 seconds.
- **BO-2 (Deep Methodological Verification)**: Automatically audit statistical claims, sample sizes, and p-values to calculate a Reproducibility Confidence Score (RCS).
- **BO-3 (Multi-Modal Synthesis)**: Extract and resolve text, formulas (LaTeX/MathML), chemical structures (SMILES/InChI), and biological targets (UniProt/AlphaFold) into a unified semantic graph.
- **BO-4 (Zero-Cost Sovereign Execution)**: Execute 100% of routine ingestion, vector embedding, and audio rendering on sovereign self-hosted infrastructure (`vps_sovereign_hub` tier) at $0.00 commercial API cost.

---

## 🎯 Product Requirements Document (PRD)

### 3.1 Target Personas
- **Dr. Linnea Vance (Principal Investigator / Academic PI)**: Needs rapid state-of-the-art literature mapping, novelty verification, and hypothesis stress-testing.
- **Marcus Chen (Lead Bio-ML Engineer)**: Needs automated extraction of model architectures, training hyperparameters, and benchmark metrics from PDF tables.
- **Sarah Al-Mansoor (R&D Director)**: Requires executive voice summaries and audio podcast digests during commutes, with immediate access to grounded source citations on mobile.

### 3.2 Epic & Feature Architecture

```mermaid
flowchart TD
    subgraph Ingestion ["Epic 1: Multi-Source Discovery"]
        E1A["arXiv / bioRxiv APIs"]
        E1B["Europe PMC / PubMed"]
        E1C["OpenAlex / CrossRef"]
    end

    subgraph Parsing ["Epic 2: Multi-Modal Extraction"]
        E2A["LayerFS Isolated Sandbox"]
        E2B["LaTeX / MathML OCR"]
        E2C["Table & Figure Vectorizer"]
        E2D["Biochemical Entity Resolver"]
    end

    subgraph Reasoning ["Epic 3: Deep Evidence & Validation"]
        E3A["Claim & Evidence Extraction"]
        E3B["Statistical Validity & P-Value Audit"]
        E3C["Reproducibility Scorecard (RCS)"]
    end

    subgraph Crystallization ["Epic 4: Living Memory & Knowledge Graph"]
        E4A["Graphify Triplet Extraction"]
        E4B["MemCastle SQLite-vec KNN"]
        E4C["NotebookLM WorldTree Mirror"]
        E4D["Immutable VKG Crystal Forge"]
    end

    subgraph Presentation ["Epic 5 & 6: Voice & PWA Cockpit"]
        E5A["Aoede Multivoice S2S (:7680)"]
        E5B["Interactive Council Podcasts"]
        E6A["Next.js 14 Grounded PDF Viewer"]
        E6B["Excalibur Mobile HTMX HUD"]
    end

    Ingestion --> Parsing --> Reasoning --> Crystallization --> Presentation
```

---

## ⚙️ System Requirements Specification (SRS)

### 4.1 Functional Requirements (FR)
- **FR-01 (Federated Ingestion)**: Ingest literature by DOI, PMID, arXiv ID, URL, or local PDF upload.
- **FR-02 (CoW Ephemeral Sandboxing)**: All untrusted PDF unpacking, font rasterization, and WASM rendering MUST occur in ephemeral LayerFS copy-on-write workspaces to protect host perimeters.
- **FR-03 (Equation & Symbol Parsing)**: Translate all inline and block equations into standard LaTeX and MathML trees.
- **FR-04 (Biochemical Entity Linking)**: Automatically resolve protein names to UniProt IDs, chemical compounds to PubChem CIDs / ChEMBL IDs, and genetic variants to dbSNP rsIDs.
- **FR-05 (Claim-Evidence Extraction)**: Deconstruct prose into discrete triplets: `(Hypothesis/Claim, Supporting Evidence, Methodology Context)`.
- **FR-06 (Graphify Triplet Synthesis)**: Normalize all findings into deterministic `(head, relation, tail)` triplets and append to Graphiti temporal databases.
- **FR-07 (VKG Crystal Finalization)**: Quantize research digests into Triple-QFT Symbolect anchor tokens and forge immutable `.vkg` and `.toon` crystal artifacts in `03_VAULT/`.
- **FR-08 (Duplex Audio Dissemination)**: Generate full multi-speaker council debates between Lady Apis and Merlin Ω via the VPS Aoede S2S service (`100.110.180.18:7680`).

### 4.2 Non-Functional Requirements (NFR)
- **NFR-01 (Latency)**: Paper parsing < 3,000ms; Claim extraction < 4,500ms; Real-time duplex voice latency < 120ms.
- **NFR-02 (Memory Bounds - Global Law 03)**:
  - Local Edge Worker Node: **≤ 4,096 MB RAM**.
  - Sovereign VPS Hub: **≤ 8,192 MB RAM**.
- **NFR-03 (Deterministic Provenance)**: Every paper analyzed MUST generate an immutable ledger entry in `PROVENANCE_LEDGER.md` with SHA-256 verification hashes.
- **NFR-04 (Air-Gap Privacy)**: Proprietary manuscripts marked `CONFIDENTIAL` or containing unpublished patent claims must route exclusively through local offline models (SmolLM3 / Kokoro ONNX) without outbound cloud telemetry.

---

## 🏗️ System Architecture Document (SAD)

### 5.1 Macro-Architecture & Component Topology

```mermaid
graph TB
    subgraph ClientLayer ["Client & Edge Surfaces"]
        PWA["Next.js 14 PWA Shell (:3000)<br/>Grounded PDF Canvas & Bento"]
        EXC["Excalibur S26 Ultra Cockpit<br/>HTMX Real-time Telemetry Strip"]
    end

    subgraph GatewayLayer ["Bifrost Sovereign Gateway (:3001)"]
        WS["mTLS WebSocket Stream"]
        OASIS["OASIS Holon Auto-Failover<br/>(SQLite ➔ Mongo ➔ IPFS)"]
        VOICE_BRIDGE["VPS Voice Relay Bridge"]
    end

    subgraph CoreEngine ["Control Plane & Reasoning Apex"]
        GATE["ANYA_Ω: Invariant Gate & AST Linter"]
        SIM["MERLIN_Ω: Cognitive DAG Simulator"]
        FORAGER["LADY_APIS: Multi-Repository Forager"]
        LAYERFS["LayerFS: Ephemeral CoW Workspace<br/>(crates/camelot-layerfs)"]
    end

    subgraph MemoryCascade ["4-Tier Hybrid Memory Cascade"]
        T1["Tier 1: Redis / Go Sidecar Hot Cache (<10ms)"]
        T2["Tier 2: Qdrant (:6333) + MemCastle KNN (<50ms)"]
        T3["Tier 3: Open-Notebook Living Tissue & VKG Crystals"]
        T4["Tier 4: NotebookLM CloudBrain WorldTree Mesh"]
    end

    subgraph VpsSovereignHub ["Sovereign VPS Hub: KVM563 (100.110.180.18)"]
        AOEDE["Aoede Multivoice S2S (:7680)"]
        WASMTIME["Wasmtime PTY & Metrics (:8400)"]
        HERMES["Hermes Prime OS Daemon"]
    end

    ClientLayer <==>|Tailscale WireGuard / mTLS| GatewayLayer
    GatewayLayer <==> CoreEngine
    CoreEngine <==> MemoryCascade
    GatewayLayer <==>|Internal Sockets| VpsSovereignHub
```

---

## 📐 Low-Level Design Document (LLDD) & Data Models

### 6.1 Core TypeScript Data Contracts

```typescript
// Core Scientific Paper Entity
export interface ScientificPaper {
  id: string; // DOI or normalized accession
  title: string;
  authors: Array<{ name: string; affiliation?: string; orcid?: string }>;
  publicationDate: string;
  journalOrArxiv: string;
  doi?: string;
  pmid?: string;
  arxivId?: string;
  abstract: string;
  sections: PaperSection[];
  entities: ScientificEntityCatalog;
  claims: ScientificClaim[];
  reproducibility: ReproducibilityReport;
  vkgCrystalId?: string;
}

export interface PaperSection {
  heading: string;
  content: string;
  equations: Array<{ latex: string; mathml?: string }>;
  figures: Array<{ figureId: string; caption: string; assetPath: string }>;
  tables: Array<{ tableId: string; headers: string[]; rows: string[][] }>;
}

export interface ScientificClaim {
  claimId: string;
  statement: string;
  confidenceScore: number; // 0.0 - 1.0
  supportingEvidence: string[];
  refutedEvidence?: string[];
  pValuesReported: number[];
  sampleSize?: number;
  statisticalValidity: 'HIGH' | 'SUSPECT_P_HACKING' | 'UNDERPOWERED' | 'UNVERIFIABLE';
}

export interface ReproducibilityReport {
  score: number; // 0 - 100
  dataAvailability: 'PUBLIC_OPEN' | 'UPON_REQUEST' | 'RESTRICTED' | 'ABSENT';
  codeAvailability: 'OPEN_SOURCE_REPO' | 'CONTAINERIZED' | 'UNAVAILABLE';
  reagentsAndAccessionsResolved: boolean;
  statisticalRigorScore: number;
}
```

---

## 🧪 Verification & Test Gauntlet (TEST_PLAN)

### 7.1 Automated Testing Matrix
1. **Unit Test Gauntlet**:
   - `tests/test_science_ingest.py`: Validates API querying, rate-limit backoff, and JSON parsing across arXiv, bioRxiv, and PubMed.
   - `crates/camelot-layerfs`: Unit tests verifying that PDF parsing artifacts in the upper CoW overlay leave the base workspace 100% clean.
2. **Golden Benchmark Evaluation**:
   - Run pipeline against a benchmark suite of 25 canonical open-access papers (e.g., Attention Is All You Need, AlphaFold2 Nature 2021).
   - Assert extraction accuracy: Title (>99%), Authors (>98%), Equations (>95%), Statistical Claims (>90%).
3. **RAM Ceiling Enforcement Gate**:
   - Memory profiler monitors RSS during high-throughput ingestion.
   - Assert worker nodes stay strictly below **4,096 MB RAM**, and the VPS sovereign server stays below **8,192 MB RAM**.

---

## 🚀 Operations & Deployment Runbook (RUNBOOK)

### 8.1 Deployment Topology
- **Local Orchestrator (`cybertronia` / `100.118.224.52`)**: Houses Next.js 14 PWA shell (:3000), LayerFS local sandboxes, and MemCastle Tier-2 KNN.
- **Sovereign VPS Hub (`vps-camelot-hub` / `100.110.180.18`)**: Houses Bifrost Gateway (:3001), Aoede Multivoice S2S (:7680), Qdrant Vector Store (:6333), and Hermes Prime.
- **Mobile Cockpit (`vashawns-s26-ultra` / `100.106.246.126`)**: Real-time Excalibur HTMX telemetry and mobile audio streaming.

### 8.2 Operational Health & Telemetry Verification
```powershell
# Probe VPS Hub status
curl -s http://100.110.180.18:3001/api/vps/hub | jq .

# Probe Aoede Multivoice S2S engine
curl -s http://100.110.180.18:7680/health | jq .

# Verify Provenance Ledger alignment across all 6 mirrors
python scripts/sync_provenance.py --check
```

---

## ⚖️ Architecture Decision Records (ADRs)

### ADR-001: Adoption of LayerFS Ephemeral Workspaces for Ingestion Sandboxing
- **Context**: Ingesting third-party scientific PDFs and executing formula parsers poses security risks and creates gigabytes of scratch debris.
- **Decision**: Adopt `crates/camelot-layerfs` to mount an ephemeral Copy-on-Write overlay for each document.
- **Consequences**: Zero risk of disk pollution; instant sub-5ms workspace setup; zero chance of malicious PDF exploits persisting into the host OS.

### ADR-002: Sovereign VPS Audio Routing via Aoede S2S
- **Context**: Generating multi-speaker podcasts with commercial APIs (e.g. OpenAI TTS or ElevenLabs) costs ~$0.30 per paper and introduces external latency.
- **Decision**: Route audio requests through the `vps_sovereign_hub` cost tier to self-hosted Aoede S2S on port `:7680`.
- **Consequences**: $0.00 commercial API cost; sub-100ms streaming audio duplexing; zero third-party data leaks.

### ADR-003: Enforcement of Global Law 03 Memory Boundaries
- **Context**: Large scientific document models and embeddings can easily exhaust system RAM.
- **Decision**: Impose strict 4 GB RAM ceiling on all edge worker drones and an 8 GB ceiling on the central server instance.
- **Consequences**: Guaranteed system stability; zero Out-Of-Memory (OOM) kernel panics; predictable execution overhead.
