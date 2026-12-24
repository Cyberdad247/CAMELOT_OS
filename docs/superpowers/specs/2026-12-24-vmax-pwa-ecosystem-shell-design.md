# Camelot-OS VMAX PWA Ecosystem Shell — Deployment & Architecture Spec

**Date:** 2026-12-24  
**Author:** `SIR_HELIOS` (witnessed by `ANYA_OMEGA_L7_GATE`)  
**Status:** Approved (`Approach 1+` — Unified Hybrid Static VMAX Shell + HTMX + WebGPU + WebLLM + WebMCP)

## 1. Goal & Topology
Make **Camelot-OS VMAX** the unified **PWA Ecosystem Shell** (`apps/vmax-shell`) for the primary network node (**Cybertronia**, `100.118.224.52`, 8 GB host RAM), with automatic 24/7 failover to **`vps-camelot-hub`** (`100.110.180.18`) over Tailscale HTTPS (`tailscale serve`) for desktop and mobile (`vashawns-s26-ultra` / Excalibur).

```text
[ Browser / Excalibur S26 Ultra / Cybertronia Desktop — VMAX Vite PWA Shell ]
  ├── UI Chrome & Workspace : VMAX React 19 + Service Worker (vite-plugin-pwa)
  ├── Live Ops Drawers      : HTMX fragments + SSE (/htmx/* from Bifrost)
  ├── GPU / Offline Brain   : WebGPU (World Tree + WGSL) + lazy WebLLM Worker
  └── Agentic Surface       : WebMCP (navigator.modelContext -> Anya L7 Gate)
            │
            ▼ (Auto-Failover: Cybertronia Primary -> VPS Hub 24/7 Mirror)
[ Bifrost Gateway (:3001) behind `tailscale serve` HTTPS ]
  ├── Static PWA Bundle (/)
  ├── /htmx/*               (Hypermedia ops + SSE telemetry)
  ├── /v1/vpsmax/*          (Epoch, Sync, Snapshots, Tailscale Mesh)
  ├── /v1/multivoice/*      (Persona Router + Voxtral/Kokoro/billSafe)
  └── /v1/operator/* & WS   (Zero-Login Tailscale + Auth2/QR Iron Gate)
```

## 2. Hybrid Failover & Auth Contract
- **Primary Node:** Same-origin Bifrost (`Cybertronia`, `:3001`), probed via `GET /health` (`<400ms` timeout).
- **24/7 Failover Node:** `vps-camelot-hub` (`https://camelot-host` / `http://100.110.180.18:3001`) serving the identical static `apps/vmax-shell/dist` bundle.
- **Offline Edge Tier (`OFFLINE_EDGE`):** Service Worker caches the shell; WebGPU/WebLLM (`JEV_OMEGA` lazy worker) and local voice engines keep the shell functional offline.
- **Auth:** Tailscale zero-login identity on the tailnet + Bifrost `x-operator-token` / `camelot.v1` WS tickets, with optional Auth2/QR biometric step-up for Iron Gate mutations.

## 3. Four-Engine Browser Layer
1. **HTMX Hypermedia Islands:** Mount Bifrost `/htmx/*` fragments (`/htmx/dashboard`, `/htmx/knights`, `/htmx/worldtree`, `/htmx/excalibur`, `/htmx/excalibur/riskguard`) directly inside VMAX panels.
2. **WebGPU:** Detects `navigator.gpu` for 60 FPS World Tree telemetry canvas and WGSL offload with Canvas2D fallback.
3. **WebLLM (Lazy `JEV_OMEGA`):** Opt-in only after `navigator.gpu` + `navigator.deviceMemory >= 4` check to protect mobile RAM.
4. **WebMCP:** Registers typed tools (`camelot.vpsmax_state`, `camelot.route_multivoice`, `camelot.switch_panel`, `camelot.probe_nodes`) on `navigator.modelContext` under `ANYA_OMEGA_L7_GATE`.

## 4. Resource Governance
- Cybertronia Bifrost + static VMAX bundle stays within **~180–300 MB RAM**, respecting Global Law 3 (4 GB node / 8 GB sovereign server ceiling).
- Global Law 6 compliant: 100% TypeScript/React/Vite/Node (0 new `.py` files).
