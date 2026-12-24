# Cybertronia Thin-Node Migration Checklist

**Target:** Make Cybertronia a thin Living Edge Node under the Camelot-OS vMAX VPS Hub (KVM563).
**Hub address:** tailnet `100.110.180.18` / public `162.35.107.134`.
**Cybertronia address:** `100.118.224.52`.
**Source of truth:** `control_plane/infra/mesh_topology.py`.
**RAM law:** Node max 4,096 MB. Hub max 8,192 MB.

Status: code-side items are done. Host service moves stay for the operator.

---

## 1. Role and naming

- [x] Replace "Primary Windows Orchestrator" / "ONLINE / MASTER" with "Living Edge Node (thin node, air-gap cache)" in `mesh_topology.py`, the entiremap generator, Bifrost `server.ts`, `TailscaleMeshPanel.tsx`, `TwinBrainNodeManager.tsx`, and the WorldTree manifests.
- [x] Name the VPS Hub as the only control plane master in the entiremap.
- [x] Remove the duplicate hub row. The entiremap now builds mesh rows from `mesh_topology.py` (one hub row: `vps-camelot-hub`).
- [x] Fix the stale hub address `100.71.218.75` (absent `kba-services` node) in `vfs/worldtree_vkg_sync.py` and `docs/architecture/HYBRID_WORLDTREE_OPEN_NOTEBOOK_ARCHITECTURE.md`.
- [ ] Optional: update old knowledge-vault and Northstar docs that still say "Primary Windows Orchestrator". They are historical copies.

## 2. Services to keep on Cybertronia (4 GB cap)

- [x] Declared in `control_plane/infra/thin_node_profile.py` (`KEEP_ON_EDGE`).
- [x] Offline bootstrap `gen-N` / `gen-N-1` boot is a required living-node phase.
- [x] Local VFS crystals, MemCastle, outbox, and reforge sync are unchanged.
- [ ] Optional: disable local inference by default on the edge. It stays opt-in under the env limits.

## 3. Services to move to the Hub

- [x] Listed as `HUB_ONLY_SERVICES` in `thin_node_profile.py`.
- [x] Living-node boot now skips Hub-only phases: `bifrost sidecar`, `vps hermes_prime`, `local lt memory`, `omniroute` (see `EDGE_SKIP_TOKENS`).
- [ ] Operator: stop any local copies of Bifrost `:3001`, Qdrant `:6333`, OmniRoute `:20128`, CLIProxyAPI `:8080`, and Gemini Live `:8765` on Cybertronia.
- [ ] Operator: confirm the Hub runs those services. The probe showed `:3001` and `:8095` open with HTTP 200.

## 4. Services to remove or disable on Cybertronia

- [x] Listed as `REMOVED_ON_EDGE` in `thin_node_profile.py`.
- [ ] Operator: move or delete Android SDK, Java JDK, Ollama weights, and PortableAI from the edge runtime path.
- [x] Direct NotebookLM writes disabled in code: `control_plane/infra/cybertronia_cloudbrain.py` sends events to the Hub outbox `POST /api/v1/outbox/ingest` and buffers them in `offline_outbox.jsonl` on failure.
- [x] CloudBrain tier ownership recorded in `thin_node_profile.CLOUDBRAIN_TIERS` (L1/L2 vector/L4 on Hub, L2 MemCastle/L3 tissue on edge).
- [x] Anya gate sync: `sync_with_anya()` passes the intent through `AnyaGate` and writes `03_VAULT/runtime_state/cybertronia_anya_sync.json`.
- [ ] Operator: disable direct NotebookLM writes on the host runtime if any local job still calls them.

## 5. State and memory rules

- [x] Single writer rule recorded in the entiremap and `thin_node_profile.profile_snapshot()`.
- [x] v701 order recorded in the entiremap.
- [x] Repo stays the executable source of truth. NotebookLM is the L4 memory surface.
- [ ] Operator: set `CAMELOT_CLOUDBRAIN_URL` to a Hub tailnet URL. It is empty today. No Hub CloudBrain URL is documented yet, so none was invented.
- [ ] Operator: pick one WorldTree graph count for docs (36, 275+, and 294 disagree).

## 6. Resource guardrails

- [x] `ensure_thin_node_env()` sets `GOMAXPROCS=2`, `GOMEMLIMIT=384MiB`, and `OMP_NUM_THREADS=2`.
- [x] Living-node and offline boot call `ensure_thin_node_env()`.
- [ ] Operator: confirm the 4 GB node watchdog runs on the host.

## 7. Snapshot and verification

- [x] `scripts/probe_vps_hub_link.py` records `ISLAND_MODE` or `SYNCED` plus port and HTTP results to `03_VAULT/runtime_state/cybertronia_thin_node_probe.json`.
- [x] `scripts/forge_cybertronia_entiremap.py` shows the probe time, probe state, generation, `bundle_sha256`, `schema_version`, RAM cap, and sync state.
- [x] Regenerated `entiremap.md` and its mirrors.

## 8. Done test

- [x] `python -m control_plane.infra.mesh_topology --test` passes.
- [x] `.venv\Scripts\python.exe -m pytest tests/test_cybertronia_entiremap_cicd.py -x -q` passes.
- [x] `.venv\Scripts\python.exe -m pytest tests/test_mesh_topology_single_source.py tests/test_boot_stability.py tests/test_sovereign_mesh_topology.py -x -q` passes.
- [x] Hub link probe: all hub ports open, HTTP 200, state `SYNCED`.
- [ ] Operator: confirm memory stays under 4,096 MB during a full reforge sync.
