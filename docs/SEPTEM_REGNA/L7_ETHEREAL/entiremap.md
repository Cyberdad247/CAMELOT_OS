# ♜ CYBERTRONIA · CAMELOT-OS WORLDTREE ENTIRE MAP · THIN NODE SNAPSHOT ♜
========================================================================================
**Node Identity:** `cybertronia` (`100.118.224.52` / Living Edge Node)
**Node Role:** Thin node under the Camelot-OS vMAX VPS Hub (`vps-camelot-hub` / KVM563)
**Operating System:** Windows 11 Pro / x86_64
**Authoritative Operator:** King Arthur (VaShawn O. Head / Vizion)
**Max Camelot-OS Version:** `Living Camelot-OS v1000 MAX Compendium`
**WorldTree Home Anchor:** `a0a4bfb9-e847-4c38-be39-7aee398f0795`
**RAM Ceiling:** 4,096 MB (Node Cap) · Hub: 8,192 MB (Server Cap)
**Sync State:** `SYNCED` (offline bootstrap + reforge sync + offline outbox)
**Generated Timestamp:** 2026-12-22 10:03:57 UTC
========================================================================================

## 0. THIN NODE SNAPSHOT CONTRACT

| Field | Value |
|---|---|
| Role | Living Edge Node — not master |
| Control plane owner | VPS Hub KVM563 (Bifrost `:3001`, Mesh Bridge `:8095`) |
| Hub Tailnet IP | `100.110.180.18` |
| Hub Public IP | `162.35.107.134` |
| Active generation | `gen-0004` |
| Previous generation | `gen-0003` |
| Bundle SHA-256 | `19da8362e375ec33ed46f9cdc73f6be8e0b31deff2f3113bd3707cb77bd6818b` |
| Schema version | `1.0.0` |
| Source hub SHA | `offline-local` |
| Bootstrap updated (UTC) | `2026-12-13T21:02:00.767498+00:00` |
| Snapshot generated (UTC) | `2026-12-22 10:03:57 UTC` |
| Hub link probe time (UTC) | `2026-12-15T04:29:10.237364+00:00` |
| Hub link state | `SYNCED` |

---

## 1. SOVEREIGN TAILSCALE MESH TOPOLOGY

The Hub is one machine with one tailnet address. Public reachability
lives in `HUB_PUBLIC_IP`, not in a second hub row.

| Node Name | Tailscale IP | Role & Operating System | Status |
|---|---|---|---|
| **cybertronia** | `100.118.224.52` | Living Edge Node (thin node, air-gap cache, offline outbox) — under VPS Hub | **ACTIVE** |
| **vashawns-s26-ultra** | `100.106.246.126` | Excalibur Command Center (Kinetic Mobile Sentinel & Cockpit / Android 16) | **ACTIVE** |
| **fothers-camelot** | `100.121.48.50` | Windows Sovereign Secondary Node & Failover Rig | **ACTIVE** |
| **lakesha** | `100.100.155.55` | Lakisha Voice OS Host & Secondary Surface | **ACTIVE** |
| **vps-camelot-hub** | `100.110.180.18` | VMAX VPS Hub & Control Plane (KVM563 / public 162.35.107.134) — MASTER | **ACTIVE** |
| **macbook-pro-3** | `100.113.101.43` | macOS Workstation (advertises an exit node; role unconfirmed) | **ACTIVE** |
| **motorola-moto-g-power-5g---2024** | `100.89.129.105` | Auxiliary Kinetic Mobile Sentinel & Backup Telemetry Relay | **ACTIVE** |
| **muse** | `100.80.15.18` | OpenMuse Autonomous Agent Computer & React Native Copilot Surface | **ACTIVE** |
| **camelot-relay-modal** | `100.84.98.39` | Linux Cloud Relay Node & Modal Inference Bridge | **ABSENT_FROM_TAILNET** |
| **kba-services** | `100.71.218.75` | Linux Remote Services Node | **ABSENT_FROM_TAILNET** |

Source: `control_plane/infra/mesh_topology.py` (single source of truth).

---

## 2. THIN NODE SERVICE BOUNDARY

### Stays on Cybertronia (inside 4 GB cap)

- `scripts/stage_offline_bootstrap.py` — atomic `gen-N` / `gen-N-1` bundle boot.
- `03_VAULT/offline_bootstrap/` — local generation payload and pointer.
- `03_VAULT/runtime_state/open_notebook/` — Open-Notebook VFS crystals (L3).
- MemCastle / SQLite-vec local L2 KNN cache.
- `offline_outbox.jsonl` — bounded events queued for Hub ingest.
- `control_plane/infra/cybertronia_reforge_sync.py` — delta reforge and outbox flush.
- Optional local inference only when needed, under `GOMAXPROCS=2` / `GOMEMLIMIT=384MiB`.

### Runs on VPS Hub only (Cybertronia is a client)

- Bifrost Gateway `:3001` and Hermes Mesh Bridge `:8095`.
- Qdrant `:6333` and the Bifrost Go sidecar `:8011`.
- Verification ledger writes and WorldTree CloudBrain sync queue.
- Canonical bundle publishing via `/api/v1/bootstrap/manifest`.

### Not part of the edge runtime

- Android SDK, Java JDK, Ollama weights, PortableAI runtimes, and upstream build repos.
- Direct NotebookLM writes from this node. Events go to the Hub outbox instead.

---

## 3. CAMELOT-OS REPOSITORY ROOT TOPOLOGY (`C:\Users\vizio\CAMELOT_OS\`)

```text
CAMELOT_OS/
├── 01_KERNEL/                  # Core runtime, memory, senses, titan (code is synced from Hub)
├── 02_FORGE/                   # Forge apps and tooling (not executed on edge by default)
├── 03_VAULT/                   # Ledgers, runtime state, offline generation payloads
│   ├── Missions/               # Verification ledger (written by Hub)
│   ├── offline_bootstrap/      # gen-N payloads + pointer.json
│   └── runtime_state/          # Open-Notebook tissues, snapshots, manifests
├── 04_KINETIC/                 # Kinetic tools (Hub-driven)
├── apps/                       # pwa, bifrost, mobile-node (Bifrost is a Hub service)
├── bin/                        # awaken.py, knight_session.py, camelot.py
├── control_plane/              # Routing, governance, reforge sync client
├── docs/                       # Architecture, SEPTEM REGNA, thin-node checklist
├── squires/                    # CLARITY_CORE codebase intelligence
└── vfs/                        # WorldTree manifest, Open-Notebook tissue storage
```

---

## 4. CYBERTRONIA HOST WORKSPACE MAP (`C:\Users\vizio\`)

```text
C:\Users\vizio\
├── .agents/                    # Shared skills, workflows, MCP configs
├── .claude/ .gemini/ .hive/    # Agent runtime state and transcripts
├── .notebooklm/                # NotebookLM session cookies (never bundled)
├── .omniroute/                 # OmniRoute client configuration
├── CAMELOT_OS/                 # Live sovereign repository workspace
├── 02_ASSIMILATE/ 02_FORGE/    # Upstream repos and shadow work (off-edge by default)
├── 99_ARCHIVE/                 # Immutable historical backups
└── Projects/                   # Non-edge development repositories
```

---

## 5. WORLDTREE INTEGRATION & TETHER INVARIANTS

1. **Anya Law Arch-Sovereignty:** Intents originate from King Arthur (`VaShawn O. Head / Vizion`), pass `ANYA_OMEGA`, and are synthesized back to him.
2. **Single Writer:** Only the VPS Hub writes the verification ledger and syncs to WorldTree CloudBrain.
3. **Memory Order:** Redis L1 and Qdrant L2 live on the Hub. Cybertronia keeps Open-Notebook L3 and local MemCastle L2. WorldTree NotebookLM L4 is the memory surface, not the source of truth.
4. **Sync Order (v701):** local doc/manifest -> ledger -> CloudBrain queue -> sync. The repo is the executable source of truth.
5. **Offline First:** When the Hub is unreachable, Cybertronia runs from `gen-N` and queues events in `offline_outbox.jsonl`.

========================================================================================
*END OF CYBERTRONIA THIN NODE ENTIRE MAP · GENERATED FROM MESH TOPOLOGY*
