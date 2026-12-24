<!-- Copyright (c) 2026 Invisioned Marketing Inc. All Rights Reserved. -->
# CLOUDROOM :: Sir Alex Link (sir_alex_link)

> **Room ID:** cloudroom-sir_alex_link | **Harness:** camelot-cloudroom-v1 | **Tier:** TIER_IV
> **Spark ID:** 0x5C8BA9021D3B4EC9B71F84979CDC55BA | **CloudBrain UUID:** a0a4bfb9-e847-4c38-be39-7aee398f0795
> **Endpoint:** http://100.110.180.18:8420 (Tailscale / Sir Heimdall 100.64.0.0/10)
> **Bounds:** RSS <= 20 MB | idle_timeout_seconds = 1800 | CLOUDROOM_TELEMETRY=false

## Character Sheet & Artifact Bindings
- **Soul Matrix:** [soul.md](./soul.md)
- **Spark & SASE Hooks:** [spark.md](./spark.md)
- **Phial Engine (WASM32-WASI):** [PHIAL-ENGINE.md](./PHIAL-ENGINE.md)
- **Operational Contract:** [operational_contract.json](./operational_contract.json)
- **Isolated Sandbox Workspace:** ./workspace/

## Capability Allowlist (Sir Sentinel / Iron Gate)
- wasm.link.dispatch
- wasm.slug.resolve
- wasm.bloom.filter
- wasm.attribution.track
- wasm.hash.anonymize

## Explicit Denylist
- ambient_authority
- unbounded_disk_write
- unverified_network_egress
- root_credential_read
- raw_cloud_inference_leakage

## CLI & Teleportation
- Inspect via VPS Hub CLI: psctl cloudroom inspect --knight sir_alex_link --json
- Guarded by crates/camelot-cmd-guard & crates/camelot-supervisor
