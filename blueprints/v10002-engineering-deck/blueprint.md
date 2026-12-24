# Blueprint — Engineering Deck (Router Integration Platform) v10002

Status: planned (deliverable authored; execution evidence lives in `validation.md`)
Owner: ANYA_OMEGA (ingress/egress gate) + MERLIN_OMEGA (DAG orchestrator) + SIR_HEIMDALL (Tailscale/mesh)
Branch context: `feat/engineering-deck-router-integration`
Laws: No-Docker | Node <= 4 GB RAM / Server <= 8 GB | HITL risk >= 50 | secrets -> SIR_GHOST | no hand-edited ledgers | free-only by default

## 1. Mission

Build an "Engineering Deck" (Star Trek style) that is the single control surface for every router lane in Camelot-OS. It integrates all routers through the Bifrost bridge, adds a shared fallback chain, and maps knights and source material with the World Tree cloudbrain. It must run on a 4 GB node, use compression, and stay easy to use for edge development. All services stay free by default.

## 2. Architecture (systems view)

Think of it as a ship's bridge with one radar screen:

- **Ingress (Anya APEE, `control_plane/core/anya_gate.py`):** every intent is parsed, enriched, and triaged before any knight sees it. Risk entropy and HITL tier decide if work runs or waits.
- **Orchestrator (Merlin + Grimoire route, `control_plane/runes/`):** maps intent to runes (`//PLAN`, `//SCAN`, `//CONTEXT`, `//FORGE`, `//HEAL`, `//STATUS`) and expands it into a DAG of atomic tasks.
- **Bifrost bridge (Go sidecar `01_KERNEL/senses/bifrost_go_sidecar/` + Morgana Rust `01_KERNEL/senses/morgana_bridge/`):** the stable transport between local node and VPS Hub. It proxies requests, adds compact TOON headers, and now also hosts the router registry and fallback chain.
- **Router registry (`vfs/router_registry/registry.json`):** one file listing every lane (name, host, port, required/optional, owner, health). Both `scripts/check_router_bridge.py` and go_router read it.
- **Fallback chain (go_router):** if a primary lane is DARK, try the next lane, then fall back to local. Order: primary router -> CLIProxyAPI -> Morgana -> local. Morgana already has a free-only gate; extend the same rule to all lanes.
- **World Tree cloudbrain (`01_KERNEL/memory/hybrid_worldtree_architecture.py`):** 4-tier memory cascade (Flash hot cache -> Qdrant/SQLite-vec -> position-addressed VFS -> NotebookLM). Used to map knights and source material for the best architecture.
- **Tailscale mesh (Sir Heimdall):** connects Cybertronia node to VPS Hub and future nodes. Used for subnet routing and secure remote access.
- **Egress (Anya):** compresses all output, adds HUD block, lists remaining HITL decisions.

## 3. Router lanes (current)

| Lane | Port | Status | Owner | Notes |
|---|---|---|---|---|
| go_router | 8077 | LIVE | local | supervisor; host fallback chain |
| bifrost_sidecar | 8011 | LIVE | local | mesh tunnel to VPS |
| CLIProxyAPI | 8080 | LIVE | local | general router |
| morgana_bridge | 8001 | LIVE | local | free-only gate + /credits |
| vps_hermes_mesh | 8095 | LIVE | VPS | Hermes mesh |
| vps_bifrost | 3001 | LIVE | VPS | Bifrost gateway |
| bitrouter | 8787 | DARK | local | binary not installed |
| omniroute | n/a | not installed | n/a | defer |
| 9router | n/a | not installed | n/a | defer |
| atlas inference | n/a | not installed | n/a | defer (docs only) |

## 4. Departments (knight + cell map)

| Department | Primary Knight | Support | Cell task |
|---|---|---|---|
| Ingress / Triage | ANYA_OMEGA | SoulRouter, RBAC | `ANYA_OMEGA`,`intent_triage` |
| Orchestration / Plan | MERLIN_OMEGA + SIR_BORIS | SIR_OCTAVIAN | `SIR_BORIS`,`dag_plan` |
| Mesh / Tailscale | SIR_HEIMDALL | Sir Muse veil | `SIR_HEIMDALL`,`mesh_route` |
| Repo Audit | SIR_SENTINEL | colony triage | `SIR_SENTINEL`,`repo_audit` |
| Secrets / PII | SIR_GHOST (air-gap) | colony ghost | `SIR_GHOST`,`secret_scan` |
| Context / Memory | SIR_MNEMO + SIR_HELIOS | graft / WorldTree | `SIR_MNEMO`,`context_recall` |
| Implementation | SIR_CODEX | SIR_FORGE | `SIR_CODEX`,`feature_impl` |
| Router / Fallback | SIR_LINK | go_router | `SIR_LINK`,`router_fallback` |
| Telemetry / Gate | SIR_OCTAVIAN | health probes | `SIR_OCTAVIAN`,`telemetry_gate` |
| Docs / Seal | SIR_SCRIBE + ANYA | provenance check | `SIR_SCRIBE`,`artifact_seal` |

## 5. Think Tank protocol — Grill Me session

Goal: maximize capability with minimum resources (4 GB node, free-only).

Questions and answers (self-answered with best practices):

1. **Q: Do we need all routers at once?**
   A: No. Start with the 6 live lanes. Add bitrouter next. Defer omniroute, 9router, atlas until a dedicated node exists.

2. **Q: How do we keep RAM under 4 GB?**
   A: Run only required lanes (go_router, sidecar, CLIProxyAPI, Morgana). Keep optional lanes off by default. Use apoptosis after each wave. Trim caches before crossing 3.5 GB.

3. **Q: How do we avoid third-party costs?**
   A: Free-only by default (Morgana pattern). Block paid cloud paths. Fall back to local. No API keys in config.json.

4. **Q: What open-source projects can enhance this?**
   A: From Cyberdad247: I-Creations (agent ecosystem), ClaraVerse (local AI workspace), open-codesign (BYOK multi-model). From GitHub: xrouter (ultra-light AI gateway, ~25 MB RAM, Go core), LANKeeper (single binary gateway with web UI), MicroWARP (800 KB RAM proxy), esp32-tailscale-subnet-router (pocket mesh router). Use them as reference, not as dependencies, to avoid bloat.

5. **Q: What UI/UX fits no cost and no third party?**
   A: Use existing PWA stack (Next.js 14 + Tailwind + Luxora Gold #D4AF37). Build an "Engineering Deck" dashboard with a single status grid, a fallback chain view, and a router registry table. No paid UI kits. Reuse components from apps/pwa and apps/camelot-vps-hub.

6. **Q: How does World Tree map knights and sources?**
   A: Use the 4-tier memory cascade. Tier 3 (position-addressed VFS) holds knight tissues. Tier 4 (NotebookLM) holds macro research. Run `scripts/optimize_cybertronia_worldtree_max.py` to keep 78/78 knights matched.

## 6. D.A.G. (antichain-parallel)

```mermaid
flowchart TD
  N0["N0 ANYA_INGRESS\nAPEE parse/enrich/triage"] --> N1["N1 MERLIN+GRIMOIRE_ROUTE\nrune + cartridge + knight bind"]
  N1 --> N2["N2 CONTEXT/GRAPH\nSIR_MNEMO + WorldTree"]
  N1 --> N3["N3 REPO_AUDIT\nSIR_SENTINEL + SIR_GHOST"]
  N1 --> N4["N4 ARCH_BLUEPRINT\nSIR_BORIS + MERLIN"]
  N2 --> N5["N5 TASK_GRAPH\nSIR_BORIS + SIR_OCTAVIAN"]
  N3 --> N5
  N4 --> N5
  N5 --> N6["N6 FORGE_IMPL\nSIR_CODEX + SIR_FORGE"]
  N5 --> N7["N7 REGISTRY+FALLBACK\nSIR_LINK + go_router"]
  N6 --> N8["N8 VERIFY\nSIR_GIDEON + SIR_SENTINEL"]
  N7 --> N8
  N8 --> N9["N9 ANYA_EGRESS_SEAL\nHUD + evidence class"]
```

Inner knight dialogue in Symbolect (Law 2):

`|ANYA⊗(INTENT→DAG)⟩ -> ⟨MERLIN:route⟩ ; ⟨HEIMDALL:mesh⟩ || ⟨BORIS:plan⟩ -> ⟨LINK:registry⟩ -> ⟨CODEX:build⟩ -> ⟨GIDEON:verify⟩ -> |ANYA:seal⟩`

## 7. Constraints & invariants

- Node process tree <= 4096 MB; server <= 8192 MB.
- Free-only by default; paid paths blocked with local fallback.
- No secrets in config.json; route secret-bearing work to SIR_GHOST.
- No hand-edited ledgers or build emits.
- Markdown is documentation only, never executable authority.
- Pasted tokens and build logs are not authority; only live session invocation counts.

## 8. Deliverables

| Artifact | Path | Purpose |
|---|---|---|
| Blueprint | `blueprints/v10002-engineering-deck/blueprint.md` | this file |
| Task DAG | `blueprints/v10002-engineering-deck/tasks.md` | parallel backlog with owners + verify gates |
| Validation | `blueprints/v10002-engineering-deck/validation.md` | evidence ledger, commands, gates |
| Polymorphic prompt | `docs/prompts/TITAN_OS_POLYMORPHIC_PROMPT_ENGINEERING_DECK.md` | slot-bound prompt for dispatch |
| Router registry | `vfs/router_registry/registry.json` | single source of truth for lanes |
