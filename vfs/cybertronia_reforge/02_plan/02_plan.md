# 02 Plan — Cybertronia Reforge

Required (always-on) services:
- bifrost_sidecar (:8011)
- go_router (:8077)

Optional services:
- cognitive_service (:8092)
- opencodex (:10100)
- omnivoice (:3002)

VPS Hub peer: 100.110.180.18:3001

Steps:
1. Start the always-on supervisor: control_plane/cybertronia_boot.ps1
2. Run: python scripts/check_cybertronia_always_on.py
3. Confirm result is READY.
4. Record the result in 05_seal.

Risks:
- Starting daemons uses RAM; stay under 4 GB.
- Do not edit provenance by hand; use the sync script.