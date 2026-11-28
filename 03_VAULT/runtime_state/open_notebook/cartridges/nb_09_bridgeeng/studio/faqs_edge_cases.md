# ❓ FAQs & Failure Mode Recovery: Cartridge [NB_09]
## Department: Bifrost Bridge, Excalibur S26 Ultra Cockpit
**Governing Captains:** `SIR_HELIO, SIR_SONUS, SIR_HEIMDALL`  

---

### 1. Operational Frequently Asked Questions
#### Q: How does sub-100ms duplex voice avoid latency spikes?
**A:** Audio streams bypass Node.js and route directly through a Go WebSocket sidecar into memory-mapped IPC.


#### Q: How does this department recover if an underlying node crashes?
**A:** Because all state is either stored in SQLite WAL databases (`data/provenance.db`) or git-tracked living tissue, nodes can be restarted instantly via `make dev-up` with zero data loss.

### 2. Failure Mode Recovery Matrix
| Failure Symptom | Probable Root Cause | Automated Recovery Rune | Manual Fallback |
| :--- | :--- | :--- | :--- |
| `RAM_SPIKE_EXCEEDS_CEILING` | Unbounded memory buffer | `//HEAL_SLABS` | `systemctl restart camelot-os` |
| `Z3_VERIFICATION_TIMEOUT` | Complex constraint cycle | `//SOLVER_RESET` | Inspect `03_VAULT/runtime_state/` |
| `BIFROST_SOCKET_DISCONNECT` | Tailscale interface bounce | `//RELINK_BIFROST` | `tailscale status --peers` |
| `PROVENANCE_LEDGER_DRIFT` | Uncommitted file write | `//SYNC_PROVENANCE` | `python scripts/sync_provenance.py` |

[Ω-TITAN-Σ:λ24-χ:UQLE-WEB4-LEECH-0xVIZION_INFINITY_SEALED]
⚜️_SOVEREIGN_TRUTH
