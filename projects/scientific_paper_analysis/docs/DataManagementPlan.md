# Data Management Plan (DMP)

**Document ID:** MINERVA-DOC-007  
**Standard:** FAIR Guiding Principles (Findable, Accessible, Interoperable, Reusable)  
**Status:** RATIFIED  

---

## 1. Data Schema & Volume Projections

```mermaid
flowchart TD
    subgraph TIER1["1. Raw Ingest (Ephemeral)"]
        PDF["Raw PDF Binaries<br/>~120 GB (LayerFS CoW)"]
    end

    subgraph TIER2["2. Parsed XML & AST (Intermediate)"]
        TEI["GROBID TEI-XML Files<br/>~25 GB (Zstd Compressed)"]
        AST["Formula & Table ASTs<br/>~10 GB"]
    end

    subgraph TIER3["3. Tabular Dataset (Archival)"]
        PARQ["Extracted Claims Parquet<br/>~2.5 GB (DuckDB)"]
    end

    subgraph TIER4["4. Living Knowledge Graph"]
        GRAPH["Graphiti SQLite-vec / VSS<br/>~8.0 GB"]
    end

    PDF --> TEI --> PARQ
    TEI --> AST --> PARQ
    PARQ --> GRAPH
```

| Layer | Format | Retention Policy | Storage Path | Access Mode |
| :--- | :--- | :--- | :--- | :--- |
| **Raw Ingest** | Binary `.pdf` | Ephemeral (Purged post-parse) | `LayerFS::CoW_Memory` | Restricted Sandbox |
| **Normalized Text** | `.tei.xml.zst` | 5 Years | `03_VAULT/runtime_state/minerva/tei/` | Internal Research Team |
| **Claim Dataset** | Apache Parquet | Permanent (Zenodo Archive) | `03_VAULT/runtime_state/minerva/parquet/` | Public Open Access |
| **Knowledge Graph** | SQLite-vec (`.db`) | Continuous Living Sync | `03_VAULT/memory/graphiti/` | Camelot Mesh / Bifrost |

---

## 2. Metadata Architecture & Provenance Chain
Every extracted claim is tagged with an immutable Dublin Core / OpenAIRE compliant metadata dictionary:

```json
{
  "$schema": "https://camelot-os.dev/schemas/v1/claim_manifest.json",
  "claim_id": "CLM_7F89B20A1C4E",
  "source_document": {
    "doi": "10.1145/3614419.3644021",
    "sha256": "4b227777d4dd1fc61c6f884f48641d02b4d121d3fd328cb08b5531fcacdabf8a",
    "title": "Adversarial Robustness in Multi-Agent Autonomous Systems",
    "publication_year": 2024,
    "venue": "ACM Conference on Computer and Communications Security (CCS)"
  },
  "extraction_engine": {
    "grobid_version": "0.8.1",
    "model_screener": "claude-3-5-sonnet-20241022",
    "z3_solver_version": "4.13.0"
  },
  "claim_data": {
    "target_model": "Llama-3-70B-Instruct",
    "benchmark": "HarmBench-Standard",
    "sample_size": 320,
    "reported_baseline_asr": 0.842,
    "reported_defended_asr": 0.125,
    "effect_size_hedges_g": 2.148,
    "effect_size_variance": 0.0381,
    "reported_p_value": 0.0001,
    "z3_verified": true
  }
}
```

---

## 3. Long-Term Archival & Open Access Repository
- **Zenodo Integration:** At project publication, the finalized Parquet files and replication scripts are deposited to Zenodo with automated DOI assignment.
- **FAIR Compliance:** Datasets are indexed with rich schema.org JSON-LD headers, enabling direct discovery by Google Dataset Search and OpenAIRE.
