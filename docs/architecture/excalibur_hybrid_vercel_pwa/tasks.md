# Tasks: Excalibur vMAX Hybrid PWA (Vercel HTMX + WebGPU + WebMCP + WebLLM)

> **Cartridge:** `Hive IDE v6.0 Sovereign Engineering Cartridge` · `vercel-cli`
> **Owners:** `ANYA_Ω` (Gate) · `SIR_HELIOS` (Telemetry) · `MERLIN_Ω` (Architecture) · `SIR_FORGE` (Build) · `SIR_HEIMDALL` (Mobile)

| ID | Phase | Task | Owner | Target Files | Status |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **T1** | Phase 1 — Excalibur CMD | Restore `apps/excalibur-cmd-1/dist/server.cjs` daemon behind Tailscale HTTPS `:3010` and verify `200 OK` | `SIR_HELIOS` | `apps/excalibur-cmd-1/dist/server.cjs` | **DONE** |
| **T2** | Phase 2 — S26 Direct SSH | Wire `s26-termux` (`100.106.246.126:8022`) in `~/.ssh/config`, upgrade `s26_termux_bootstrap.sh`, and build `s26_ssh_bridge.py` | `SIR_HEIMDALL` | `~/.ssh/config`, `scripts/s26_termux_bootstrap.sh`, `scripts/s26_ssh_bridge.py` | **DONE** |
| **T3** | Phase 2 — QtScrcpy Wi-Fi | Fix `get_adb_path()` in `qtscrcpy_kinetic_bridge.py` to prefer system `adb`, connect S26 Wireless ADB (`192.168.88.7:40689`), push `scrcpy-server.jar` + `s26_termux_bootstrap.sh`, open `tcp:27183` reverse tunnel | `SIR_HEIMDALL` | `04_KINETIC/qtscrcpy/qtscrcpy_kinetic_bridge.py` | **DONE** |
| **T4** | Phase 3 — Vercel HTMX API | Implement ESM Vercel Serverless HTMX fragment endpoints (`/api/htmx/hud`, `/api/htmx/rune`, `/api/htmx/topology`) and `package.json` (`"type": "module"`) | `SIR_FORGE` | `apps/excalibur-s26-orb/api/htmx/*.js`, `apps/excalibur-s26-orb/package.json` | **DONE** |
| **T5** | Phase 3 — Hybrid Shell | Build `/hybrid` UI (`HTMX 2.0`, WebGPU WGSL Sovereign Orb, W3C WebMCP `navigator.modelContext`, WebLLM Island Mode AI, 4-tier `TransportResolver`, offline outbox, `visibilitychange` reconnect) | `MERLIN_Ω` | `apps/excalibur-s26-orb/dist/hybrid/index.html`, `hybrid-engine.js`, `vercel.json` | **DONE** |
| **T6** | Phase 3 — Local Mirror | Mirror `/hybrid` shell onto live Cybertronia `:3010` (`https://cybertronia.tailcd0c29.ts.net:3010/hybrid/index.html`) | `SIR_FORGE` | `apps/excalibur-cmd-1/dist/hybrid/*` | **DONE** |
| **T7** | Phase 4 — Local HTMX Parity | Mount `/api/htmx/hud`, `/api/htmx/rune`, and `/api/htmx/topology` inside `apps/excalibur-cmd-1/src/server/apiApp.ts` so Cybertronia `:3010/hybrid` serves HTMX fragments even without Vercel internet access | `SIR_FORGE` | `apps/excalibur-cmd-1/src/server/htmxHybrid.ts`, `apiApp.ts`, `server.ts` | **DONE** |
| **T8** | Phase 4 — Termux Local Sidecar | Add optional localhost sidecar (`127.0.0.1:8765`, CORS-locked) + `~/.termux/boot/` auto-start to `s26_termux_bootstrap.sh` and push to S26 | `SIR_HEIMDALL` | `scripts/s26_termux_bootstrap.sh` | **DONE** |
| **T9** | Phase 5 — QR Pill & Vercel Prod | Deployed `excalibur-s26-orb` (`dpl_EtH2pDyu3XtmhAmhJUVKMqnmZFzL`) to `https://excalibur-s26-orb.vercel.app/hybrid` + live-verified `/api/htmx/hud`, `/api/htmx/rune`, `/api/htmx/topology`, and `/orb` | `SIR_FORGE + SIR_HELIOS` | `apps/excalibur-s26-orb` | **DONE** |
| **T10** | Phase 5 — S26 Live Pill Launch | Minted live `pill-6f1e87aa0b8d` and launched Claim Page directly on S26 Ultra screen via Wireless ADB `VIEW` intent (`192.168.88.7:40689`); tap Copy & paste in Termux to complete `:8022`/`:8765` | `SIR_HEIMDALL + OPERATOR` | S26 Ultra (`SM-S948U`) | **LAUNCHED ON S26** |
