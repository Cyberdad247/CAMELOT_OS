<!-- Copyright (c) 2026 Invisioned Marketing Inc. All Rights Reserved. -->
# CLOUDROOM :: Lady Alexandria Ω (lady_alexandria)

> **Room ID:** cloudroom-lady_alexandria | **Harness:** camelot-cloudroom-v1 | **Tier:** TIER_II
> **Spark ID:** 0x09ALEXANDRIA00000000000000000009 | **CloudBrain UUID:** 422a184b-93e7-4dfd-8a12-75d2268b6c60
> **Endpoint:** http://100.110.180.18:8420 (Tailscale / Sir Heimdall 100.64.0.0/10)
> **Bounds:** RSS <= 24 MB | idle_timeout_seconds = 1800 | CLOUDROOM_TELEMETRY=false

## Character Sheet & Artifact Bindings
- **Soul Matrix:** [soul.md](./soul.md)
- **Spark & SASE Hooks:** [spark.md](./spark.md)
- **Phial Engine (WASM32-WASI):** [PHIAL-ENGINE.md](./PHIAL-ENGINE.md)
- **Operational Contract:** [operational_contract.json](./operational_contract.json)
- **Isolated Sandbox Workspace:** ./workspace/

## Capability Allowlist (Sir Sentinel / Iron Gate)
- wasm.pqc.encapsulate
- wasm.pqc.sign
- wasm.key.derive
- wasm.vault.airgap
- wasm.entropy.sample

## Explicit Denylist
- ambient_authority
- unbounded_disk_write
- unverified_network_egress
- root_credential_read
- raw_cloud_inference_leakage

## CLI & Teleportation
- Inspect via VPS Hub CLI: psctl cloudroom inspect --knight lady_alexandria --json
- Guarded by crates/camelot-cmd-guard & crates/camelot-supervisor
