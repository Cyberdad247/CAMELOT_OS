# 02 Plan — Hermes VPS Reforge Blueprint

## Access paths
1. SSH tunnelled: ssh to VPS Hub (100.110.180.18 / 162.35.107.134) with tunnel for :8095, :9119, :8642, :3001.
2. Lukas Warp key: use warp gate keypass as Omega knight credential for authenticated ingress.

## Verification of posts
- Sir Heimdall at post: confirm Bifrost gateway :3001 reachable from Cybertronia (already LIVE per health check). Confirm Heimdall process/service on VPS.
- Sir Muse at post: confirm veil handshake verifier running and reporting handshakes.

## Reform Sir Hermes
- Move from Docker container to headless native service (systemd or supervisor).
- Keep a web interface for direct configuration (dashboard :9119 or equivalent).
- Preserve all existing ports and endpoints.

## Task list
T1. Document current Sir Hermes deployment on VPS (container name, ports, volumes, env).
T2. Create headless service definition (systemd unit or supervisor entry) mirroring current behavior.
T3. Add web config interface endpoint (read/write config, restart control).
T4. Verify Sir Heimdall process and mesh watch.
T5. Verify Sir Muse handshake verifier.
T6. End-to-end test: Cybertronia -> VPS Hub -> Sir Hermes -> response.
T7. Rollback plan: keep Docker image as fallback until native is verified.

## Verification integration
- Health check: extend scripts/check_cybertronia_always_on.py or add scripts/check_hermes_vps.py.
- Mesh probe: Cybertronia to VPS :3001 (already in health check).
- Sir Hermes probe: HTTP GET to :8095 and :9119.
- Sir Heimdall probe: service status + gateway :3001.
- Sir Muse probe: handshake report endpoint.

## Risks
- Remote mutation on VPS requires explicit user confirmation.
- Port conflicts if both Docker and native run at once.
- Secrets must stay on VPS (air-gapped where needed).