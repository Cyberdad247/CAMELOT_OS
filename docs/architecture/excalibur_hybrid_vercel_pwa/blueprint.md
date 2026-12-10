# Blueprint: Excalibur vMAX Hybrid PWA (Vercel HTMX + WebGPU + WebMCP + WebLLM)

> **Cartridge:** `Hive IDE v6.0 Sovereign Engineering Cartridge` · `vercel-cli` · `camelot-os`
> **Council:** `ANYA_Ω` (Entropy Gate) · `SIR_HELIOS` (Spire Sentinel) · `MERLIN_Ω` (Oracle Architect) · `SIR_HEIMDALL` (Mobile Kinetic Bridge)
> **Symbolect:** `|🧠⊗(⚡📱)⟩ 🧲[VERCEL_HTMX] ⇢ 🎨[WEBGPU_WGSL] ⇢ 🛠️[WEBMCP] ⇢ 🧠[WEBLLM_ISLAND] ⇢ 🔄[S26_TERMUX_MESH] ⟨Omega:ExcaliburOrb|Cybertronia_3010|KVM563_Hub|4GB_Node_Cap⟩`

---

## 1. Unified Architecture Thesis

Merge the existing Vercel-hosted **Excalibur S26 Orb** (`https://excalibur-s26-orb.vercel.app/`, `apps/excalibur-s26-orb`) with the **Cybertronia Living Node** (`https://cybertronia.tailcd0c29.ts.net:3010`, `apps/excalibur-cmd-1`), the **Main Source VPS Hub** (`KVM563`, `100.110.180.18:3001/:8095`), and the **Samsung Galaxy S26 Ultra** (`SM-S948U`, `100.106.246.126`) into a single **Hybrid PWA + Native Termux Mesh**.

```mermaid
flowchart TB
    subgraph S26["Samsung Galaxy S26 Ultra (SM-S948U · Android 17 · 100.106.246.126)"]
        PWA["Standalone PWA (Chrome / TWA)\nHTMX 2.0 + WebGPU WGSL + W3C WebMCP + WebLLM"]
        IDB["Service Worker + Offline Outbox\n(Zero-Network Island Mode)"]
        TERMUX["Termux Native Spine\nsshd :8022 · Local Sidecar 127.0.0.1:8765 · termux-wake-lock"]
        ADB["Wireless ADB + QtScrcpy\n192.168.88.7:40689 · tcp:27183"]
    end

    subgraph VERCEL["Tier 2A · Vercel Global Edge (excalibur-s26-orb.vercel.app)"]
        V_STATIC["/ (CMD) · /orb (S26 Orb) · /hybrid (HTMX/WebGPU/WebMCP/WebLLM)"]
        V_API["Serverless HTMX Fragments\n/api/htmx/hud · /api/htmx/rune · /api/htmx/topology"]
    end

    subgraph CYB["Tier 1 · Cybertronia Living Node (100.118.224.52 · 4GB Cap)"]
        CMD["Excalibur CMD :3010 (Tailscale HTTPS)"]
        QTB["QtScrcpy Kinetic Bridge + s26_ssh_bridge.py"]
        BOOT["Offline Bootstrap gen-N (7.19s Cold Boot)"]
    end

    subgraph HUB["Tier 2B · Main Source VPS Hub (KVM563 · 100.110.180.18 · 8GB Cap)"]
        BIF["Bifrost Gateway :3001"]
        MESH["Hermes Mesh Bridge :8095\n/api/v1/bootstrap/* · /api/v1/outbox/ingest"]
    end

    PWA <-->|"Tier 1: Tailscale HTTPS"| CMD
    PWA <-->|"Tier 2: Global Edge HTMX"| V_API
    PWA <-->|"Tier 3: Localhost CORS"| TERMUX
    PWA <-->|"Tier 4: Offline Cache & Queue"| IDB
    TERMUX <-->|"Direct SSH (s26-termux :8022)"| QTB
    ADB <-->|"Home Wi-Fi Screen/Input"| QTB
    BOOT <-->|"Delta Reforge & Outbox Drain"| MESH
    V_API -.->|"Failover Reference"| BIF
```

---

## 2. Core Subsystems & Contracts

### 2.1 Vercel Hosting & HTMX Fragment Layer (`apps/excalibur-s26-orb/`)
- **Zero-Regression Route Preservation:**
  - `/` → Existing Excalibur Command Center (`dist/index.html`)
  - `/orb` → Existing S26 Sentinel Orb (`dist/orb/index.html`)
  - `/hybrid` and `/htmx` → New Hybrid Ascension Console (`dist/hybrid/index.html`)
  - `/api/htmx/*` → Vercel ESM Serverless Functions (`package.json` `"type": "module"`):
    - `GET /api/htmx/hud` — Live Sovereign HUD grid fragment (`< 1 KB` HTML)
    - `POST /api/htmx/rune` — Runic Symbolect dispatcher (`//BOOT`, `//STATUS`, `//REFORGE`, `//QTSCRCPY`, `//PLAN`, `//HELIOS`)
    - `GET /api/htmx/topology` — 4-Tier Hybrid Transport Matrix fragment
- **Security & WebGPU Headers (`vercel.json`):**
  - `Permissions-Policy: microphone=(self), camera=(self)`
  - `X-Content-Type-Options: nosniff`
  - `/hybrid/*`: `Cross-Origin-Opener-Policy: same-origin` + `Cross-Origin-Embedder-Policy: credentialless` (enables WebGPU/SharedArrayBuffer while permitting ESM CDN imports).

### 2.2 Browser Compute Layer (`dist/hybrid/hybrid-engine.js`)
1. **WebGPU WGSL Sovereign Orb (`navigator.gpu`):** Hardware-accelerated Luxora Gold (`#D4AF37`) WGSL shader displaying live GPU adapter vendor/architecture and FPS, with automatic Canvas2D fallback.
2. **W3C WebMCP (`navigator.modelContext`):** Registers structured agent tools (`camelot_transport_probe`, `camelot_dispatch_rune`, `camelot_flush_outbox`, `camelot_gpu_telemetry`) into `navigator.modelContext.registerTool()` with an interactive in-page shim fallback.
3. **Browser-Local WebLLM (`@mlc-ai/web-llm`):** On-demand WebGPU inference (`SmolLM2-360M-Instruct-q4f16_1-MLC` or `Qwen2.5-0.5B-Instruct-q4f16_1-MLC`) that consumes zero VRAM until explicitly loaded, enabling true airplane-mode Island Mode AI.
4. **4-Tier `TransportResolver` + Mobile Reconnect:**
   - Probes Tier 1 (`Cybertronia :3010`) → Tier 2 (`Vercel Edge / KVM563`) → Tier 3 (`Termux 127.0.0.1:8765`) → Tier 4 (`Offline Outbox + WebLLM`).
   - Hooks `visibilitychange` and `online` events for `<150ms` instant reconnect when unlocking the S26 Ultra.

### 2.3 Hybrid Native Phone Spine (S26 Ultra `SM-S948U`)
- **Direct Termux SSH:** `~/.ssh/config` alias `s26-termux` → `100.106.246.126:8022` (`id_ed25519`), managed by `scripts/s26_ssh_bridge.py` and bootstrapped via `scripts/s26_termux_bootstrap.sh` (already pushed to `/sdcard/Download/s26_termux_bootstrap.sh`).
- **Termux Local Sidecar (`127.0.0.1:8765`, Planned Enhancement):** Lightweight Python/Node HTTP bridge exposing `termux-battery-status`, notifications, and wake-lock state strictly to `https://excalibur-s26-orb.vercel.app` and `https://cybertronia.tailcd0c29.ts.net:3010` via explicit CORS allowlist + shared lease header.
- **QtScrcpy Wireless ADB (`192.168.88.7:40689`):** Home Wi-Fi screen mirroring & input automation over `localabstract:scrcpy tcp:27183`, using system `adb` (`CamelotTools\platform-tools\adb.exe`).

---

## 3. Hard Constraints & Governance (Anya First / Last)
- **RAM Ceilings:** Cybertronia node `≤ 4 GB`; KVM563 VPS Hub `≤ 8 GB`; S26 WebLLM stays lazy-loaded (0 VRAM idle).
- **Zero Secrets Serialized:** No tokens, API keys, or private SSH keys in `vercel.json`, `dist/`, manifests, or client bundles.
- **Immutable Governance Docs:** Root `docs/blueprint.md`, `docs/task.md`, and `PROVENANCE_LEDGER.md` remain untouched.
