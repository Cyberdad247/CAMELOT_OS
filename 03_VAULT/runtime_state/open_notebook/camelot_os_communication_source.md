# CAMELOT-OS COMMUNICATION: SOVEREIGN TELEPHONY, SMS & AGENTIC CARTRIDGE ARCHITECTURE
========================================================================================
Authority: King Arthur (VaShawn O. Head / Vizion)
Knights: SIR_HELIOS (High Herald), LADY_MNEMOSYNE (Living Memory), SIR_MUSE (The Veil), SIR_HEIMDALL (Bifrost Sentinel)
Node Coordinates:
- Orchestrator: cybertronia (100.118.224.52)
- Excalibur Mobile Sentinel: vashawns-s26-ultra (100.106.246.126:8080)
- Auxiliary Sentinel: Moto G Heimdall (100.89.129.105:8092)
- Agent Computer: OpenMuse (100.80.15.18 / fd7a:115c:a1e0::4439:f13)
- Bifrost Gateway: Port :3001 mTLS

1. EXECUTIVE ARCHITECTURE FOUNDATION
This notebook anchors the complete, sovereign, aggregator-free communications architecture of Camelot-OS.
By directly wiring physical cellular radio basebands (Qualcomm Snapdragon 8 Elite on Samsung Galaxy S26 Ultra)
to the sovereign AI control plane over encrypted Tailscale WireGuard tunnels, Camelot-OS achieves 100% bypass
of commercial SMS aggregators (Twilio, Telnyx).

2. CORE COMPONENTS & KINETIC ENGINES
- AndroidSmsTransceiver (control_plane/mesh/android_sms_transceiver.py):
  Executes direct HTTP POST requests to Ktor Netty /messages on 100.106.246.126:8080.
  Features TCP pre-flight reachability checks and disk-backed outbox queueing in 03_VAULT/runtime_state/sms_outbox/
  when the device is in Deep Doze or off-mesh.
- Leaky-Bucket Batch Dispatcher (control_plane/mesh/batch_sms_dispatcher.py):
  Carrier-compliant pacing (2.0s base delay + 0.1-0.4s organic jitter + 4.0s burst cooldown).
  Template variable substitution ({name}, {code}) and atomic disk checkpointing in 03_VAULT/runtime_state/sms_batches/.
- Inbound Runic Router (control_plane/mesh/inbound_sms_router.py):
  Intercepts incoming carrier webhooks (/api/sms/inbound, /v1/sms/webhook), authenticates operator numbers,
  and parses runic directives: //STATUS, //PING, //GO <nonce>, //REJECT, //HELIOS, //MUSE, //VEIL, //HANDSHAKE, //TAILSCALE.
- Mobile Sentinel Watchdog (control_plane/mesh/sentinel_watchdog.py):
  Autonomic monitor checking battery health (<15% alert) and automatically flushing queued outbox messages upon sentinel reconnect.
- Frontier Muse Bifrost Bridge (apps/bifrost/src/frontier_muse.ts):
  Direct HTTP/WebSocket proxy on Bifrost Gateway (:3001/v1/muse) dispatching tasks to Lukas Omega's Landlock sandbox on 100.80.15.18.
- Sir-Muse "The Veil" & Dynamic Frontier Twin (control_plane/mesh/sir_muse_veil.py):
  Canonical Knight Mirror matrix reflecting all Round Table Knights to the operator's phone, orchestrating
  Chimera CloudBrain transformations with Lady Mnemosyne (UUID ba87d454-9335-4f2f-bf9f-f3845a8c6948).
- Sir Heimdall ↔ Sir-Muse Brotherhood Handshake (control_plane/mesh/heimdall_muse_handshake.py):
  5-phase sovereign cryptographic handshake (Receipt HSK-HEIMDALL-MUSE-5D93DA) establishing full-duplex bidirectional transit.
- Dual-Stack Tailscale WireGuard Transport (control_plane/mesh/muse_tailscale_transport.py):
  Binds IPv4 100.80.15.18 and ULA IPv6 fd7a:115c:a1e0::4439:f13 via DERP-relay (nyc) under the 128MB RAM envelope.

3. GOVERNANCE LAWS & MEMORY INVARIANTS
- Titanium Law III (Iron Gate HITL): Operations with risk >= 50 halt and trigger out-of-band cellular challenge nonces (//GO <nonce>).
- Global Law 03 (RAM Scarcity Ceilings): Strict 4,096 MB node ceiling across all mobile sentinels and edge drones.
- Zero Hot-Path Bloat: 100% native Rust/Go/WASM execution paths for high-frequency packet routing.
- Immutable Provenance: Every receipt, handshake, and transmission logged to PROVENANCE_LEDGER.md and verification_ledger.jsonl.
