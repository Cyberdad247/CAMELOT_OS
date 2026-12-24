<!-- Copyright (c) 2026 Invisioned Marketing Inc. All Rights Reserved. -->
# CLOUDROOM :: Sir Syntax (sir_syntax)

> **Room ID:** cloudroom-sir_syntax | **Harness:** camelot-cloudroom-v1 | **Tier:** TIER_III
> **Spark ID:** 0x05YNTAX0000000000000000000000005 | **CloudBrain UUID:** 91c5da8b-e2de-4a56-b7fd-c8b76c00afc7
> **Endpoint:** http://100.110.180.18:8420 (Tailscale / Sir Heimdall 100.64.0.0/10)
> **Bounds:** RSS <= 24 MB | idle_timeout_seconds = 1800 | CLOUDROOM_TELEMETRY=false

## Character Sheet & Artifact Bindings
- **Soul Matrix:** [soul.md](./soul.md)
- **Spark & SASE Hooks:** [spark.md](./spark.md)
- **Phial Engine (WASM32-WASI):** [PHIAL-ENGINE.md](./PHIAL-ENGINE.md)
- **Operational Contract:** [operational_contract.json](./operational_contract.json)
- **Isolated Sandbox Workspace:** ./workspace/

## Capability Allowlist (Sir Sentinel / Iron Gate)
- wasm.ast.parse
- wasm.tree_sitter.query
- wasm.syntax.refactor
- wasm.grammar.validate
- wasm.diff.structure

## Explicit Denylist
- ambient_authority
- unbounded_disk_write
- unverified_network_egress
- root_credential_read
- raw_cloud_inference_leakage

## CLI & Teleportation
- Inspect via VPS Hub CLI: psctl cloudroom inspect --knight sir_syntax --json
- Guarded by crates/camelot-cmd-guard & crates/camelot-supervisor
