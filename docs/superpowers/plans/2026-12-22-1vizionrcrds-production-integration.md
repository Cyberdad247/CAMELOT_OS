# Production Integration Plan: 1VIZIONRCRDS (one-vizion-records)

**Target Environment:** Camelot-OS VPS hub (162.35.107.134) + local dev
**App:** `apps/one-vizion-records` (cloned from Cyberdad247/one-vizion-records)
**Control Plane:** Camelot-OS
**Sovereign Apex:** Merlin Ω / Anya Ω
**Date:** 2026-12-22

---

## Executive Summary

The app is a Next.js 16 record-label platform. It depends on VPS services: Open Notebook (data), Bifrost (Studio song gen), Hermes (concierge chat), and a members-media folder. Local state: cloned, installed (423 pkgs), typecheck and lint pass. Production build fails locally due to a Turbopack/native crash on Node 24 (target is Node 20).

## Global Constraints

1. Preserve all existing functionality, branding, creative assets, safety features and user progress.
2. Node 20 for builds (app targets `@types/node: ^20`).
3. No secrets in source control; use `.env.local` / VPS env files.
4. Memory bound: Node working set <= 4 GB.
5. Typecheck parity: `npm --prefix apps/one-vizion-records run typecheck` must pass (0 errors) before any deploy.
6. $0 additional infrastructure budget: use existing VPS services (Open Notebook, Bifrost, Hermes) and existing tooling only. No new paid services, domains, or hosts.

## Tasks

### Task 1: Fix build environment and verify production build
- Install Node 20 on the dev host (nvm-windows or installer) OR run build on VPS/Linux.
- Run `npm run build` in `apps/one-vizion-records`.
- Done when build succeeds with 0 errors.

### Task 2: Add env template and local run verification
- Confirm `.env.example` covers all required vars (Open Notebook, Bifrost, Hermes, members media, admin).
- Create `.env.local` with placeholder values (no secrets).
- Start dev server (`npm run dev`), load home page, confirm no runtime errors.
- Done when home page loads without console errors.

### Task 3: Wire app into monorepo (optional)
- Add `one-vizion-records` to root `package.json` workspaces (if desired).
- Ensure `npm run typecheck` works from root via `npm --prefix`.
- Done when root typecheck includes the app.

### Task 4: VPS deploy prep
- Check VPS Node version (`node --version`).
- Create a systemd unit or PM2 config for the app on port 3002.
- Add nginx route (e.g. `/vizion/` or subdomain) proxying to the app.
- Done when unit file is written and `nginx -t` passes.

### Task 5: Smoke test on VPS
- Deploy built app to VPS, start service, verify home page and `/api/health` (if present).
- Done when public URL returns 200.

## Verification Gates

1. Typecheck: 0 errors.
2. Lint: 0 errors.
3. Build: succeeds.
4. No secrets in source control (run `squires.colony ghost apps/one-vizion-records`).
5. Memory bound: build process <= 4 GB RAM.
