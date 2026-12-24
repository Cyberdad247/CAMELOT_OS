# Cyberdad247 Assimilation Audit — Engineering Deck + Multi-Persona Voice Router

Status: planned (audit authored; execution requires HITL approval)
Owner: ANYA_OMEGA (gate) + MERLIN_OMEGA (DAG) + SIR_HEIMDALL (mesh)
Laws: free-only default | node <= 4 GB | secrets -> SIR_GHOST | HITL risk >= 50

## 1. Scope
Audit public repositories by Cyberdad247 (and relevant GitHub projects) that can enhance
the Engineering Deck router integration and the multi-persona voice router, with minimum
resources and zero third-party cost.

## 2. Repositories audited (relevant subset)

| Repo | Language | What it does | Fit for Camelot-OS | Evidence class |
|---|---|---|---|---|
| Cyberdad247/9router | (JS/Go) | Unlimited free AI coding; 40+ providers; auto-fallback; RTK -40% tokens | Directly fills the missing `9router` lane; free-only + fallback | planned |
| Cyberdad247/ClaraVerse | TypeScript | Privacy-first local AI workspace; Ollama chat; tool calling; agent builder; n8n-style automation; no backend, no API keys | Reference for local-first, zero-cost voice router and agent builder | planned |
| Cyberdad247/open-codesign | TypeScript | BYOK multi-model (Claude, GPT, Gemini, Kimi, GLM, Ollama); prompt -> prototype/slides/PDF | Reference for multi-model routing in voice router and dashboard | planned |
| Cyberdad247/cherry-studio | TypeScript | 300+ assistants; agentic desktop; unified access to frontier LLMs | Reference for persona matrix and assistant catalog | planned |
| Cyberdad247/I-Creations | Python | Agent creation ecosystem | Reference for agent forging patterns (Python glue only) | planned |
| Cyberdad247/agents-router | Rust | Fast local-only AI agent updates across platforms | Reference for Rust-based agent update channel | planned |
| Cyberdad247/smolvm | Rust | Lightweight self-contained VMs | Reference for edge sandboxing (deferred) | aspirational |
| Cyberdad247/activepieces | TypeScript | AI workflow automation (280+ MCP servers) | Reference for workflow orchestration patterns | aspirational |
| Cyberdad247/agent-orchestrator | (TS/Go) | Fleet supervision of coding agents | Reference for supervisor patterns | aspirational |

## 3. Patterns to assimilate (minimum resources)

1. **9router as a router lane** — install and register it in `vfs/router_registry/registry.json`.
   It already provides 40+ providers, auto-fallback, and RTK token reduction (-40%).
   This directly satisfies free-only + fallback goals. Priority: high.

2. **ClaraVerse local-first design** — no backend, no API keys, Ollama-based.
   Apply to the multi-persona voice router: keep inference local by default,
   use air-gapped models for secret-bearing work (SIR_GHOST rule).

3. **open-codesign BYOK multi-model** — one-click import of API keys.
   Apply to the voice router persona selector: allow per-persona model binding
   without storing secrets in config.json (route to SIR_GHOST).

4. **cherry-studio persona matrix (300+ assistants)** — scale the voice router
   persona list while keeping memory low (lazy load personas, apoptosis after use).

5. **agents-router Rust channel** — fast local agent updates.
   Apply to the Cybertronia supervisor for agent binary updates.

## 4. Integration plan (Engineering Deck + voice router)

### Wave A — Router lane (high priority)
- A1: Clone/audit 9router repo locally (read-only first).
- A2: Build 9router binary or run via node; add to supervisor.
- A3: Register lane in registry; update health probe.
- A4: Verify free-only + fallback chain includes 9router.

### Wave B — Multi-persona voice router enhancements
- B1: Add persona-to-model binding (BYOK pattern from open-codesign).
- B2: Add local-first inference toggle (ClaraVerse pattern).
- B3: Lazy-load persona list (cherry-studio pattern) to save RAM.
- B4: Add agent update channel (agents-router Rust pattern).

### Wave C — Workflow/automation (deferred)
- C1: Study activepieces MCP patterns for future workflow automation.
- C2: Study agent-orchestrator for fleet supervision improvements.

## 5. Resource impact (4 GB node ceiling)
- 9router: estimate ~100-200 MB (Node.js) or less if Go core.
- ClaraVerse patterns: zero new cost (design reference only).
- open-codesign: design reference only.
- cherry-studio: design reference only.
- agents-router: Rust binary, low RSS (~10-20 MB).
- Total new runtime: < 250 MB if only 9router + agents-router run.

## 6. Risks and HITL triggers
- Risk >= 50: cloning/building external repos -> [HUMAN_GATE] required.
- Secrets: never commit API keys; route to SIR_GHOST.
- License check: verify each repo's license before assimilation.
- RAM: monitor node; turn off optional lanes if > 3.5 GB.

## 7. Verification commands
- `python scripts/check_router_bridge.py` (expect 9router LIVE after install)
- `npm --prefix apps/pwa run typecheck`
- `python scripts/check_knight_registry.py`
- `python scripts/sync_provenance.py --check`

## 8. Next move
If approved, start Wave A (9router audit + install) as the first concrete step.
Wave B and C follow after Wave A is verified.