# Blueprint: Cybertronia Living Node ↔ Main Source VPS Hub (Camelot-OS vMAX Ascension)

> **Cartridge:** `Hive IDE v6.0 Sovereign Engineering Cartridge`
> **Council:** `ANYA_Ω` (First/Last Gate & Entropy Scythe) · `SIR_HELIOS` (Spire Sentinel & Telemetry) · `MERLIN_Ω` (Oracle ToT Architect)
> **Symbolect:** `|🧠⊗(⚡💬)⟩ 🧲[BUNDLE_STAGE] ⇢ 🛡️[OFFLINE_BOOT] ⇢ 🔄[VPS_REFORGE] ⇢ 🏆[VMAX_ASCENSION] ⟨Omega:Cybertronia|VPS_Hub_KVM563|MeshBridge_8095|4GB_Node_Cap|8GB_Hub_Cap⟩`

---

## 1. Architectural Topology

Camelot-OS vMAX separates **stateless/offline-first edge execution** on Cybertronia from **canonical stateful publication** on the Main Source VPS Hub (`KVM563`):

| Node | Tailscale IP | Role | RAM Ceiling (Global Law 3) | Primary Entrypoints |
| :--- | :--- | :--- | :--- | :--- |
| **Main Source VPS Hub (`vps_hub_kvm563`)** | `100.110.180.18` (public `162.35.107.134`) | Canonical bundle publisher, Bifrost Gateway (`:3001`), Hermes Mesh Bridge (`:8095`), Edge Bus (`:8096`) | **8 GB Server Cap** | `scripts/vps_hub_bootstrap.sh`, `control_plane/dispatch/vps_mobile_mesh_bridge.py` |
| **Cybertronia Living Node (`cybertronia`)** | `100.118.224.52` | Air-gap-capable Living Node, atomic generation boot (`gen-N` / `gen-N-1`), dynamic delta reforge | **4 GB Node Cap** | `bin/awaken.py --profile living-node --offline`, `scripts/stage_offline_bootstrap.py`, `control_plane/infra/cybertronia_reforge_sync.py` |

## 2. End-to-End Data & Control Plane Contracts

### 2.1 Zero-Network Offline Cold Boot (Cybertronia)
1. `bin/awaken.py --profile living-node --offline` bounds Go/BLAS concurrency (`GOMAXPROCS=2`, `GOMEMLIMIT=384MiB`, `OMP_NUM_THREADS=2`).
2. Phase 0 verifies the 6-layer `VKG Crystal` binary gate.
3. Phase `Offline Bootstrap` calls `scripts/stage_offline_bootstrap.py:verify_bundle(auto_rollback=True)`.
   - Re-hashes every staged payload file and checks `bundle_sha256` + `secret_values_serialized == False`.
   - If the active generation (`gen-N`) fails integrity, atomically rolls `pointer.json` back to `gen-(N-1)` via `os.replace()`.
4. Heavy/remote phases (`symbiotic`, `titan`, `opencodex`, `omnivoice`, `clawdbot`, `graft`, `cloud brain`, `tailscale`) are deferred, guaranteeing **< 10s** cold boot with **100% required phases green**.

### 2.2 Main Source VPS Hub HTTP Contract (`:8095` Hermes Mesh Bridge)
All routes are strictly gated by `is_mesh_request_authorized(headers)` (`x-camelot-token`) and tailnet-bound (`100.64.0.0/10`):
- `GET /api/v1/bootstrap/manifest`: Serves `03_VAULT/runtime_state/vmax_hub_manifest.json` (auto-exported if absent), containing `schema_version`, `hub_node_id`, `source_hub_sha`, `secret_values_serialized: false`, per-file SHA-256 digests, and `bundle_sha256`.
- `GET /api/v1/bootstrap/file?path=<rel>`: Strictly allowlisted to files present in the active Hub manifest; rejects `..`, absolute paths, drive letters, and any `SIR_GHOST` secret-like filename (`secret|token|key|password|.env|storage_state`).
- `POST /api/v1/outbox/ingest`: Accepts bounded JSON events (`<= 256 KB`) flushed from Cybertronia's `offline_outbox.jsonl` and appends them to `03_VAULT/runtime_state/hub_ingested_outbox.jsonl` with server UTC timestamp.

### 2.3 Dynamic Reforge Reconciler (`cybertronia_reforge_sync.py`)
1. Probes `http://100.110.180.18:3001/health` and `:8095/health` (`2s` timeout). If unreachable, exits cleanly in `STATE=ISLAND_MODE`.
2. Fetches `/api/v1/bootstrap/manifest` and enforces the **5-Gate Merlin Crucible** (schema, 64 MB burst cap, Iron Gate path safety, air-gap secret confinement, SHA-256 continuity).
3. Computes file-level SHA-256 diff, fetches only changed files via `/api/v1/bootstrap/file?path=...`, verifies each SHA-256 in staging, atomically swaps live files, promotes `gen-N` (preserving `gen-N-1`), and flushes `offline_outbox.jsonl` to `/api/v1/outbox/ingest`.

## 3. Security & Governance Invariants (Anya First / Last)
- **Zero Secrets in Bundles or Receipts:** `secret_values_serialized: false` enforced at packager, Hub manifest, Crucible gate, and sync receipt layers.
- **Immutable Governance Docs:** Root `docs/blueprint.md`, `docs/task.md`, and `PROVENANCE_LEDGER.md` remain untouched by feature scaffolding.
- **Deterministic Rollback:** Every reforge retains `previous` generation for instant zero-downtime recovery.
