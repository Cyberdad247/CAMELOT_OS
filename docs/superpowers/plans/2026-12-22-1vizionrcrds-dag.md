# 1VIZIONRCRDS Executable DAG (G0-G14)

**Plan:** 2026-12-22-1vizionrcrds-production-integration
**Baseline HEAD:** 67966e9e29c52a8ff857ad004c207d4fa78a3aa3 (master)
**Merge target:** origin/review/vizionville-release-checks (9ac59a2909f3783d4e03538db7fc8ca2dbebe961)
**Budget:** $0 (existing VPS + existing services only)
**State file:** apps/one-vizion-records/.dag-state.json
**Rollback tag:** vizionrcrds-baseline-2026-12-22
**Runner:** `python apps/one-vizion-records/scripts/dag_runner.py` (stdlib, uses git/ssh/rsync/npm/pm2/nginx)

---

## Persistent Execution State

`apps/one-vizion-records/.dag-state.json`
```json
{
  "plan": "2026-12-22-1vizionrcrds-production-integration",
  "baseline_head": "67966e9e29c52a8ff857ad004c207d4fa78a3aa3",
  "fingerprint": "<sha256>",
  "tasks": {
    "T0": {"status":"pending|running|done|failed","attempts":0,"started":null,"finished":null,"commit":null,"error":null}
  }
}
```
Update after every task transition. On resume: skip "done"; retry "failed" if attempts < 3; re-run "running"; halt on 3 failures.

## Source Fingerprinting

SHA256 of: `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.*`, `src/` file list+sizes, VPS `node --version`. If fingerprint changes mid-run, halt and re-plan.

## Failure Isolation

- One task = one boundary. Failed task stops DAG; no auto-rollback.
- Retry: 3 attempts per task, backoff 0s/10s/30s.
- Rollback is manual per task (commands below).
- VPS build in `/tmp/ovr-build` does not touch running services.

## Human Approval Gates (HITL)

| Gate | Before | Approval needed |
|---|---|---|
| G0 | T0 | Env discovery + backup checkpoint |
| G1 | T1 | Repo reconcile + security updates (merge + audit) |
| G2 | T2 | Dependency install + compatibility |
| G3 | T4 | Automated testing + regression validation |
| G4 | T5 | VPS infrastructure + staging |
| G5 | T6 | Authentication + data architecture |
| G6 | T7 | PWA and gameplay enhancement |
| G7 | T8 | Creator Studio and AI integration |
| G8 | T9 | Education and community |
| G9 | T10 | Commerce and monetization |
| G10 | T11 | Marketing automation |
| G11 | T12 | Performance and scalability |
| G12 | T13 | Production readiness |
| G13 | T14 | Human-approved production deployment |
| G14 | T15 | Continuous monitoring and optimization |

Each gate pauses. Resume only after explicit "approve".

---

## Tasks

### T0 — Environment discovery and backups (G0)
- Depends: none. Resources: local git, VPS SSH.
- Accept: baseline exists, rollback tag created, VPS services verified.
- Cmd: `git tag -f vizionrcrds-baseline-2026-12-22 67966e9`; verify VPS node/pm2/services.
- Test: `git tag -l vizionrcrds-baseline-2026-12-22`; VPS health checks.
- Rollback: delete tag.
- Status: baseline done; tag pending approval.

### T1 — Repository reconciliation and security updates (G1)
- Depends: T0. Resources: local git.
- Accept: clean merge of `origin/review/vizionville-release-checks`; no secrets in diff; `npm audit` reviewed.
- Cmd: `git merge --no-ff origin/review/vizionville-release-checks`; run `squires.colony ghost apps/one-vizion-records` (if available) or `git diff --name-only` secret scan.
- Test: `git status --porcelain` empty; typecheck/lint on merged code.
- Rollback: `git reset --hard 67966e9e29c52a8ff857ad004c207d4fa78a3aa3`.

### T2 — Dependency installation and compatibility (G2)
- Depends: T1. Resources: VPS Node 22, npm.
- Accept: `npm ci` succeeds; typecheck 0; lint 0.
- Cmd: rsync to `/tmp/ovr-build`; `npm ci --no-audit --no-fund`; `npm run typecheck`; `npm run lint`.
- Test: exit codes 0.
- Rollback: `rm -rf /tmp/ovr-build`.

### T3 — VPS build
- Depends: T2. Resources: VPS Node 22, 1-2 GB RAM.
- Accept: `npm run build` exits 0; `.next/` exists.
- Cmd: `cd /tmp/ovr-build && npm run build`.
- Test: `test -d /tmp/ovr-build/.next`.
- Rollback: rm `/tmp/ovr-build`.

### T4 — Automated testing and regression validation (G3)
- Depends: T3. Resources: VPS Node 22.
- Accept: offline tests pass; browser tests pass where supported; no regression in core routes.
- Cmd: `node tests/offline.test.mjs`; run Playwright if browsers available on VPS.
- Test: test exit codes 0.
- Rollback: no prod impact.

### T5 — VPS infrastructure and staging (G4)
- Depends: T4. Resources: VPS pm2, port 3002, /srv.
- Accept: app runs on `127.0.0.1:3002`, pm2 managed, responds 200.
- Cmd: rsync to `/srv/camelot/one-vizion-records`; create `.env` (server-side); pm2 start ecosystem.config.js.
- Test: `curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:3002/` = 200.
- Rollback: `pm2 delete one-vizion-records && rm -rf /srv/camelot/one-vizion-records`.

### T6 — Authentication and data architecture (G5)
- Depends: T5. Resources: Open Notebook, Bifrost, Hermes, members media.
- Accept: admin login works; member access works; Open Notebook reads work; Bifrost/Hermes calls use server-side secrets only.
- Cmd: verify env wiring; probe API routes; confirm no secrets in client bundle.
- Test: `/api/tracks` 200; admin/session endpoints behave as designed; `grep -R` for secrets in `.next/static` returns none.
- Rollback: revert env/config.

### T7 — PWA and gameplay enhancement (G6)
- Depends: T6. Resources: app code, browser test.
- Accept: PWA install flow works; service worker registers; Vizionville/booth loads; no seizure-safety regressions; user progress preserved.
- Cmd: audit manifest/sw/icons/routes; fix only verified issues; keep existing assets.
- Test: Lighthouse PWA checks (if available) or manual install + offline shell test.
- Rollback: git revert task commits.

### T8 — Creator Studio and AI integration (G7)
- Depends: T7. Resources: Bifrost, Hermes.
- Accept: Studio page loads; song gen calls Bifrost with server-side key; concierge calls Hermes with server-side key; errors handled.
- Cmd: verify `/api/studio/*` and `/api/concierge/*`; confirm no client-side secrets.
- Test: API route smoke tests with valid env.
- Rollback: revert task commits.

### T9 — Education and community (G8)
- Depends: T8. Resources: app code.
- Accept: Creator Club/lessons/study circle pages load; no broken links; content renders.
- Cmd: route audit + fix broken imports/links.
- Test: curl 200 for each route.
- Rollback: revert task commits.

### T10 — Commerce and monetization (G9)
- Depends: T9. Resources: existing app features only ($0).
- Accept: merch/artist pages render; no broken checkout links; no new paid infra added.
- Cmd: audit merch routes and external links; keep existing behavior.
- Test: route 200 checks.
- Rollback: revert task commits.

### T11 — Marketing automation (G10)
- Depends: T10. Resources: existing Hermes/Bifrost/Open Notebook only ($0).
- Accept: existing share/concierge flows work; no new paid services.
- Cmd: verify share links, sitemap/robots, metadata.
- Test: curl/check metadata.
- Rollback: revert task commits.

### T12 — Performance and scalability (G11)
- Depends: T11. Resources: VPS.
- Accept: build passes; key pages respond < 2s on VPS local; no memory leak in pm2 (max 512M restart).
- Cmd: review bundle, images, caching headers; keep Node/pm2 limits.
- Test: curl timing, pm2 monit snapshot.
- Rollback: revert config/code.

### T13 — Production readiness (G12)
- Depends: T12. Resources: all.
- Accept: checklist complete (secrets server-side, backups, rollback, health checks, logs).
- Cmd: produce readiness checklist with evidence.
- Test: all prior task tests green.
- Rollback: do not deploy.

### T14 — Human-approved production deployment (G13)
- Depends: T13. Resources: VPS nginx.
- Accept: public URL serves app; TLS valid (existing cert); rollback ready.
- Cmd: enable nginx route, reload, smoke test.
- Test: public curl 200.
- Rollback: remove nginx conf + pm2 delete.

### T15 — Continuous monitoring and optimization (G14)
- Depends: T14. Resources: pm2, existing logs.
- Accept: pm2 logs visible; restart policy set; simple health check command documented.
- Cmd: `pm2 save`; document `pm2 logs/status/monit` and curl health checks.
- Test: pm2 status shows online.
- Rollback: n/a.

---

## Summary

| ID | Gate | Depends | Parallel | Status |
|---|---|---|---|---|
| T0 | G0 | - | - | pending |
| T1 | G1 | T0 | - | pending |
| T2 | G2 | T1 | - | pending |
| T3 | - | T2 | - | pending |
| T4 | G3 | T3 | - | pending |
| T5 | G4 | T4 | - | pending |
| T6 | G5 | T5 | - | pending |
| T7 | G6 | T6 | - | pending |
| T8 | G7 | T7 | - | pending |
| T9 | G8 | T8 | - | pending |
| T10 | G9 | T9 | - | pending |
| T11 | G10 | T10 | - | pending |
| T12 | G11 | T11 | - | pending |
| T13 | G12 | T12 | - | pending |
| T14 | G13 | T13 | - | pending |
| T15 | G14 | T14 | - | pending |

Execute in dependency order. Update `.dag-state.json` after each transition. Respect HITL gates. No auto-rollback. $0 budget. Preserve all existing functionality, branding, creative assets, safety features and user progress.
