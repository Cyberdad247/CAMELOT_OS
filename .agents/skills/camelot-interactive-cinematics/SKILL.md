---
name: camelot-interactive-cinematics
description: "Merlin Omega Interactive Cinematics & Gamified Console PWA Skill fusing Kickbox-audio base design (Obsidian #050507, Sovereign Aura Gold #D4AF37, Kickbox Cyan #00F0FF, dockSnap spring physics) with 60FPS pointer-reactive Canvas cinematics, 432Hz WebAudio harmonics, and all-ages gamified XP progression under Global Law 3 (4GB Node Scarcity)."
---

# Camelot Interactive Cinematics & Gamified Console PWA (`MERLIN_Ω` + `SIR_BORIS` + `SIR_SONUS` + `LADY_AURELIA_Ω`)

## 1. Core Architectural Pillars
1. **Hybrid Interactive Canvas + On-Demand Hosted Video Cinematics (Zero First-Paint Bloat):**
   - Keep initial Title/Boot screens instant (`0` CLS) using 60FPS GPU-friendly 2D Canvas (`< 8 MB` RAM) reacting to pointer/touch (`pointermove` steers orbital starfields/energy rings; `pointerdown` emits a 432Hz golden sonic shockwave ripple) plus Kickbox-Audio's 3D spinning rune floor (`floorRuneSpin`) and glowing Sword-in-the-Stone altar.
   - For fullscreen portal or cartridge cut-scenes, stream hosted H.264/AAC `-movflags +faststart` `.mp4` videos strictly **on user gesture** (`<video preload="none" playsinline>`) with **Skip Cinematic**, **Audio Mute/Unmute**, `Escape` shortcut, and automatic fallback to the 60FPS Crucible Scan animation if offline.
   - Master and verify any custom cut-scene `.mp4` locally using `camelot-ffmpeg-forge` (FFmpeg 9.0.1, `-14 LUFS`, `3x2` contact-sheet QA).
   - Strictly honor `prefers-reduced-motion: reduce` and the user's Calm Mode toggle by skipping video/animation loops and rendering a single crisp static frame.
2. **Kickbox-Audio Base Design DNA (`Cyberdad247/Kickbox-audio`):**
   - **Chromatic Anchor:** Obsidian Void `#050507` / `#0A0A0B`, Surface `#121215`, Sovereign Aura Gold `#D4AF37` / `#FFD700`, Kickbox Cyan `#00F0FF`, Ivory `#F5F2EB`.
   - **Tactile Cartridge Physics:** `dockSnap` spring (`cubic-bezier(0.34, 1.56, 0.64, 1)`) on cartridge selection and insertion; `oodaAuraPulse` soft gold aura on active Avatar Knight & MicroCubicVM cube.
   - **Autoplay-Safe 432Hz WebAudio Engine:** Initialize `AudioContext` strictly on explicit user tap; synthesize warm 432Hz/540Hz/648Hz exponential-envelope harmonics for boot chimes, cartridge snaps, and quest fanfare.
3. **Gamified Personal Ecosystem & State-Machine Avatar Layer (All-Ages Inclusive):**
   - **Rive (`@rive-app/canvas`) + `dotLottie` Avatar State Machine (`< 15 MB` Browser Budget):** Drive Avatar Knights inside `MicroCubicVM` via a deterministic 5-state machine (`idle`, `listening`, `thinking`, `speaking`, `levelup`) with a zero-React `@rive-app/canvas` mount hook (`window.CamelotAvatarVM.mountRive(url)`) so any `.riv` file animates automatically in sync with Kickbox voice and chat without multi-MB video loops.
   - **Studio XP & Level Progression:** Real user actions (asking NanoMuse, saving a note in Spatial Citadel, curating a HeadArtworks ritual, approving a deliverable, minting a QR Pill) award XP and evolve the Avatar Knight's Aura Rank inside the moveable **MicroCubicVM** window.
   - **Strict Client vs. Sovereign Edge Separation:** Zero developer jargon (IPs, ports, raw logs) on the client surface (`/console/`); Sovereign Developer Universal Edge remains isolated at `/v2/`.
4. **Mandatory Verification Gate:**
   - Every change MUST pass `.venv\Scripts\python.exe scripts\check_ui_antislop.py --strict apps/excalibur-cmd-1/public/console` with `0` errors and `0` warnings.
