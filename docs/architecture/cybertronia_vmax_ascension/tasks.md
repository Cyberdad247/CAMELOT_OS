# Tasks: Cybertronia vMAX Ascension End-to-End Implementation

> **Cartridge:** `Hive IDE v6.0 Sovereign Engineering Cartridge`
> **Owners:** `ANYA_Ω` (Gate) · `SIR_HELIOS` (Telemetry & Verification) · `MERLIN_Ω` (Architecture) · `SIR_FORGE` (Kinetic Build)

| ID | Phase | Task | Owner | Target Files | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T1** | Phase 2 | Build deterministic offline bootstrap packager with SHA-256 verification, secret-path guard, and atomic `gen-N` / `gen-N-1` rollback | `SIR_FORGE` | `scripts/stage_offline_bootstrap.py` | **DONE** |
| **T2** | Phase 3 | Add `--profile living-node` and `--offline` flags to `awaken.py` & `boot_sequence.py`; enforce `GOMAXPROCS=2` / `GOMEMLIMIT=384MiB` | `SIR_FORGE` | `bin/awaken.py`, `control_plane/infra/boot_sequence.py` | **DONE** |
| **T3** | Phase 3 | Fix `_boot_cliproxy` (`401` auth-protected = live) and `_boot_kinetic_edge` (stdio-MCP liveness for `pmcp-server.exe`) | `SIR_HELIOS` | `03_VAULT/training/configs/hud.py` | **DONE** |
| **T4** | Phase 4 | Build Tailscale HTTP dynamic reforge reconciler with 5-Gate Merlin Crucible, `ISLAND_MODE`, delta pull, and outbox drain | `MERLIN_Ω` | `control_plane/infra/cybertronia_reforge_sync.py` | **DONE** |
| **T5** | Phase 1 | Wire authenticated `/api/v1/bootstrap/manifest`, `/api/v1/bootstrap/file`, and `/api/v1/outbox/ingest` routes into `:8095` Hermes Mesh Bridge | `SIR_FORGE` | `control_plane/dispatch/vps_mobile_mesh_bridge.py` | **DONE** |
| **T6** | Phase 5 | Add end-to-end HTTP integration tests spinning up a live `MeshBridgeHandler` test server and running `reconcile_once()` over real HTTP (delta pull + auth rejection + path traversal block + outbox ingest) | `ANYA_Ω` | `tests/test_offline_bootstrap_reforge.py` | **DONE** |
| **T7** | Phase 5 | Execute full test suite, live living-node air-gap boot, live KVM563 Hub probe, and provenance parity audit; record evidence in `verification.md` | `SIR_HELIOS` | `docs/architecture/cybertronia_vmax_ascension/verification.md` | **DONE** |
