# Hermes VPS Reforge Blueprint

Date: 2026-12-22

## Summary
Plan to access Sir Hermes on VPS Hub, verify Sir Heimdall and Sir Muse at their posts, and reform Sir Hermes into a headless (non-Docker) service with a web configuration interface.

## Access
- SSH tunnelled to VPS Hub (100.110.180.18 / 162.35.107.134).
- Lukas Warp key (warp gate keypass) as Omega knight credential.

## Verification of posts
- Sir Heimdall: Bifrost Guardian. Confirm gateway :3001 reachable and Heimdall process alive.
- Sir Muse: Veil handshake verifier. Confirm handshake report endpoint active.

## Reform Sir Hermes
- From Docker container to headless native service.
- Keep web interface for direct configuration.
- Preserve ports :8095, :9119, :8642.

## Task list
T1. Document current deployment.
T2. Create headless service definition.
T3. Add web config interface.
T4. Verify Sir Heimdall.
T5. Verify Sir Muse.
T6. End-to-end test.
T7. Rollback plan (keep Docker fallback).

## Verification integration
- Add or extend health checks for Sir Hermes, Sir Heimdall, Sir Muse.
- Mesh probe: Cybertronia -> VPS :3001 (already LIVE).

## Execution status (2026-12-22)

- Access: SSH to VPS Hub succeeded (root, camelot_oci_ed25519 key).
- Sir Heimdall: at post. Bifrost gateway :3001 LIVE.
- Sir Muse: at post. Handshake HSK-HEIMDALL-MUSE-9CF89E status BONDED_BIDIRECTIONAL. Veil files present.
- Sir Hermes: already headless/native (hermes-agent.service + vps-hermes-bridge.service). Docker containers are exited (old).
- Reform actions taken:
  1. Fixed systemd quoting bug in vps-hermes-bridge.service (Environment value with space). Service restarted; now active on :8097. Backup saved.
  2. Built Hermes web UI (npm run build) so direct configuration interface is available.
  3. Restarted hermes-agent.service; web UI now returns HTTP 200 on 127.0.0.1:8642.
- Notes:
  - hermes-agent binds 127.0.0.1:8642 (loopback). Remote access via SSH tunnel: ssh -L 8642:127.0.0.1:8642 camelot-vps
  - vps_mobile_mesh_bridge (python3) holds :8095 and fronts :8642.
  - Go bridge (vps_hermes_bridge) runs on :8097.
  - Go bridge service description says Port :8095 but env PORT=8097 (minor doc mismatch).

## Next step
Decide whether to expose :8642 beyond loopback or keep SSH tunnel. If exposing, update IPAddressAllow and bind host, then restart.