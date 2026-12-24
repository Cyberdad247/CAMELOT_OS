# Stage Output: 01_intake

- **Engine:** `CAMELOT_ICM_0MB_RUNNER` (`v11.0-BIFROST-UNIFIED`)
- **Input SHA-256:** `e6693be52c16ef6f`

# 01 Intake — Hermes VPS Reforge Goal

Goal: Access Sir Hermes on VPS Hub, plan implementation, verify Sir Heimdall at post, Sir Muse at post verifying handshakes in the veil, and reform Sir Hermes to be headless (non-Docker) with a web interface for direct configuration.

Constraints:
- VPS Hub is the main always-on peer (per cybertronia_node_roles.md).
- Cybertronia is a secondary interface node under the 4 GB RAM ceiling.
- Do not mutate remote VPS without explicit confirmation.
- Keep changes reversible and documented.

Key roles:
- Sir Hermes (HERMES_PRIME): VPS Hub cognitive/rnd knight, port :8095, dashboard :9119, gateway :8642.
- Sir Heimdall: Bifrost Guardian, watches mesh and gateway.
- Sir Muse: Veil handshake verifier.

Access methods to plan:
- SSH tunnelled access to VPS Hub.
- Lukas Warp key (warp gate keypass) as an Omega knight credential.
