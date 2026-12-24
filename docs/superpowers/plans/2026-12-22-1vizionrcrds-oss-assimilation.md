# Open-Source Assimilation: 1VIZIONRCRDS (G0-G14)

**Budget:** $0 (existing VPS services only). **Date:** 2026-12-22.

## Governing Principle

Prefer native functionality and existing infrastructure before introducing new services. Only add a tool if it (a) uses existing VPS resources (Node, Docker, nginx, Open Notebook, Bifrost, Hermes), (b) has no new database or GPU requirement, and (c) does not duplicate an existing capability.

## Evaluation

### 1. caddyserver/caddy — Reverse proxy, automatic HTTPS
- What: Go web server/reverse proxy with automatic TLS cert provisioning/renewal.
- Fit: VPS already runs nginx with sslip.io cert. Caddy is a replacement, not an addition.
- Decision: **Defer (do not integrate now).** Nginx works and is configured. Migrating to Caddy adds risk and downtime with no $0 benefit. Re-evaluate if a real domain is added (Caddy's auto-HTTPS then justifies the swap).
- Evidence needed to integrate later: domain DNS pointing to VPS, ports 80/443 open, backup of nginx conf.

### 2. timgit/pg-boss — PostgreSQL job queue
- What: Node.js job queue backed by PostgreSQL (SKIP LOCKED, retries, scheduling).
- Fit: VPS has NO PostgreSQL (Open Notebook uses SurrealDB; no Postgres installed). App has no async job workload today. Adding Postgres = new infra + RAM.
- Decision: **Defer (do not integrate now).** No PostgreSQL available ($0 constraint). Re-evaluate if async jobs (email, PDF, slow APIs) are added and Postgres is provisioned.
- Evidence needed to integrate later: Postgres provisioned, connection string, job volume estimate.

### 3. microsoft/playwright — E2E browser testing
- What: Cross-browser (Chromium/Firefox/WebKit) E2E test framework with auto-wait, assertions, offline testing.
- Fit: Already added by `review/vizionville-release-checks` (Playwright + offline regression checks). $0. Directly supports G3 (T4) and G6 (PWA/gameplay).
- Decision: **Integrate (already in review branch).** Use for PWA install/offline, booth, Vizionville route smoke, and regression. Run on VPS in headless mode (Chromium only, to save RAM).
- Evidence needed: `npx playwright test` exits 0; HTML report generated.

### 4. louislam/uptime-kuma — Self-hosted monitoring
- What: Self-hosted uptime monitor + status page, Docker-based, 90+ notification channels, SQLite/MariaDB.
- Fit: VPS has Docker. $0. Useful for G14 (continuous monitoring) of app + Open Notebook + Bifrost + Hermes.
- Decision: **Integrate (optional, T15).** Run as Docker container on a free port (not 3001, which is Bifrost). Behind existing nginx. Use SQLite (default) to avoid new DB. Port 3010 suggested.
- Evidence needed: container healthy; status page reachable; monitor for app returns up.

## Integration Plan (selective)

| Tool | Integrate? | When | Task |
|---|---|---|---|
| Caddy | No (defer) | Only if real domain added | n/a |
| pg-boss | No (defer) | Only if Postgres + async jobs | n/a |
| Playwright | Yes | T4 (G3) and T7 (G6) | add to build/test steps |
| Uptime Kuma | Yes (optional) | T15 (G14) | Docker on port 3010, nginx route |

## Constraints
- No new paid services. No new databases unless Postgres already exists (it does not).
- Keep nginx as the edge proxy.
- Keep Uptime Kuma on SQLite to avoid new infra.
- Playwright runs headless Chromium only on VPS to limit RAM.

## Rollback
- Playwright: remove test files/devDeps (revert commits).
- Uptime Kuma: `docker rm -f uptime-kuma`; remove nginx route; no impact on app.
- Caddy/pg-boss: not integrated, no rollback needed.

---

## Additional Evaluations (second batch)

### 5. coollabsio/coolify — Self-hosted PaaS (Docker + Traefik/Caddy)
- What: PaaS dashboard that builds/deploys apps, manages Docker, reverse proxy, certs, health checks.
- Fit: VPS already runs nginx + pm2 + Docker (Open Notebook). Coolify wants to take over Docker/ports and adds 3 containers (coolify, coolify-db Postgres, coolify-redis). Heavy and conflicts with existing setup.
- Decision: **Defer.** Adds RAM/disk and port conflicts. Re-evaluate if many more apps are added.

### 6. knadh/listmonk — Newsletter/mailing list manager (Go + Postgres)
- What: Single Go binary + Postgres. High throughput, low RAM (~57MB peak).
- Fit: Requires Postgres (not on VPS). App has no newsletter feature today.
- Decision: **Defer.** No Postgres. If email marketing is added later, listmonk is the pick (lightest). Use Kestrel/QQueue only if Cloudflare infra is preferred.

### 7. umami-software/umami — Privacy analytics (Next.js + Postgres)
- What: Cookieless web analytics. Self-host needs Postgres; free cloud tier exists (100K events/mo).
- Fit: No Postgres on VPS. Self-hosted deferred. Cloud free tier is $0 but is a third-party service.
- Decision: **Optional via free cloud tier only.** Self-hosted deferred until Postgres exists. Keep it optional (G10/G11).

### 8. katspaugh/wavesurfer.js — Audio waveform visualization (JS, ~11.9KB gzip, TS)
- What: Interactive waveform rendering + playback. Plugins: regions, timeline, minimap, record, spectrogram.
- Fit: App is a music platform (Suno/YouTube listening). Waveform UI enhances listening room. $0, small bundle, TS types included.
- Decision: **Integrate (G7/T8).** Add to listening/player UI. Low risk.

### 9. ACE-Music/ACE-Step-1.5 — Open music generation model (MIT, <4GB VRAM)
- What: Local music gen model. Quality between Suno v4.5-v5. Requires GPU (4GB+ VRAM).
- Fit: VPS has no GPU. Cannot run. Quality below Suno. Adds new infra ($).
- Decision: **Defer.** Keep Suno/Bifrost. Re-evaluate if a GPU node is added.

### 10. serwist/serwist — PWA service worker (Workbox fork, Turbopack support)
- What: Maintained PWA library. @serwist/turbopack supports Next.js 16 (Turbopack default). Offline caching, precaching, fallbacks.
- Fit: App already has public/sw.js + manifest. Serwist improves offline + precaching. $0.
- Decision: **Integrate (G6/T7).** Use @serwist/turbopack. Replaces/augments existing sw.js.

### 11. supabase/ssr — Supabase SSR auth helpers (cookie sessions)
- What: Cookie-based auth for Next.js SSR.
- Fit: App has working auth (admin password + member access codes). Supabase = new infra/rewrite.
- Decision: **Defer.** Keep existing auth. Re-evaluate if user accounts/OAuth needed.

### 12. stripe/stripe-node — Stripe payments SDK
- What: Server-side Stripe SDK (Node 20+). Checkout Sessions, webhooks.
- Fit: Enables merch checkout. Requires user's Stripe account + keys. Feature addition, not blocking deploy.
- Decision: **Defer (optional, G9).** Integrate when merch checkout is prioritized. Needs STRIPE_SECRET_KEY + webhook secret from user.

## GitHub Alternatives (lower resource / faster / cheaper)

| Need | Alternative | Why |
|---|---|---|
| Uptime monitoring (lighter than Kuma) | Vigilant Vole (Rust, ~20MB Docker) | Smaller footprint, similar features |
| Server monitoring | Beszel (lightweight, Docker stats) | Low RAM, ready-to-use |
| Job queue (no Postgres) | Bree (in-process, no broker) | Lightest, no DB needed |
| Job queue (SQLite support) | Pidgey (Next.js, SQLite/Postgres/Redis) | Flexible backend, TS-first |
| Job queue (Postgres) | DataQueue / pg-boss / Graphile Worker | Pick by throughput needs |
| Newsletter (Cloudflare) | Kestrel / QQueue / Ownlist | $0 on Cloudflare infra |
| Newsletter (self-host) | listmonk (still best) | 57MB RAM, single binary |

## Updated Integration Summary

| Tool | Integrate? | When | Gate/Task |
|---|---|---|---|
| Caddy | No (defer) | Real domain added | n/a |
| pg-boss | No (defer) | Postgres + async jobs | n/a |
| Playwright | Yes | T4 (G3), T7 (G6) | T4/T7 |
| Uptime Kuma | Yes (optional) | T15 (G14) | T15 |
| Coolify | No (defer) | More apps added | n/a |
| listmonk | No (defer) | Email marketing added | n/a |
| Umami | Optional (cloud free tier) | G10/G11 | optional |
| wavesurfer.js | Yes | G7/T8 | T8 |
| ACE-Step 1.5 | No (defer) | GPU node added | n/a |
| Serwist | Yes | G6/T7 | T7 |
| supabase/ssr | No (defer) | User accounts needed | n/a |
| stripe-node | Optional | G9 (merch checkout) | T10 |
| Vigilant Vole | Optional (alt to Kuma) | T15 | T15 |
| Bree/Pidgey | Optional (if jobs needed) | as needed | n/a |

## Rollback (additional)
- Serwist: revert next.config + sw.ts changes; restore public/sw.js.
- wavesurfer.js: remove dep + component changes.
- Stripe: remove dep + API routes (revert commits).
- Monitoring (Kuma/Vole): `docker rm`; remove nginx route.

---

## Evaluation Matrix: Maintenance, Hardware, Dependencies, Complexity, Overlap

| Tool | Maintenance activity | Hardware req | Dependency overhead | Integration complexity | Existing overlap |
|---|---|---|---|---|---|
| Playwright | Active (MS, weekly releases) | Node 20+, ~200MB browsers | Dev dep only (@playwright/test) | Low (test files only) | None (new capability) |
| Serwist | Active (weekly releases) | Node 20+ | 3 dev deps (serwist, @serwist/turbopack, esbuild) | Medium (config + sw.ts + route) | Replaces/enhances public/sw.js |
| wavesurfer.js | Active (v8, Sep 2026) | Browser only (client-side) | 1 prod dep (wavesurfer.js) | Low (component-level) | Enhances SunoPlayer/listening UI |
| Uptime Kuma | Active (v2.x) | Docker, ~200MB RAM, SQLite | Docker image only | Low (docker run + nginx route) | None (new capability) |
| Vigilant Vole | Newer (Sep 2026) | Docker, ~20MB RAM | Docker image only | Low | None (alt to Kuma) |
| Beszel | Active | Docker, low RAM | Docker image only | Low | Overlaps with Kuma (server metrics) |
| Caddy | Active (v2.11) | Go binary, ~31MB RAM | System package | High (replaces nginx entirely) | Replaces existing nginx |
| Coolify | Active (66k stars) | 2 CPU, 2GB RAM, Docker | 3 containers (coolify+db+redis) | High (takes over Docker/ports) | Overlaps with pm2+nginx deploy |
| listmonk | Active (v6/v7) | Postgres required, ~57MB RAM | Go binary + Postgres | Medium (needs Postgres) | None (new capability) |
| Umami | Active (v3.x) | Postgres required | Next.js + Postgres | Medium (needs Postgres) | Overlaps with no analytics today |
| ACE-Step 1.5 | Active (Jan 2026) | GPU 4GB+ VRAM | Python/PyTorch stack | High (GPU infra) | Overlaps with Suno/Bifrost song gen |
| supabase/ssr | Active | Supabase project or self-host | @supabase/ssr + @supabase/supabase-js | High (auth rewrite) | Replaces existing auth (admin/member codes) |
| stripe-node | Active (v23) | Node 20+ | 1 prod dep (stripe) | Medium (API routes + webhooks) | None (new capability: payments) |
| pg-boss | Active (v12) | Postgres required | 1 prod dep + Postgres | Medium (needs Postgres) | None (new capability) |
| Bree | Active | Node only (in-process) | 1 prod dep (bree) | Low (in-process scheduler) | None (new capability) |
| Pidgey | Active | SQLite/Postgres/Redis | 1 prod dep | Low (Next.js native) | None (new capability) |

### Summary by dimension
- **Lowest resource:** Vigilant Vole (20MB), Beszel, Bree (in-process), wavesurfer.js (client-side).
- **Lowest integration effort:** wavesurfer.js, Playwright, Bree, Pidgey.
- **Highest overlap risk:** Coolify (overlaps deploy), supabase/ssr (overlaps auth), Caddy (overlaps nginx), ACE-Step (overlaps song gen).
- **Blocked by missing infra:** listmonk, Umami, pg-boss, ACE-Step (need Postgres or GPU).
- **Safe to integrate now:** Playwright, Serwist, wavesurfer.js (all $0, low risk, no new infra).

---

## Long-Term Maintenance Costs

Estimated ongoing cost to keep each tool healthy in production ($0 = no paid service; hours = operator time).

| Tool | Update cadence | Security patch burden | Operational burden | Long-term cost |
|---|---|---|---|---|
| Playwright | Weekly releases | Low (dev dep, not in prod bundle) | Run tests in CI/local; update browsers | $0 + ~1h/mo |
| Serwist | Weekly releases | Low (client-side, no server secrets) | Update when Next.js upgrades; check SW cache invalidation | $0 + ~1h/quarter |
| wavesurfer.js | Monthly releases | Low (client-side, no secrets) | Update minor versions; test audio routes | $0 + ~0.5h/quarter |
| Uptime Kuma | Monthly releases | Medium (Docker image, web UI auth) | Docker pull + restart; backup SQLite volume | $0 + ~1h/mo |
| Vigilant Vole | Newer (unproven) | Low (Rust binary, single container) | Docker pull + restart | $0 + ~0.5h/mo |
| Beszel | Active | Low | Docker + agent updates | $0 + ~0.5h/mo |
| Caddy | Stable (v2.11) | Low (auto-TLS) | If adopted: replace nginx, re-test all routes | $0 + high one-time migration cost |
| Coolify | Active | Medium (3 containers, Postgres for Coolify) | Heavy: updates, backups, port management | $0 + ~4h/mo (not worth it) |
| listmonk | Stable (v6/v7) | Medium (Postgres + email deliverability) | DB backups, SMTP reputation, bounce handling | $0 + ~2h/mo (if email marketing active) |
| Umami | Active (v3) | Medium (Postgres, Next.js vulns) | DB backups, schema migrations | $0 + ~2h/mo |
| ACE-Step 1.5 | Active (research) | High (PyTorch/CUDA, model weights) | GPU drivers, model updates, VRAM management | GPU cost + ~4h/mo (deferred) |
| supabase/ssr | Active | Medium (auth security, RLS policies) | Supabase project maintenance or self-host Postgres | $0 (cloud free tier) or Postgres cost + ~2h/mo |
| stripe-node | Active (v23) | Low (SDK updates) | Webhook endpoint maintenance, API version pins | $0 + Stripe fees (2.9% + 30c per txn) + ~1h/mo |
| pg-boss | Active (v12) | Low (library) | Postgres maintenance, job table bloat cleanup | Postgres cost + ~1h/mo |
| Bree | Stable | Low (in-process) | None (runs in app process) | $0 + ~0.5h/quarter |
| Pidgey | Active | Low | DB migrations if switching backends | $0 + ~0.5h/quarter |

### Key observations
- **Zero-cost forever:** Playwright, Serwist, wavesurfer.js, Bree, Pidgey (dev/test/client-side, no runtime infra).
- **Low recurring cost:** Vigilant Vole, Beszel, Uptime Kuma (Docker + monthly updates).
- **Medium recurring cost:** listmonk, Umami, supabase, pg-boss (Postgres maintenance + backups).
- **High recurring cost:** Coolify (3 containers + heavy ops), ACE-Step (GPU + drivers).
- **Transaction-based cost:** Stripe (2.9% + 30c per payment — only if merch sells).
- **Recommendation:** Integrate only zero/low-cost tools now. Defer medium/high-cost tools until revenue or infra justifies them.

---

## Security Advisories

### App dependencies (npm audit)
- `apps/one-vizion-records` (master): **0 vulnerabilities** (offline audit, 2026-12-22).
- `apps/one-vizion-records` (review/vizionville-release-checks): **0 vulnerabilities** (offline audit, 2026-12-22).
- Note: running `npm audit` inside the monorepo scans root workspaces (false positives from Camelot deps). Audit must run in an isolated copy.

### VPS exposure
- Public ports: 22 (SSH), 80 (nginx), 8096 (HTMX, Tailscale-bound). All app services (3001, 3002, 5055, 9119) are localhost-only.
- Port 3002 (app) must remain localhost-only; nginx proxies public traffic.
- Ensure nginx has TLS (existing sslip.io cert) and security headers (X-Content-Type-Options, X-Frame-Options, Referrer-Policy) — already present in ovr-notebook.conf; replicate for app route.

### Secrets handling
- All secrets (admin password, member codes, API keys) must be server-side env only (`.env` on VPS, not committed).
- Verify no secrets in `.next/static` or client bundle (`grep -R` for key patterns).
- Confirm `.env` and `.env.local` are gitignored (check .gitignore).

### Action items before deploy
1. Run `npm audit` on merged code in isolated copy (T2).
2. Add security headers to app nginx route (T7).
3. Verify no secrets in client bundle (T6).
4. `.gitignore` covers `.env*` (except `.env.example`) — verified. No change needed.

---

## License and Commercial Compatibility

| Tool | License | Commercial use | Obligations | Compatible with commercial product? |
|---|---|---|---|---|
| Playwright | Apache-2.0 | Yes (free) | Keep notices; state changes if redistributing | Yes |
| Serwist | MIT | Yes (free) | Keep copyright notice | Yes |
| wavesurfer.js | BSD-3-Clause | Yes (free) | Keep copyright notice; no endorsement use of name | Yes |
| Uptime Kuma | MIT | Yes (free) | Keep copyright notice | Yes |
| Vigilant Vole | AGPL-3.0 | Yes (free) | Copyleft: if modified and served over network, source must be available | Review before integrating (AGPL network clause) |
| Coolify | Apache-2.0 | Yes (free) | Keep notices | Yes (deferred) |
| listmonk | AGPL-3.0 | Yes (free) | Copyleft: source disclosure on network use | Review before integrating (AGPL) |
| Umami | MIT | Yes (free) | Keep copyright notice | Yes |
| ACE-Step 1.5 | MIT | Yes (free) | Keep copyright notice | Yes (deferred, no GPU) |
| supabase/ssr | MIT | Yes (free) | Keep copyright notice | Yes (deferred) |
| stripe-node | MIT | Yes (free) | Keep copyright notice | Yes (deferred) |
| Beszel | MIT | Yes (free) | Keep copyright notice | Yes |
| Bree | MIT | Yes (free) | Keep copyright notice | Yes |
| Pidgey | (check) | — | Verify before use | Verify before use |

### Notes
- AGPL-3.0 tools (Vigilant Vole, listmonk) have a network-use copyleft clause. If we modify and host them, we must make source available. For unmodified use as a separate service (Docker), the app itself is not affected, but legal review is advised before integrating.
- MIT/BSD/Apache tools are safe for commercial use with notice retention.
- No GPL-licensed tools are being integrated.
- The app repo (Cyberdad247/one-vizion-records) has NO LICENSE file. Default copyright applies (all rights reserved). Commercial distribution requires clarification with the repo owner before proceeding. This is a blocker for G13 (production deployment) until resolved.
