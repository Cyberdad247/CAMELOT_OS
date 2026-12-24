# vMAX 3.1 Parallel Development Blueprint: YouTube Christmas Concert Special Mass Guerrilla Blast

**Blueprint ID:** `XMAS26-VMAX-3.1-BLAST`  
**Orchestrator:** Camelot-OS Sovereign Control Plane (`cybertronia` / `hermesagent`)  
**Target Output:** Multi-platform YouTube Christmas 26 Concert Special Mass Guerrilla Blast (Long-Form Premiere + 9:16 Shorts Swarm + UTM Attribution Mesh)

---

## 1. Constitutional Compliance & Resource Governance

### Global Law 3 — Memory & Compute Ceilings
- **Distributed Node Ceiling (4 GB RAM / 4096 MB Max):** All local FFmpeg batch workers, squire scanners, canvas/HUD renderers, and CLIProxyAPI/FreeLLMAPI worker processes on `cybertronia` or edge nodes must enforce working-set trimming and stay strictly under `4096 MB` RSS (serializing or bounding concurrent 720p/1080p FFmpeg transcodes so RAM never spikes past 4 GB).
- **Sovereign Server Allowance (8 GB RAM / 8192 MB Max):** Only the central Bifrost Gateway (`:3001`), OmniRoute (`:20128`), and primary database/vector store hub may scale up to `8192 MB` RAM for aggregated routing, shortlink resolution, and state reconciliation.

### Global Law 6 — Native Pentad + Vulkan 1.4 & Zero-Python Mandate
- **Strict 0 New `.py` Files:** Zero new Python files may be created anywhere in this pipeline.
- **Approved Execution Substrates:** Core runtime/tooling uses **Native Pentad** (**C++20, Rust, Zig, Go, Mojo**) + **Vulkan 1.4** (`WGSL`/`GLSL`/`SPIR-V`) where GPU offload applies, and non-Python glue (**PowerShell**, **POSIX `sh`**, **TypeScript/Node/Bun**, or **WASM**) for FFmpeg batch pipelines, UTM/shortlink registration, and orchestration.
- **Enforcement:** Verified against `crates/camelot-lang-gate` before finalization.

---

## 2. Verified Local Assets (`C:\Users\vizio\Downloads\`)

All source media assets are verified locally in `C:\Users\vizio\Downloads\`:

| Asset ID | Filename | Role in Guerrilla Blast | Notes |
| :--- | :--- | :--- | :--- |
| `FULL-HALFWAY` | `Christmas 26 Concert Cartoon Film - Full Show with Skits and Halfway Show 720p.mp4` | Primary Master / Full Broadcast Cut A | 720p full cut including skits and halfway show |
| `FULL-NEWSKITS` | `Christmas 26 Concert Cartoon Film - Full Show with the New Skits 720p.mp4` | Alternate Master / Full Broadcast Cut B | 720p full cut with updated skits |
| `ACT-1` | `Christmas 26 Concert Cartoon Film - Part 1 Act I.mp4` | Episodic Drop / Act I Premiere & Clip Pool | Part 1 of 4-Act breakdown |
| `ACT-2` | `Christmas 26 Concert Cartoon Film - Part 2 Act II.mp4` | Episodic Drop / Act II Premiere & Clip Pool | Part 2 of 4-Act breakdown |
| `ACT-3` | `Christmas 26 Concert Cartoon Film - Part 3 Act III.mp4` | Episodic Drop / Act III Premiere & Clip Pool | Part 3 of 4-Act breakdown |
| `ACT-4` | `Christmas 26 Concert Cartoon Film - Part 4 Act IV.mp4` | Episodic Drop / Act IV Finale & Clip Pool | Part 4 of 4-Act breakdown |
| `CLIP-NUTTIN` | `10 Gettin Nuttin For Christmas Remix - Mr. G cartoon.mp4` | High-Energy Viral Single / Shorts Hook | Mr. G cartoon remix spotlight |
| `CLIP-LASTXMAS` | `13 Last Christmas - TRI and Mr. G cartoon.mp4` | Nostalgic Hook / Duet Showcase Short | TRI & Mr. G cartoon spotlight |
| `CLIP-NEON` | `Christmas26-05-Santa-Claus-Neon.mp4` | Visual Thumbnail & Neon Teaser Short | **Deduplication Rule:** Ignore duplicate `Christmas26-05-Santa-Claus-Neon (1).mp4` |

---

## 3. Parallel Engine & Knight Assignment Matrix

| Engine / Endpoint | Knight / Agent | Cartridge / Domain | Deliverables & Acceptance Criteria |
| :--- | :--- | :--- | :--- |
| **Free Claude Code**<br>(`freellmapi-zero-cost` / OmniRoute `:20128`) | **INVISIONED_MARKETING** | Viral Copy & YouTube Growth | Virality hooks (0–3s retention openers), YouTube A/B title matrix, pinned comment funnels, and 48-hour staggered drop copy for Full Show, Acts I–IV, and Singles. |
| **Free Claude Code**<br>(`freellmapi-zero-cost` / OmniRoute `:20128`) | **MERLIN_OMEGA** | System-2 DAG & Pacing | Execution DAG sequencing Full Show vs. Act drops vs. 9:16 Shorts swarm; pacing map, FOK gates, and cross-link callout timing across the 48h blast window. |
| **Free Claude Code**<br>(`freellmapi-zero-cost` / OmniRoute `:20128`) | **SIR_BORIS** | Visual & UI/Overlay Spec | 60FPS Canvas & lower-third/thumbnail visual spec adhering to Luxury Minimalist Brutalism: **Obsidian `#050507`** background, **Luxora Gold `#D4AF37`** highlights, Zero-CLS layout rules. |
| **Free Claude Code**<br>(`freellmapi-zero-cost` / OmniRoute `:20128`) | **SIR_SONUS** | Audio Mastering Spec | Broadcast loudness spec targeting **`-14 LUFS`** integrated (`-1.0 dBTP` true peak), vocal/music balance parity across full shows, acts, and 9:16 shorts. |
| **Codex**<br>(`SIR_CODEX` via CLIProxyAPI `:8080` / OmniRoute `:20128`) | **SIR_CODEX** | `camelot-ffmpeg-forge` Batch Pipeline | Non-Python batch scripts (**PowerShell / POSIX `sh` / Go**) for lossless cut, 9:16 vertical crop (`1080x1920` / `720x1280` scaled), `-14 LUFS` two-pass `loudnorm`, `faststart` H.264/AAC mastering, and 3x2 contact-sheet QA. **0 new `.py` files.** |
| **Codex**<br>(`SIR_CODEX` via CLIProxyAPI `:8080` / OmniRoute `:20128`) | **SIR_LINK** | Bifrost Shortlink & UTM Mesh | Programmatic registration of `:3001/r/xmas26-*` shortlinks and full UTM parameter matrix (`utm_source`, `utm_medium`, `utm_campaign=xmas26_blast`, `utm_content=<asset_id>`) via Go Bifrost / TypeScript client. |
| **Codex**<br>(`SIR_CODEX` via CLIProxyAPI `:8080` / OmniRoute `:20128`) | **SIR_CODEX** | `vpsctl cliproxy compact` | Integrate `vpsctl cliproxy compact` invocation into the orchestration pipeline to keep CLIProxyAPI/OmniRoute context & session footprint compact under 4 GB/8 GB ceilings. |
| **Gatekeepers** | **ANYA_OMEGA** | L7 Entropy Gate | Ingress/egress synthesis, Symbolect compression, and verification of zero ungrounded claims or redundant bloat before release. |
| **Gatekeepers** | **SIR_SENTINEL** & **SIR_GHOST** | Iron Gate & Zero-Leak Check | Pre-flight secret/PII scan (no tokens/keys in scripts, copy, or shortlink payloads; air-gapped handling of credentials) and Iron Gate authorization for multi-file commits. |

---

## 4. Parallel Execution Topology (DAG)

```text
[Stage 0: Gatekeeper Pre-Flight]
  ANYA_OMEGA (Prompt/Spec Gate) + SIR_SENTINEL/SIR_GHOST (Asset & Secret Hygiene)
         │
         ├───────────────────────────────────────────────────────────┐
         ▼                                                           ▼
[Lane A: Free Claude Code @ OmniRoute :20128]               [Lane B: Codex @ CLIProxyAPI :8080 / OmniRoute :20128]
  ├─ MERLIN_OMEGA: 48h Drop DAG & Pacing Matrix               ├─ SIR_CODEX: FFmpeg Forge Scripts (PS1/sh/Go, -14 LUFS, 9:16 crop)
  ├─ INVISIONED_MARKETING: Hooks, A/B Titles, Pinned Copy     ├─ SIR_LINK: :3001/r/xmas26-* Shortlinks + UTM Matrix
  ├─ SIR_BORIS: 60FPS Obsidian #050507 / Gold #D4AF37 Spec    └─ vpsctl cliproxy compact Integration
  └─ SIR_SONUS: -14 LUFS Mastering & Peak Spec                       │
         │                                                           │
         └───────────────────────────┬───────────────────────────────┘
                                     ▼
[Stage 2: Verification & QA Gate]
  ├─ FFmpeg 3x2 Contact Sheet Visual QA + Loudnorm EBU R128 Verification
  ├─ Global Law 3 RSS Check (<4 GB Node / <8 GB Server) & Global Law 6 (0 new .py files)
  └─ ANYA_OMEGA + SIR_SENTINEL/SIR_GHOST Final Release Clearance
```

---

## 5. Verification & Release Checklist

- [ ] Duplicate `Christmas26-05-Santa-Claus-Neon (1).mp4` excluded; all 9 canonical source assets mapped.
- [ ] Zero `.py` files created (`crates/camelot-lang-gate` / git status check).
- [ ] FFmpeg batch scripts run within `< 4096 MB` node RAM ceiling and emit `-14 LUFS` mastered MP4s with `+faststart`.
- [ ] `:3001/r/xmas26-*` shortlinks resolve with valid UTM tags and pass `SIR_GHOST` zero-leak inspection.
- [ ] `vpsctl cliproxy compact` verified in worker execution flow.
- [ ] `ANYA_OMEGA`, `SIR_SENTINEL`, and `SIR_GHOST` sign-off recorded prior to YouTube blast launch.


## Engagement Funnel: Immediate Subscribe Prompt & Comment-to-Link Flow
- **Immediate Subscribe Prompt (`?sub_confirmation=1`)**:
  - All channel-entry links use `https://www.youtube.com/@<CHANNEL_HANDLE>?sub_confirmation=1` to trigger YouTube's native "Confirm channel subscription" dialog immediately on arrival.
  - All `SIR_LINK` (`/r/xmas26-*`) landing cards display an immediate **Like & Subscribe** prompt linking to the Premiere watch URL + `?sub_confirmation=1`.
- **Comment-to-Link Automation (Platform-Compliant Split)**:
  - **YouTube**: YouTube Data API v3 does not expose per-user Like identities or a DM inbox, and bulk link-replies risk spam suppression. Use a **Creator Pinned Comment** carrying `/r/xmas26-yt` + an on-video CTA (*"Hit Like, comment `CHRISTMAS`, and tap the Pinned Comment"*).
  - **Instagram / Facebook / TikTok Reels**: Wire keyword-triggered **Comment-to-DM** (`CHRISTMAS` / `CONCERT`) via Meta Graph API / ManyChat to auto-DM `/r/xmas26-ig`, `/r/xmas26-fb`, or `/r/xmas26-tt` immediately when a viewer comments.


## 1VIZION RCRDS Channel Anchor & Lady Apis Integration
- **Channel**: `https://www.youtube.com/@1vizionrcrds` (`https://www.youtube.com/@1vizionrcrds?sub_confirmation=1`)
- **Contact**: `onevizionrecords@gmail.com` | **Sonic/Visual**: `138 BPM`, 32-bit mastered (`-14 LUFS` YouTube delivery), Chiaroscuro & Seed Dance 2 kinetics.
- **Lead Bio-Kinetic Conductor**: `LADY_APIS` + `INVISIONED_MARKETING`, `SIR_SONUS`, `SIR_BORIS`, `SIR_LINK`, `SIR_CODEX`, `MERLIN_OMEGA`, `LADY_MNEMOSYNE`.
- **CLI Everything & Agent Reach**: `vpsctl youtube describe --json` and `vpsctl youtube funnel --platform <yt|ig|fb|tt|x> --json`.
- **Last 30 Days Skills**: `camelot-ffmpeg-forge`, `camelot-interactive-cinematics`, `dispatching-parallel-agents`, `verification-before-completion`, `plugin-dev:agent-development`.
