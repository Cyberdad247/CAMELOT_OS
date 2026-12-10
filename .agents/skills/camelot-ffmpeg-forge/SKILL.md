---
name: camelot-ffmpeg-forge
description: "Sovereign local FFmpeg 9.0+ video and audio production skill assimilated from kajisho5/ffmpeg-skill for SIR_SONUS and SIR_BORIS. Zero cloud, zero API keys, zero Python hot-path bloat: probe, lossless cut/remux, loudness normalization (-14 LUFS), web-faststart H.264/AAC PWA cutscene mastering, and 3x2 contact-sheet visual QA."
---

# Camelot FFmpeg Forge (`SIR_SONUS` + `SIR_BORIS`)

## 1. Sovereign Constraints
- **Zero Cloud / Zero Paid APIs:** All video and audio processing runs strictly on local `ffmpeg` / `ffprobe` (`C:\Users\vizio\scoop\shims\ffmpeg.exe`, FFmpeg 9.0.1 verified on Cybertronia).
- **Zero Python Hot-Path Bloat (Global Law 6):** Invoke native `ffmpeg` / `ffprobe` directly from PowerShell or Rust/Go wrappers — never spin up heavy Python video pipelines.
- **Never Overwrite Originals:** Always write to a new output path (`<name>.master.mp4` or `<name>.web.mp4`) and verify via `ffprobe` before replacing any asset.

## 2. Deterministic Production Workflow (Assimilated from `kajisho5/ffmpeg-skill`)
Execute in strict order: **Probe → Lossless First → Chain Edits → Loudness → Web Export → Verify → Visual Contact Sheet**.

### Step 1: Probe Real Numbers (Never Guess)
```powershell
ffprobe -v error -print_format json -show_format -show_streams input.mp4
```

### Step 2: Prefer Lossless Cut / Remux When No Re-Encode Is Needed
```powershell
ffmpeg -ss 00:00:02 -to 00:00:12 -i input.mp4 -c copy -movflags +faststart cut_lossless.mp4
```

### Step 3: Camelot PWA Cut-Scene Web Master (`< 8 MB`, Faststart, -14 LUFS)
Optimized for `apps/excalibur-cmd-1/public/console/` `<video preload="none" playsinline>` portal & cartridge transitions:
```powershell
ffmpeg -i input.mp4 `
  -vf "scale='min(1280,iw)':-2:flags=lanczos,fps=30,format=yuv420p" `
  -c:v libx264 -preset medium -crf 23 -profile:v high -level 4.1 `
  -af "loudnorm=I=-14:TP=-1.5:LRA=11" `
  -c:a aac -b:a 128k -ar 48000 `
  -movflags +faststart `
  output_pwa_master.mp4
```

### Step 4: Verify Output Integrity (Exit 0 + Real Probe Numbers)
```powershell
ffprobe -v error -select_streams v:0 -show_entries stream=width,height,r_frame_rate,codec_name -show_entries format=duration,size -of default=noprint_wrappers=1 output_pwa_master.mp4
```

### Step 5: Visual Contact-Sheet QA (`3x2` Tiles, `look` Pattern)
After any picture/crop/color/overlay edit, render a 6-frame contact sheet and inspect it before shipping:
```powershell
ffmpeg -i output_pwa_master.mp4 -vf "fps=1/2,scale=480:-1,tile=3x2" -frames:v 1 qa_contact_sheet.png
```

## 3. The 3-Stage Sequential 4 GB Sovereign Media Pipeline Law (Global Law 3)
**Never load the LLM, Animator, and FFmpeg renderer simultaneously on a 4 GB node.** Run strictly as sequential, mutually-exclusive stages that write an artifact and exit before the next stage begins:

1. **Stage 1 — Director + Word Timestamps (`Peak ~150 MB – 1.2 GB`, then EXIT):**
   - Route scene-list JSON generation through `camelot-merlin-harness` / Omni-Router (`$0` default) or one-shot `llama-cli` (`1B–2B Q4`, never a resident Ollama daemon).
   - Generate word-level `.srt`/JSON timestamps via native **`whisper.cpp` (C++20, Q5 `tiny.en`/`base.en` ≈ 75–150 MB)** — never Python `openai-whisper` + PyTorch.
2. **Stage 2 — Animator (`Peak ~300–600 MB`, then EXIT):**
   - **Zero-Paid Law License Ban:** **NEVER use `Remotion`** for automated prompt-to-video or multi-seat pipelines (source-available, paid per-seat at 4+ people & per-render fees).
   - Use **MIT-licensed `Motion Canvas`** (`waitUntil('cue')` synced to `whisper.cpp` timestamps) OR self-contained **HTML5 Canvas/CSS** reels (`huashu-design` pattern).
3. **Stage 3 — Renderer + Visual QA (`Peak ~200–400 MB`, then EXIT):**
   - Master with local **FFmpeg 9.0.1** (`-14 LUFS`, H.264/AAC `-movflags +faststart`) and verify with `ffprobe` + `3x2` contact-sheet QA.

