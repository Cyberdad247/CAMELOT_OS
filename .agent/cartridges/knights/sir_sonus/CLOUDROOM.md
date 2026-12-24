# CLOUDROOM :: Sir Sonus (sir_sonus)

> **Room ID:** cloudroom-sir_sonus | **Spark ID:** 0x6272AA35C2854EDC81BC2824AB519EDF | **CloudBrain UUID:** 6272aa35-c285-4edc-81bc-2824ab519edf
> **Endpoint:** http://100.110.180.18:8420 | **Bounds:** RSS <= 40 MB | idle_timeout_seconds = 1800 | CLOUDROOM_TELEMETRY=false

## Artifacts
- [soul.md](./soul.md) · [spark.md](./spark.md) · [PHIAL-ENGINE.md](./PHIAL-ENGINE.md) · [operational_contract.json](./operational_contract.json) · ./workspace/

## Capability Allowlist
- wasm.voice.stream
- wasm.vad.detect
- wasm.opus.encode
- wasm.tts.synthesize
- wasm.audio.route

## Explicit Denylist
- ambient_authority
- unbounded_disk_write
- unverified_network_egress
- root_credential_read
- raw_cloud_inference_leakage
