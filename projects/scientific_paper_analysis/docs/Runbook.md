# Operational Runbook: Deployment, Rollback, and Maintenance

**Document ID:** MINERVA-DOC-016  
**Host Nodes:** Cybertronia (`100.118.224.52`) & Sovereign VPS Hub (`100.110.180.18`)  
**Status:** RATIFIED  

---

## 1. Cold Boot & Service Ignition Sequence

```powershell
# 1. Verify virtual environment & Python runtime
.venv\Scripts\python.exe --version

# 2. Awaken Camelot-OS Core Services & Validate Mesh Heartbeat
.venv\Scripts\python.exe bin/awaken.py --status --json

# 3. Mount and verify LayerFS sandbox
cargo test --package camelot-layerfs

# 4. Launch Minerva Ingress & Extraction Daemon
.venv\Scripts\python.exe -m control_plane.runes.runic_router --rune FORGE --task "Launch Project Minerva Pipeline"

# 5. Verify Bifrost HTMX Portal is serving
curl -I http://localhost:3001/htmx/minerva
```

---

## 2. Disaster Recovery & Emergency Procedures
- **Quarantine Purge:** If a malicious or corrupted PDF stream causes a parser crash:
  ```powershell
  # Check quarantined files
  ls 03_VAULT/quarantine/
  # Reset LayerFS whiteout overlay
  cargo run --package camelot-layerfs --bin layerfs-cli -- reset-cow
  ```
- **Database Snapshot Restore:** If DuckDB or SQLite-vec corruption is detected:
  ```powershell
  .venv\Scripts\python.exe scripts/restore_snapshot.py --target minerva --timestamp latest
  ```
