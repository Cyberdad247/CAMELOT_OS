# CLOUDROOM :: Sir Sentinel (sir_sentinel)

> **Room ID:** cloudroom-sir_sentinel | **Spark ID:** 0x07CBB441F008424C820A85676210BE39 | **CloudBrain UUID:** 07cbb441-f008-424c-820a-85676210be39
> **Endpoint:** http://100.110.180.18:8420 | **Bounds:** RSS <= 24 MB | idle_timeout_seconds = 1800 | CLOUDROOM_TELEMETRY=false

## Artifacts
- [soul.md](./soul.md) · [spark.md](./spark.md) · [PHIAL-ENGINE.md](./PHIAL-ENGINE.md) · [operational_contract.json](./operational_contract.json) · ./workspace/

## Capability Allowlist
- wasm.armor.inspect
- wasm.lease.verify
- wasm.waf.block
- wasm.policy.enforce
- wasm.boundary.clamp

## Explicit Denylist
- ambient_authority
- unbounded_disk_write
- unverified_network_egress
- root_credential_read
- raw_cloud_inference_leakage
