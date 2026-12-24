# CLOUDROOM :: Sir Helio (sir_helio)

> **Room ID:** cloudroom-sir_helio | **Spark ID:** 0xAB8AA3592B3B4BC1B41F34979CDC184E | **CloudBrain UUID:** ab8aa359-2b3b-4bc1-b41f-34979cdc184e
> **Endpoint:** http://100.110.180.18:8420 | **Bounds:** RSS <= 32 MB | idle_timeout_seconds = 1800 | CLOUDROOM_TELEMETRY=false

## Artifacts
- [soul.md](./soul.md) · [spark.md](./spark.md) · [PHIAL-ENGINE.md](./PHIAL-ENGINE.md) · [operational_contract.json](./operational_contract.json) · ./workspace/

## Capability Allowlist
- wasm.webmcp.call
- wasm.commerce.transact
- wasm.context.navigate
- wasm.idempotency.verify
- wasm.token.meter

## Explicit Denylist
- ambient_authority
- unbounded_disk_write
- unverified_network_egress
- root_credential_read
- raw_cloud_inference_leakage
