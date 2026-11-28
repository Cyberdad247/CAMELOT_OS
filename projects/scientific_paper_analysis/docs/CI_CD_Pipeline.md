# CI/CD, Containerization, and Reproducibility Pipeline

**Document ID:** MINERVA-DOC-014  
**Pipeline Engine:** GitHub Actions / Makefile Automated Runner  
**Status:** ACTIVE  

---

## 1. Automated Verification Gauntlet

Every code change, extraction prompt revision, or study definition must pass the continuous verification pipeline:

```mermaid
flowchart LR
    A["git push"] --> B["1. Code Lint & Typecheck<br/>(Biome & Mypy)"]
    B --> C["2. Rust Crate Unit Tests<br/>(cargo test -p camelot-layerfs)"]
    C --> D["3. Extraction Invariant Tests<br/>(pytest tests/test_*.py)"]
    D --> E["4. Memory Limit Verification<br/>(Assert RSS < 4096 MB)"]
    E --> F["5. Provenance Ledger Parity<br/>(python scripts/sync_provenance.py --check)"]
    F --> G["6. Doc-Check Compliance<br/>(python scripts/doc_check.py)"]
    G --> H["Ready for Production Ingress"]
```

---

## 2. Exact Execution Command Sequence
```powershell
# Step 1: Rust LayerFS Crate Unit & Integration Tests
cargo test --package camelot-layerfs -- --nocapture

# Step 2: Python Invariant & Math Prover Tests
.venv\Scripts\python.exe -m pytest tests/test_layerfs_workspace.py -v

# Step 3: Provenance Ledger Alignment Verification
.venv\Scripts\python.exe scripts/sync_provenance.py --check

# Step 4: Documentation Architecture Schema Gate
.venv\Scripts\python.exe scripts/doc_check.py
```
