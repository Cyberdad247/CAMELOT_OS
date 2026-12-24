# Plan — CloudBrain + Router Hardening (5 Audit Recommendations)

Status: planned (HITL approval required before execution)
Owner: ANYA_OMEGA (gate) + MERLIN_OMEGA (DAG) + SIR_HEIMDALL (mesh)

## Recommendation 1: go_router proxies to active fallback lane
- Task 1.1: Add a reverse-proxy handler in go_router that forwards `/route/*` to the active lane.
- Task 1.2: Use registry to pick the active lane; retry next lane on 5xx/timeout.
- Task 1.3: Expose `/route/status` showing which lane served the last request.
- Verify: `curl /route/health` returns 200 from a live lane; stop one lane and confirm reroute.

## Recommendation 2: Wire CloudBrain query to Bifrost-first/VPS-second/local
- Task 2.1: Add `cloudbrain_query()` in cloudbrain_connector that tries Bifrost, then VPS, then local tissue.
- Task 2.2: Use the existing reachability probe as the gate.
- Task 2.3: Fall back to NotebookLM only if all three are down.
- Verify: unit test with mocked probes; run `python cloudbrain_connector.py --status`.

## Recommendation 3: Persist Watchtower alerts
- Task 3.1: Write alerts to `logs/cybertronia/watchtower.log` (append).
- Task 3.2: Expose `/alerts` endpoint on go_router (read last N lines).
- Task 3.3: Add a simple rotation (max 1 MB).
- Verify: trigger a DARK lane and confirm log entry + `/alerts` output.

## Recommendation 4: Pin router binary versions
- Task 4.1: Add `version` and `checksum` fields to registry lanes.
- Task 4.2: Record 9router (0.6.5) and bitrouter (1.0.0-alpha.33) versions + sha256.
- Task 4.3: Add a check script that verifies installed version matches registry.
- Verify: `python scripts/check_router_versions.py` passes.

## Recommendation 5: RAM guard in supervisor
- Task 5.1: Add a memory check in cybertronia_boot.ps1 (every 30s).
- Task 5.2: If node RAM > 3.5 GB, stop optional lanes (bitrouter, 9router) and log.
- Task 5.3: Restart them when RAM drops below 3.0 GB.
- Verify: simulate high RAM (or lower threshold in test) and confirm lanes stop.

## Execution order
1. Task 1 (proxy) — highest value, unblocks reroute.
2. Task 2 (CloudBrain wiring) — improves reliability.
3. Task 3 (Watchtower persistence) — improves observability.
4. Task 4 (version pinning) — improves security.
5. Task 5 (RAM guard) — protects 4 GB ceiling.

## HITL triggers
- Any change to go_router requires rebuild + restart (risk >= 50).
- Supervisor changes require parse check and manual restart.
- Version pinning requires network access to fetch checksums.