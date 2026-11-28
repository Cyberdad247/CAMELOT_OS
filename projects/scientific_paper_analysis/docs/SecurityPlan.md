# Security, Privacy, and Threat Model Plan

**Document ID:** MINERVA-DOC-010  
**Framework:** STRIDE Threat Modeling & Zero Trust Architecture  
**Status:** APPROVED  

---

## 1. Formal STRIDE Threat Analysis

```mermaid
flowchart LR
    Threat["Untrusted External PDF / API Input"] --> S["Spoofing: Fraudulent Metadata"]
    Threat --> T["Tampering: PDF Parser Exploits"]
    Threat --> R["Repudiation: Altered Extracted Data"]
    Threat --> I["Info Disclosure: API Token Leaks"]
    Threat --> D["DoS: Upstream Rate Limit Exhaustion"]
    Threat --> E["Elevation of Privilege: Buffer Overflows"]

    S --> M1["Cryptographic DOI Cross-Check"]
    T --> M2["LayerFS Memory Jail"]
    R --> M3["PROVENANCE_LEDGER.md SHA-256 Hashes"]
    I --> M4["SIR_GHOST Airgap Policy"]
    D --> M5["Token-Bucket Adaptive Backoff"]
    E --> M6["Active JavaScript Stripping"]
```

| STRIDE Category | Vector | Attack Scenario | Mitigation in Project Minerva |
| :--- | :--- | :--- | :--- |
| **Spoofing** | Bibliographic Ingress | Fake preprint claiming nonexistent peer review | Automated CrossRef and OpenAlex API validation of venue registration. |
| **Tampering** | Ingested PDF Streams | Malicious payload in font/stream designed to corrupt C++ PDF parser | Execution isolated inside memory-mapped `camelot-layerfs` CoW container. |
| **Repudiation** | Claim Extraction | Accusations of selective reporting or manipulated numbers | Every claim tuple cryptographically linked to original PDF SHA-256 hash. |
| **Information Disclosure** | Config & API Storage | Leakage of academic API keys or private proxy credentials | Absolute `SIR_GHOST` rule: plain-text keys forbidden in Git; boolean presence flags only. |
| **Denial of Service** | Crawl Traffic | Upstream database banning crawler IP due to request bursts | Jittered token-bucket rate limiter with automatic exponential backoff. |
| **Elevation of Privilege**| Embedded Active Tags | Embedded PostScript/JavaScript executing arbitrary shell commands | Immediate stripping of `/JS`, `/JavaScript`, and `/Launch` dictionary tags before parsing. |

---

## 2. Cryptographic Storage & Perimeter Standards
- **Data at Rest:** SQLite databases, Parquet cold archives, and duckdb files are encrypted using **AES-256-GCM**.
- **Data in Transit:** All inter-node communications route over authenticated **Tailscale WireGuard mTLS** tunnels.
