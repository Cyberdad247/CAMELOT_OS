# Validation — Engineering Deck v10002

Status: planned
Owner: SIR_OCTAVIAN (telemetry) + ANYA_OMEGA (egress)

## Evidence classes
Every claim is labeled: confirmed | planned | aspirational | rejected.

## Command evidence (to run during implementation)

| Gate | Command | Expected | Class |
|---|---|---|---|
| Router bridge health | `python scripts/check_router_bridge.py` | READY (6+ LIVE) | confirmed (current) |
| Cybertronia always-on | `python scripts/check_cybertronia_always_on.py` | READY | confirmed (current) |
| Hermes VPS | `python scripts/check_hermes_vps.py` | READY | confirmed (current) |
| Knight registry | `python scripts/check_knight_registry.py` | HEALTHY | confirmed (current) |
| Provenance sync | `python scripts/sync_provenance.py --check` | 6/6 IN SYNC | confirmed (current) |
| World Tree optimizer | `python scripts/optimize_cybertronia_worldtree_max.py` | 78/78 knights | confirmed (current) |
| Morgana credits | `curl http://127.0.0.1:8001/credits` | free_allowance + free_only | confirmed (current) |
| PWA typecheck | `npm --prefix apps/pwa run typecheck` | no errors | planned |
| PWA lint | `npm --prefix apps/pwa run lint` | no errors | planned |
| Scoped tests | `npm run test` (pwa) | green | planned |

## HITL triggers
- Risk >= 50 on any mutation: halt at `[HUMAN_GATE]`.
- Secrets/PII found: route to SIR_GHOST, stop.
- Destructive op (force-push, git gc, infra purge, rollback delete): explicit HITL confirmation.
- Paid cloud path: blocked by default; requires operator token to override.

## RAM verification
- Node ceiling 4096 MB: check with process memory tools before and after each wave.
- Server ceiling 8192 MB: VPS only.
- If node exceeds 3500 MB, turn off optional lanes and trim caches.

## Fallback verification
- Simulate a DARK lane (stop one service) and confirm go_router uses next lane.
- Confirm `/fallback` reports active lane and reason.
- Confirm Morgana `/credits` still returns free-only when paid path blocked.

## UI/UX verification (manual, no third-party)
- Dashboard loads on existing PWA stack.
- Status grid shows all lanes with LIVE/DARK.
- Fallback chain view shows order and active lane.
- RAM widget shows current vs 4 GB ceiling.
- No paid UI kits or external services used.

## Open-source reference list (no cost)
From Cyberdad247:
- I-Creations (agent ecosystem) — reference for agent creation patterns.
- ClaraVerse (local AI workspace) — reference for local-first, no-API-key design.
- open-codesign (BYOK multi-model) — reference for multi-model routing.
- awesome-free-services-for-your-next-startup-or-saas — reference for free service catalog.

From GitHub (lightweight):
- johsua092-ui/xrouter — ultra-light AI gateway (~25 MB RAM, Go core, 40+ providers). Reference for low-spec routing.
- KilimcininKorOglu/lankeeper — single static binary gateway with embedded web UI. Reference for single-binary deploy.
- ccbkkb/MicroWARP — 800 KB RAM proxy. Reference for ultra-low memory tunneling.
- Csontikka/esp32-tailscale-subnet-router — pocket Tailscale router. Reference for edge mesh.

## Rollback plan
- Disable fallback env flag; go_router returns to single-lane mode.
- Remove bitrouter from supervisor; mark DARK in registry.
- Turn off optional lanes if RAM exceeds ceiling.
- Revert dashboard changes via git (no destructive ops).

## Evidence ledger (current snapshot)
- Router bridge: READY (6 LIVE, 1 DARK, 3 not installed).
- Cybertronia always-on: READY.
- Hermes VPS: READY.
- Knight registry: HEALTHY (120 souls, 59 sheets).
- Provenance: 6/6 IN SYNC.
- World Tree: 78/78 knights matched.
- Morgana credits: free-only, allowance 0, paid blocked.
