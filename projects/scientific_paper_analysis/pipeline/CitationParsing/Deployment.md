# Deployment Guide: CitationParsing Module

**Document ID:** MINERVA-DEPLOY-CITATIONPARSING  
**Target Runtime:** Node Worker / Sovereign Server Hub  
**Status:** ACTIVE  

---

## 1. Prerequisites
- Python `3.13.2+` in active `.venv`.
- Rust toolchain `1.96.0` with `cargo` for LayerFS bindings.

## 2. Deployment Instructions
```powershell
# 1. Copy template to active configuration
cp pipeline/CitationParsing/ConfigTemplate.yaml pipeline/CitationParsing/config.yaml

# 2. Run module self-test
.venv\Scripts\python.exe -m pipeline.citationparsing.main --self-test

# 3. Register worker with Bifrost Gateway
curl -X POST http://localhost:3001/api/workers/register -H "Content-Type: application/json" -d '{"module": "CitationParsing"}'
```
