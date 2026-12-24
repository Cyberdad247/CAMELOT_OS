<!-- Copyright (c) 2026 Invisioned Marketing Inc. All Rights Reserved. -->
# CLOUDROOM :: Paladin Octem (paladin_octem)

> **Room ID:** cloudroom-paladin_octem | **Harness:** camelot-cloudroom-v1 | **Tier:** TIER_II
> **Spark ID:** 0x08OCTEM0000000000000000000000008 | **CloudBrain UUID:** a0a4bfb9-e847-4c38-be39-7aee398f0795
> **Endpoint:** http://100.110.180.18:8420 (Tailscale / Sir Heimdall 100.64.0.0/10)
> **Bounds:** RSS <= 32 MB | idle_timeout_seconds = 1800 | CLOUDROOM_TELEMETRY=false

## Character Sheet & Artifact Bindings
- **Soul Matrix:** [soul.md](./soul.md)
- **Spark & SASE Hooks:** [spark.md](./spark.md)
- **Phial Engine (WASM32-WASI):** [PHIAL-ENGINE.md](./PHIAL-ENGINE.md)
- **Operational Contract:** [operational_contract.json](./operational_contract.json)
- **Isolated Sandbox Workspace:** ./workspace/

## Capability Allowlist (Sir Sentinel / Iron Gate)
- wasm.z3.prove
- wasm.smt.solve
- wasm.sat.verify
- wasm.invariant.check
- wasm.logic.audit

## Explicit Denylist
- ambient_authority
- unbounded_disk_write
- unverified_network_egress
- root_credential_read
- raw_cloud_inference_leakage

## CLI & Teleportation
- Inspect via VPS Hub CLI: psctl cloudroom inspect --knight paladin_octem --json
- Guarded by crates/camelot-cmd-guard & crates/camelot-supervisor
