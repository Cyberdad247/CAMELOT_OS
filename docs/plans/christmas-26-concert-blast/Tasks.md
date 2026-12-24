# Christmas '26 YouTube Concert Special — Mass Guerrilla Blast Execution Plan (`Tasks.md`)

**Campaign:** Christmas '26 YouTube Concert Special Mass Guerrilla Blast  
**Orchestration Topology:** Parallel 4-Wave Execution DAG (Antichain Waves `W1` → `W2` → `W3` → `W4`)  
**Routing Split:** `Free Claude Code` (copy, creative specs, audio/visual direction, packaging) × `Codex / SIR_CODEX` (deterministic scripts, Bifrost link provisioning, ledger/crystal sealing)  
**Compliance:** Camelot-OS Global Law 3 (4 GB Node / 8 GB Server RAM ceilings), Native/PowerShell/FFmpeg tooling (zero new `.py` files), Luxora Gold (`#D4AF37`) & Obsidian (`#050507`) visual identity.

---

## Execution DAG Overview (Antichain Waves W1–W4)

```mermaid
flowchart TD
    subgraph W1["Wave 1: Parallel Prep (Antichain)"]
        W1_T1["W1.1 Copy & Hook Matrix<br/>INVISIONED_MARKETING | Free Claude Code"]
        W1_T2["W1.2 Bifrost Tracked Shortlinks<br/>SIR_LINK | Codex / SIR_CODEX"]
        W1_T3["W1.3 PowerShell/FFmpeg 9:16 Slicer<br/>SIR_CODEX (camelot-ffmpeg-forge) | Codex"]
    end

    subgraph W2["Wave 2: Parallel Mastering & Cinematics (Antichain)"]
        W2_T1["W2.1 Loudness Spec (-14 LUFS / -1.0 dBTP)<br/>SIR_SONUS | Free Claude Code"]
        W2_T2["W2.2 Kinetic Captions & 3x2 QA Spec<br/>SIR_BORIS | Free Claude Code"]
    end

    subgraph W3["Wave 3: Parallel Packaging & 48h Staggered Drop"]
        W3_T1["W3.1 T-24h Teaser Shorts Drop<br/>INVISIONED_MARKETING + SIR_CODEX"]
        W3_T2["W3.2 T-0 YouTube Premiere + Community Post<br/>INVISIONED_MARKETING + SIR_LINK"]
        W3_T3["W3.3 T+6h / T+18h / T+36h Remix & Skit Shorts<br/>INVISIONED_MARKETING + SIR_CODEX"]
    end

    subgraph W4["Wave 4: Ledger & Telemetry Closure"]
        W4_T1["W4.1 Provenance Ledger & Graphiti/VKG Seal<br/>LADY_MNEMOSYNE + SIR_CODEX | Codex"]
    end

    W1_T1 --> W2_T2
    W1_T2 --> W3_T1
    W1_T2 --> W3_T2
    W1_T3 --> W2_T1
    W1_T3 --> W2_T2
    W2_T1 --> W3_T1
    W2_T2 --> W3_T1
    W3_T1 --> W3_T2
    W3_T2 --> W3_T3
    W3_T3 --> W4_T1
```

---

## Wave 1 — Parallel Prep (Independent Antichain)

All three Wave 1 tasks have zero mutual dependencies and execute concurrently.

### Task W1.1 — Premiere Copy, Thumbnail Briefs, Pinned CTA & 15 Short Hooks
- **Owner Knight:** `INVISIONED_MARKETING`
- **Engine:** `Free Claude Code`
- **Input:** Concert Special run-of-show (`Part 1 Act I`..`Part 4 Act IV`, `Gettin Nuttin Remix`, `Last Christmas`, `Santa-Claus-Neon.mp4`), brand voice & Luxora Gold aesthetic (`#D4AF37` / `#050507`).
- **Output:**
  1. 3 YouTube Premiere Title variants (each strictly `< 55` characters, high-CTR curiosity/holiday hook).
  2. 3 Thumbnail design briefs (foreground subject, focal expression, 3-word max overlay, `#050507` obsidian ground + `#D4AF37` gold contrast spec).
  3. 1 Pinned Comment CTA template with placeholder slot for Bifrost `:3001/r/xmas26-yt` and timestamped Act jump links.
  4. 15 vertical Short hook scripts (0–3s opening hook line, on-screen caption beat, end-card bridge pointing to Related Video / Pinned Comment).
- **Done Criteria:** All 3 titles verified `< 55` chars; 3 thumbnail briefs, 1 pinned CTA, and 15 distinct hook scripts saved and reviewed with zero placeholder ambiguity.

### Task W1.2 — Bifrost Tracked Shortlink Provisioning
- **Owner Knight:** `SIR_LINK` (dispatched via `SIR_CODEX`)
- **Engine:** `Codex / SIR_CODEX`
- **Input:** Canonical YouTube Premiere destination URL, Bifrost Gateway routing table (`:3001/r/:slug`), channel attribution matrix (`yt`, `tt`, `ig`, `x`, `fb`).
- **Output:** Five live, UTM-tagged tracked shortlinks provisioned on Bifrost:
  - `http://<bifrost-host>:3001/r/xmas26-yt` (YouTube Pinned Comment / Description / Community Post)
  - `http://<bifrost-host>:3001/r/xmas26-tt` (TikTok bio / caption CTA)
  - `http://<bifrost-host>:3001/r/xmas26-ig` (Instagram Reels / Stories link)
  - `http://<bifrost-host>:3001/r/xmas26-x` (X / Twitter drop threads)
  - `http://<bifrost-host>:3001/r/xmas26-fb` (Facebook Reels / Page shares)
- **Done Criteria:** HTTP `301`/`302` redirect resolution verified for all 5 slugs against `:3001/r/:slug`, attribution click counters incrementing cleanly, and zero secrets leaked in logs or configs.

### Task W1.3 — PowerShell / FFmpeg 9:16 Vertical Shorts Batch Slicer
- **Owner Knight:** `SIR_CODEX` (skill: `camelot-ffmpeg-forge`)
- **Engine:** `Codex / SIR_CODEX`
- **Input:** Master source media inventory:
  - `Part 1 Act I` through `Part 4 Act IV`
  - `Gettin Nuttin Remix`
  - `Last Christmas`
  - `Santa-Claus-Neon.mp4`
- **Output:** A PowerShell 5.1 + FFmpeg 9.0+ batch script (`slice_xmas26_shorts.ps1`) that deterministically extracts **12–15 vertical `9:16` (`1080x1920`) Shorts** (duration `15s–38s` each) with `-movflags +faststart`, H.264/AAC encoding, center/subject-safe 9:16 crop/pad filtergraphs, and structured manifest output.
- **Done Criteria:** Script passes PowerShell syntax validation and dry-run probe across all source files; produces 12–15 valid `1080x1920` clips (`15s <= duration <= 38s`), zero Python invoked, and host memory remains strictly within the 4 GB node ceiling.

---

## Wave 2 — Parallel Mastering & Cinematics (Antichain)

Wave 2 tasks run in parallel once Wave 1 source slices and copy structures are ready.

### Task W2.1 — Broadcast Loudness Normalization Spec (`-14 LUFS` / `-1.0 dBTP`)
- **Owner Knight:** `SIR_SONUS`
- **Engine:** `Free Claude Code`
- **Input:** Full Show master stream (`Part 1 Act I`..`Part 4 Act IV`) + 12–15 sliced Shorts from `W1.3`.
- **Output:** Two-pass FFmpeg `loudnorm` mastering specification targeting **`-14.0 LUFS` integrated loudness**, **`-1.0 dBTP` true peak ceiling**, and `LRA <= 7.0 LU` across the Full Show and every Short, including exact `ffmpeg` filter flags and `ebur128` verification commands.
- **Done Criteria:** Mastering spec covers 100% of Full Show and Shorts outputs; sample probe confirms `I = -14.0 LUFS (+/- 0.5)` and `TP <= -1.0 dBTP` with zero digital clipping.

### Task W2.2 — Kinetic Caption Styling & `3x2` Contact-Sheet QA Spec
- **Owner Knight:** `SIR_BORIS`
- **Engine:** `Free Claude Code`
- **Input:** 15 Short hook scripts from `W1.1` + 9:16 clip dimensions (`1080x1920`) from `W1.3`.
- **Output:**
  1. Kinetic ASS/burn-in caption styling spec enforcing Obsidian (`#050507`) backing/stroke and Luxora Gold (`#D4AF37`) active-word highlights, YouTube Shorts safe-zone margins (avoiding bottom 350px & right 140px UI chrome).
  2. `3x2` contact-sheet visual QA spec (`ffmpeg` `tile=3x2` command + frame-sampling timestamps) to inspect framing, caption legibility, and color fidelity across every rendered Short.
- **Done Criteria:** ASS style template and `3x2` contact-sheet generator spec verified against `1080x1920` safe zones; zero UI-chrome collisions on rendered QA contact sheets.

---

## Wave 3 — Parallel Packaging & 48h Staggered Drop

Wave 3 sequences the 48-hour guerrilla distribution cadence once all mastered assets (`W2`) and Bifrost links (`W1.2`) are verified.

### Task W3.1 — `T-24h` Teaser Shorts Drop (Pre-Premiere Surge)
- **Owner Knight:** `INVISIONED_MARKETING` (copy/scheduling) & `SIR_CODEX` (asset/link binding)
- **Engine:** `Free Claude Code` + `Codex / SIR_CODEX`
- **Input:** 3–4 highest-hook mastered teaser Shorts (including `Santa-Claus-Neon.mp4` & `Part 1 Act I` clips) from `W2.1`/`W2.2`, Bifrost shortlinks from `W1.2`.
- **Output:** Scheduled & published `T-24h` Teaser Shorts across YouTube Shorts, TikTok (`/r/xmas26-tt`), Instagram Reels (`/r/xmas26-ig`), X (`/r/xmas26-x`), and Facebook (`/r/xmas26-fb`), each directing viewers to set Premiere notifications via `/r/xmas26-yt`.
- **Done Criteria:** All `T-24h` teasers live on schedule; every post carries its channel-specific Bifrost `/r/xmas26-*` shortlink and verified `3x2` QA sign-off.

### Task W3.2 — `T-0` YouTube Premiere + Community Post Launch
- **Owner Knight:** `INVISIONED_MARKETING` & `SIR_LINK`
- **Engine:** `Free Claude Code` + `Codex / SIR_CODEX`
- **Input:** Final mastered Full Show (`-14 LUFS / -1.0 dBTP`), winning Premiere Title (`< 55` chars) & Thumbnail (`W1.1`), Pinned Comment CTA (`W1.1`), Bifrost `:3001/r/xmas26-yt` (`W1.2`).
- **Output:** Live YouTube Premiere broadcast with selected thumbnail, immediate Pinned Comment CTA containing `:3001/r/xmas26-yt` and Act timestamps, plus synchronized YouTube Community Post (`T-0` poll/countdown + direct Premiere link).
- **Done Criteria:** Premiere stream active at `T-0` with zero audio/loudness defects, Pinned Comment live within 60 seconds of Premiere start, and Community Post live with active Bifrost tracking.

### Task W3.3 — `T+6h` / `T+18h` / `T+36h` Staggered Remix & Skit Shorts Wave
- **Owner Knight:** `INVISIONED_MARKETING` & `SIR_CODEX`
- **Engine:** `Free Claude Code` + `Codex / SIR_CODEX`
- **Input:** Remaining mastered Shorts (`Gettin Nuttin Remix`, `Last Christmas`, `Part 2`–`Part 4` acts & skits) from `W2`, live Premiere VOD URL, Bifrost shortlinks (`W1.2`).
- **Output:** Three staggered post-premiere drop bursts at **`T+6h`**, **`T+18h`**, and **`T+36h`**, with every YouTube Short explicitly wired via YouTube Studio **Related Video** linking back to the Full Show VOD and a **Pinned Comment** carrying `:3001/r/xmas26-yt` (plus cross-posted `/r/xmas26-tt`, `/r/xmas26-ig`, `/r/xmas26-x`, `/r/xmas26-fb` variants).
- **Done Criteria:** All 12–15 Shorts published across the `T-24h` to `T+36h` window; 100% of YouTube Shorts have `Related Video` pointing to the Full Show VOD and Pinned Comment CTA verified live.

---

## Wave 4 — Ledger & Telemetry Closure

### Task W4.1 — Provenance Seal & `LADY_MNEMOSYNE` Graphiti / VKG Crystal Finalization
- **Owner Knight:** `LADY_MNEMOSYNE` & `SIR_CODEX`
- **Engine:** `Codex / SIR_CODEX`
- **Input:** Bifrost `:3001/r/xmas26-*` click telemetry logs, published YouTube/social URLs, mastered asset hashes, and campaign execution summary from `W1`–`W3`.
- **Output:**
  1. Root `PROVENANCE_LEDGER.md` entry appended (and mirror-checked via `scripts/sync_provenance.py --check`, never hand-editing mirror copies directly).
  2. `LADY_MNEMOSYNE` Graphiti temporal fact triplets (`subject`, `predicate`, `object_`) committed and `VKG` / `UKG` Crystal finalized via `finalize_open_notebook_crystal` (`03_VAULT/runtime_state/open_notebook/vkg_crystals/` + `03_VAULT/UKG/nodes/`).
- **Done Criteria:** `PROVENANCE_LEDGER.md` updated cleanly with `sync_provenance.py --check` passing; Graphiti triplets and VKG/UKG crystal persisted on disk with campaign metrics and asset checksums recorded.


## Engagement Funnel Tasks (Like/Subscribe Prompt + Comment-to-Link)
- **W3-EF1** — `[Free Claude Code -> INVISIONED_MARKETING]` **YouTube `?sub_confirmation=1` + Pinned Comment CTA**: Generate channel `?sub_confirmation=1` link and Pinned Comment copy directing viewers to Like, comment `CHRISTMAS`, and tap `/r/xmas26-yt`.
- **W3-EF2** — `[Codex / SIR_CODEX -> SIR_LINK]` **IG/FB/TikTok Comment-to-DM Flow**: Configure keyword-triggered (`CHRISTMAS` / `CONCERT`) Comment-to-DM auto-reply delivering `/r/xmas26-ig`, `/r/xmas26-fb`, and `/r/xmas26-tt` (with immediate Like & Subscribe prompt on the landing card).
