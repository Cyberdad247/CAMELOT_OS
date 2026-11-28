# ❓ FAQs & Failure Mode Recovery: Cartridge [NB_11]
## Department: Bio-Kinetic Swarm, NullClaw & BASHR Foraging
**Governing Captains:** `LADY_APIS, BIO_KINETIC_SWARM`  

---

### 1. Operational Frequently Asked Questions
#### Q: How do drones avoid bot detection?
**A:** NullClaw dynamically mutates TLS fingerprints, cipher suites, and request timing jitter.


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
