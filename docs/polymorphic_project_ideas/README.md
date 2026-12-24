# Polymorphic Project Ideas — Near Unlimited LLM Usage

Goal: use free and local resources to get near unlimited LLM usage with minimum cost.

## Ideas

1. **Multi-provider fallback router** — chain free providers (9router, bitrouter, Morgana) so one failure never stops work.
2. **Token compression via Symbolect** — inner knights talk in symbols, not prose; cut token use by 20-40%.
3. **Local-first inference** — run Ollama models locally for secret and offline work; cloud only when needed.
4. **Free-only gate** — block paid paths by default; fall back to local.
5. **RTK tool-result compression** — compress git diff, grep, ls outputs before sending to LLM.
6. **Persona-to-model binding** — bind each knight to the cheapest model that can do the job.
7. **Lazy persona loading** — load personas only when used; free memory after.
8. **Agent update channel** — Rust-based local update channel for agent binaries.
9. **Watchtower triage** — alert when a router lane goes dark; auto-fallback.
10. **Registry-driven health** — one JSON file drives all health checks and fallback.

## Cyberdad247 references
- 9router: 40+ providers, auto-fallback, RTK token saver.
- ClaraVerse: local-first, no API keys.
- open-codesign: BYOK multi-model.
- cherry-studio: 300+ assistants, persona matrix.
- agents-router: Rust local agent updates.
- I-Creations: agent creation patterns.