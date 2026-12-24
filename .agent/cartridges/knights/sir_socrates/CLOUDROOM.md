<!-- Copyright (c) 2026 Invisioned Marketing Inc. All Rights Reserved. -->
# CLOUDROOM :: Sir Socrates (sir_socrates)

> **Room ID:** cloudroom-sir_socrates | **Harness:** camelot-cloudroom-v1 | **Tier:** TIER_IV
> **Spark ID:** 0x12SOCRATES000000000000000000012 | **CloudBrain UUID:** a0a4bfb9-e847-4c38-be39-7aee398f0795
> **Endpoint:** http://100.110.180.18:8420 (Tailscale / Sir Heimdall 100.64.0.0/10)
> **Bounds:** RSS <= 24 MB | idle_timeout_seconds = 1800 | CLOUDROOM_TELEMETRY=false

## Character Sheet & Artifact Bindings
- **Soul Matrix:** [soul.md](./soul.md)
- **Spark & SASE Hooks:** [spark.md](./spark.md)
- **Phial Engine (WASM32-WASI):** [PHIAL-ENGINE.md](./PHIAL-ENGINE.md)
- **Operational Contract:** [operational_contract.json](./operational_contract.json)
- **Isolated Sandbox Workspace:** ./workspace/

## Capability Allowlist (Sir Sentinel / Iron Gate)
- wasm.epistemic.audit
- wasm.premise.question
- wasm.fallacy.detect
- wasm.dialectic.synthesize
- wasm.bias.strip

## Explicit Denylist
- ambient_authority
- unbounded_disk_write
- unverified_network_egress
- root_credential_read
- raw_cloud_inference_leakage

## CLI & Teleportation
- Inspect via VPS Hub CLI: psctl cloudroom inspect --knight sir_socrates --json
- Guarded by crates/camelot-cmd-guard & crates/camelot-supervisor
