# CLOUDROOM :: Sir Octavian (sir_octavian)

> **Room ID:** cloudroom-sir_octavian | **Spark ID:** 0x04OCTAVIAN000000000000000000004 | **CloudBrain UUID:** a0a4bfb9-e847-4c38-be39-7aee398f0795
> **Endpoint:** http://100.110.180.18:8420 | **Bounds:** RSS <= 20 MB | idle_timeout_seconds = 1800 | CLOUDROOM_TELEMETRY=false

## Artifacts
- [soul.md](./soul.md) · [spark.md](./spark.md) · [PHIAL-ENGINE.md](./PHIAL-ENGINE.md) · [operational_contract.json](./operational_contract.json) · ./workspace/

## Capability Allowlist
- wasm.process.spawn
- wasm.process.kill
- wasm.cgroup.clamp
- wasm.pty.multiplex
- wasm.slab.evict

## Explicit Denylist
- ambient_authority
- unbounded_disk_write
- unverified_network_egress
- root_credential_read
- raw_cloud_inference_leakage
