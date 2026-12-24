# CloudBrain Architecture Feedback — 5-10 Enhancement Ideas

Status: planned (brainstorm; implementation requires HITL approval)
Owner: ANYA_OMEGA + MERLIN_OMEGA + SIR_HEIMDALL

## Current state
- Hybrid memory router: L1 Redis/LRU -> L2 MemCastle -> L3 Open-Notebook -> L4 NotebookLM.
- CloudBrain connector: World Tree tether, SDK priority chain, local tissue fallback.
- New fallback order: Bifrost (first) -> VPS (second) -> local.

## Enhancement ideas (5-10)

1. **Bifrost-first query gate** — Before calling NotebookLM, check if the Bifrost sidecar is up; if so, route the query through it to a local cache. This keeps traffic on the mesh and reduces cloud calls.

2. **VPS second hop** — If Bifrost is down, try the VPS Bifrost gateway. Use it as a relay to the cloud brain. Fall back to local tissue if both are down.

3. **Local tissue as final fallback** — Always keep the open-notebook tissue as the last resort so queries never fully fail.

4. **Circuit breaker for cloud** — Track NotebookLM failures; after N failures, skip cloud for a cooldown period and serve from local cache only.

5. **Token budget per tier** — Assign a token budget to each tier; if a tier exceeds its budget, escalate to the next tier. This prevents runaway cloud costs.

6. **Symbolect compression before cloud** — Compress the query into Symbolect before sending to NotebookLM to cut tokens by 20-40%.

7. **Knight-scoped cache keys** — Include knight_id in cache keys so different knights do not share stale results.

8. **Outbox retry with backoff** — When a push fails, queue it in the outbox and retry with exponential backoff instead of dropping it.

9. **RAM-aware eviction** — Evict L1 cache entries more aggressively when node RAM exceeds 3.5 GB.

10. **Health probe endpoint** — Expose a `/cloudbrain/health` endpoint that reports Bifrost, VPS, and local status for triage.

## Verification
- Run `python 01_KERNEL/memory/hybrid_worldtree_architecture.py` and confirm Bifrost/VPS/local all ONLINE.
- Run `python 01_KERNEL/memory/cloudbrain_connector.py --status` and confirm cohort telemetry.