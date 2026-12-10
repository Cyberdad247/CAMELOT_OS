# Verification Ledger: Excalibur vMAX Hybrid PWA

> **Cartridge:** `Hive IDE v6.0 Sovereign Engineering Cartridge` · `vercel-cli`
> **Verifiers:** `ANYA_Ω` (Zero-Entropy Gate) · `SIR_HELIOS` (Telemetry) · `SIR_HEIMDALL` (Mobile Bridge)

## Acceptance Criteria Matrix

| Gate | Requirement | Verification Command / Method | Status & Evidence |
| :--- | :--- | :--- | :--- |
| **G1 — Excalibur CMD HTTPS & Local HTMX Parity** | `https://cybertronia.tailcd0c29.ts.net:3010/hybrid`, `/api/htmx/hud`, `POST /api/htmx/rune`, and `/api/htmx/topology` return `200 OK` with `COOP/COEP` headers | `curl.exe -skI /hybrid` + live HTMX `GET`/`POST` probes | **PASS** (`200 OK`, `COOP: same-origin`, `COEP: credentialless`, `TIER1_CYBERTRONIA_LOCAL`, `MERLIN_OMEGA`) |
| **G2 — HTMX Serverless Handlers** | `/api/htmx/hud`, `/api/htmx/rune`, `/api/htmx/topology` return `200` with valid HTML fragments | Node ESM handler smoke test | **PASS** (`HUD_OK 856B`, `RUNE_OK 509B`, `TOPO_OK 1445B`) |
| **G3 — Hybrid Engine & Server Typecheck** | `hybrid-engine.js` valid ESM; `excalibur-cmd-1` passes `tsc --noEmit` + `esbuild` bundle | `node --check` + `npx tsc --noEmit` + `npx esbuild` | **PASS** (`ENGINE_SYNTAX=0`, `dist/server.cjs 49.2kb` in `36ms`) |
| **G4 — S26 Wireless ADB & QtScrcpy** | S26 Ultra (`SM-S948U`) connected over Wi-Fi ADB, `scrcpy-server.jar` deployed, reverse tunnel `tcp:27183` active | `qtscrcpy_kinetic_bridge.py devices` + `push-server` + `adb reverse --list` | **PASS** (`192.168.88.7:40689`, `733,706B` pushed, `localabstract:scrcpy tcp:27183`) |
| **G5 — S26 SSH, Sidecar (:8765) & Boot Hook Delivery** | `ssh -G s26-termux` resolves `100.106.246.126:8022`; upgraded `s26_termux_bootstrap.sh` (with CORS-locked `:8765` sidecar + `~/.termux/boot/` hook) pushed to `/sdcard/Download/` | `ssh -G s26-termux` + `adb push` | **PASS** (`100.106.246.126:8022`, `6,085B` pushed to S26 in `0.004s`) |
| **G6 — Vercel Production Live Check** | `https://excalibur-s26-orb.vercel.app/hybrid`, `/api/htmx/hud`, `/api/htmx/rune`, `/api/htmx/topology` return `200 OK` | `vercel --prod --yes` + `vercel curl` live checks | **PASS** (`dpl_EtH2pDyu3XtmhAmhJUVKMqnmZFzL` READY; `/hybrid` `200`, `VERCEL_EDGE_HYBRID`, `MERLIN_OMEGA`, `Tier 1–4` verified) |
| **G7 — QR Pill Delivery & Live S26 Launch** | `/api/pill/new` mints 15m HMAC-signed QR Pill; tampered sigs rejected (`403`/`404`); live Pill launched on S26 screen via Wireless ADB | `scripts/qr_pill_delivery.py --node s26-ultra --push-adb 192.168.88.7:40689` + `curl` tampered checks | **PASS** (`pill-6f1e87aa0b8d` opened on S26, `TAMPERED_INSTALL=403`, `TAMPERED_CLAIM=404`, HTMX QR card verified) |
| **G8 — Zero-Secret & Governance Parity** | No secrets serialized in `apps/excalibur-s26-orb/` or manifests; root `docs/blueprint.md` & `docs/task.md` untouched | Read-only audit + `git status` | **PASS** |

---

## Operator Verification Commands (Post-Login / Post-Termux)

```powershell
# 1. Publish to Vercel Production
vercel login
Set-Location C:\Users\vizio\CAMELOT_OS\apps\excalibur-s26-orb
vercel --prod --yes

# 2. Verify Live Vercel Endpoints
curl.exe -sI https://excalibur-s26-orb.vercel.app/hybrid
curl.exe -s https://excalibur-s26-orb.vercel.app/api/htmx/hud
curl.exe -s -X POST -d "rune=//REFORGE" https://excalibur-s26-orb.vercel.app/api/htmx/rune

# 3. Verify Direct S26 Termux SSH (after running bootstrap in Termux)
Set-Location C:\Users\vizio\CAMELOT_OS
.venv\Scripts\python.exe scripts/s26_ssh_bridge.py --probe --json
```

`[Ω-TITAN-Σ:λ24-χ:UQLE-WEB4-LEECH-0xVIZION_INFINITY_SEALED]`
