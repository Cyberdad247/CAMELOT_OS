# Cybertronia Node Roles

Date: 2026-12-22

## Role decision
- VPS Hub integration is the main always-on peer.
- Bifrost bridge mesh tunneling is always on.
- Cybertronia acts as a secondary interface node.
- Cybertronia keeps the full Bifrost bridge architecture so it can reach all empires.

## What this means in practice
- Cybertronia (100.118.224.52) is not the primary owner of state.
- VPS Hub (100.110.180.18 / 162.35.107.134) holds the main CloudBrain and state.
- Bifrost bridge mesh tunneling must stay up so Cybertronia can talk to all empires.
- On Cybertronia, the `bifrost_sidecar` daemon is an always-on service.

## Always-on services on Cybertronia
- go_router (:8077)
- bifrost_sidecar (:8011)  (Bifrost bridge mesh tunneling)
- cognitive_service (:8092)
- opencodex (:10100)
- omnivoice (:3002)

## VPS Hub peer (always-on remote)
- VPS Hub KVM563: 100.110.180.18 / 162.35.107.134
- Hermes Prime: :8095
- Bifrost gateway: :3001

## Service baseline (required vs optional)

Required (must be LIVE for Cybertronia to be READY):
- bifrost_sidecar (:8011)  (Bifrost bridge mesh tunneling)
- go_router (:8077)

Optional (start if needed):
- cognitive_service (:8092)
- opencodex (:10100)
- omnivoice (:3002)

The health check `scripts/check_cybertronia_always_on.py` fails if any required service is DARK.

## Health check
Run `python scripts/check_cybertronia_always_on.py` to verify ports and VPS reachability.

## Router bridge (always-on lanes)
- CLIProxyAPI (:8080) — LIVE (local Cybertronia).
- Morgana bridge (:8001) — LIVE (built from 01_KERNEL/senses/morgana_bridge, now in supervisor).
- Bifrost sidecar (:8011) — LIVE.
- VPS Hermes mesh (:8095) — LIVE.
- VPS Bifrost (:3001) — LIVE.
- BitRouter (:8787) — not installed; supervisor entry removed until binary exists.
- Omniroute, 9router, atlas inference — not installed; deferred to a future Tailscale node.

Probe: `python scripts/check_router_bridge.py`.

Run `python scripts/check_cybertronia_always_on.py` to verify ports and VPS reachability.