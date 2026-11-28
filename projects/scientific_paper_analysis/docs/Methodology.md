# Methodology Overview: Study Design, Data Sources, and Computational Pipeline

**Document ID:** MINERVA-DOC-004  
**Adherence Standard:** PRISMA-2020 & IEEE Open Science Standards  
**Status:** RATIFIED  

---

## 1. Study Design Overview
Project Minerva operates as a **continuous, autonomous computational systematic review and meta-analysis**. Rather than relying on static human screening, it implements an event-driven micro-pipeline combining:
1. Multi-threaded API harvesting across peer-reviewed repositories and preprints.
2. Rust-based ephemeral Copy-on-Write (CoW) sandbox ingestion.
3. Optical layout and mathematical AST parsing via GROBID and SymPy.
4. First-order logic theorem proving via Z3.
5. Random-effects meta-analytic pooling and meta-regression.
6. HATEOAS hypermedia visualization and multi-speaker synthesized audio dissemination.

```mermaid
flowchart TD
    subgraph INGRESS["1. Harvest & Quarantine (Lady Apis)"]
        S1["arXiv cs.AI / cs.CR API"]
        S2["IEEE Xplore REST"]
        S3["PubMed / Europe PMC"]
        S4["OpenAlex Graph API"]
        ING["Unified Harvester Queue"]
        S1 --> ING
        S2 --> ING
        S3 --> ING
        S4 --> ING
    end

    subgraph ISOLATION["2. Ephemeral Sandbox (Sir Codex)"]
        CAS["SHA-256 CAS Hashing"]
        LFS["crates/camelot-layerfs<br/>CoW RAM Overlay"]
        SEC["Active Script & PDF Sanitizer"]
        ING --> CAS --> LFS --> SEC
    end

    subgraph EXTRACTION["3. High-Fidelity IE Engine"]
        GROB["GROBID TEI-XML Parser"]
        AST["LaTeX AST Math Parser"]
        TAB["Table Linearizer (Markdown/JSON)"]
        SEC --> GROB
        GROB --> AST
        GROB --> TAB
    end

    subgraph VERIFICATION["4. Dual Verification & Arbitration"]
        Z3["Z3 Logic & Degrees of Freedom Prover"]
        GRIM["GRIM & SPRITE Mean Consistency Tests"]
        CLAUDE["Claude 3.5 Sonnet Screener"]
        GEMINI["Gemini Pro Screener"]
        ARB{"Cohen's Kappa >= 0.85?"}
        
        AST --> Z3
        TAB --> GRIM
        GROB --> CLAUDE
        GROB --> GEMINI
        CLAUDE --> ARB
        GEMINI --> ARB
        ARB -->|"Yes"| VALID["Validated Claim Tuples"]
        ARB -->|"No"| HUMAN["Human PI Arbitration Gate"]
        HUMAN --> VALID
    end

    subgraph SYNTHESIS["5. Meta-Analysis & Dissemination (Merlin & Sonus)"]
        META["Random-Effects Meta-Analysis (DL/REML)"]
        KG["Graphiti Temporal Knowledge Graph"]
        HTMX["Bifrost HTMX Portal (/htmx/minerva)"]
        AOEDE["OmniVoice Aoede S2S Audio (:7680)"]
        
        VALID --> META
        VALID --> KG
        META --> HTMX
        KG --> HTMX
        HTMX --> AOEDE
    end
```

---

## 2. Source Repositories & Search Formulations

Harvesting queries are systematically parameterized across four bibliographic backplanes:

| Database | Endpoint | API Protocol | Expected Volume | Rate Limits |
| :--- | :--- | :--- | :--- | :--- |
| **arXiv** | `http://export.arxiv.org/api/query` | REST (XML/Atom) | ~45,000 papers | 1 req / 3 sec |
| **IEEE Xplore** | `https://api.ieee.org/v1/search/articles` | REST (JSON) | ~15,000 papers | 10 req / sec |
| **PubMed / PMC** | `https://eutils.ncbi.nlm.nih.gov/entrez/eutils/` | E-utilities REST | ~12,000 papers | 3 req / sec (10 w/ key) |
| **OpenAlex** | `https://api.openalex.org/works` | REST (JSON) | ~60,000 works | 10 req / sec |

### Exact Boolean Search Syntax
```text
(
  "autonomous agent" OR "multi-agent system" OR "language model agent" OR 
  "LLM agent" OR "agentic workflow" OR "tool-augmented LLM"
)
AND
(
  "safety" OR "alignment" OR "adversarial robustness" OR "red teaming" OR 
  "prompt injection" OR "jailbreak" OR "constitutional AI" OR "guardrail" OR 
  "sandboxing" OR "alignment tax"
)
AND
(
  "empirical evaluation" OR "benchmark" OR "attack success rate" OR 
  "p-value" OR "confidence interval" OR "standard deviation" OR "sample size"
)
```

---

## 3. Inclusion and Exclusion Thresholds

### Explicit Inclusion Criteria (IC)
- **IC-1 (Temporal):** Published between `January 1, 2015` and `December 31, 2026`.
- **IC-2 (Methodological):** Contains quantitative empirical evaluations measuring attack success rates, safety score margins, or reasoning trade-offs across at least one named foundation model family.
- **IC-3 (Text Completeness):** Full-text manuscript available in PDF format with complete methods and results sections.
- **IC-4 (Language):** English language text.

### Explicit Exclusion Criteria (EC)
- **EC-1 (Non-Empirical):** Position papers, conceptual essays, tutorials, panel summaries, and extended abstracts (< 4 pages) lacking quantitative datasets.
- **EC-2 (Duplication):** Non-peer-reviewed preprint versions where an identical, updated conference/journal publication has been indexed.
- **EC-3 (Incomplete Statistics):** Papers reporting qualitative claims without sample sizes, standard deviations, confidence intervals, or test statistics.
- **EC-4 (Corrupted Stream):** Binary files failing SHA-256 CAS registration or crashing the GROBID parser daemon.

---

## 4. Mathematical Extraction & Invariant Checking Algorithm

The verification engine traverses each parsed TEI-XML file and executes Algorithm 1:

```text
ALGORITHM 1: Mathematical Invariant and Rigor Audit
INPUT: Parsed Paper AST P, Extracted Claim Set C = {c_1, ..., c_m}
OUTPUT: Verified Claim Set C_verified, Inconsistency Log L

1. For each claim c in C:
2.    Extract tuple: <N, df, Stat_type, Stat_val, p_reported, mean, sd>
3.    // Check 1: Granularity-Related Inconsistency of Means (GRIM)
4.    If Stat_type == "integer_mean" and N is known:
5.        fractional_part = mean * N - floor(mean * N)
6.        If fractional_part > tolerance and (1 - fractional_part) > tolerance:
7.            Log L.append(c, "FAIL_GRIM", "Reported mean mathematically impossible for integer scale")
8.            c.flag_grim = True
9.    
10.   // Check 2: Z3 First-Order Invariant Proofing
11.   If Stat_type == "t_test":
12.       p_calculated = 2 * (1 - StudentT_CDF(abs(Stat_val), df))
13.       If abs(p_calculated - p_reported) > 0.01:
14.           Log L.append(c, "FAIL_P_VALUE_MISMATCH", {reported: p_reported, calculated: p_calculated})
15.           c.flag_z3 = False
16.   
17.   // Check 3: F-to-t Relationship
18.   If Stat_type == "ANOVA_F" and df_numerator == 1:
19.       If abs(Stat_val - (t_val)^2) > 0.05:
20.           Log L.append(c, "FAIL_F_T_RELATION", "F(1, nu) != t^2(nu)")
21.           c.flag_z3 = False
22.
23.   If all checks pass:
24.       C_verified.append(c)
25. Return C_verified, L
```
