# Christmas '26 YouTube Concert Special — Mass Guerrilla Blast Verification Gates (`Verification.md`)

**Campaign:** Christmas '26 YouTube Concert Special Mass Guerrilla Blast (`XMAS26-VMAX-3.1-BLAST`)  
**Companion Artifacts:** [`Blueprint.md`](./Blueprint.md) | [`Tasks.md`](./Tasks.md)  
**Compliance Baseline:** Camelot-OS Global Law 3 (4 GB Node / 8 GB Server RAM ceilings), Global Law 6 (Native Pentad + Vulkan 1.4, zero new `.py` files), Anya First/Last L7 Entropy Gate, Provenance Mirror Parity (`6/6` mirrors IN SYNC).

---

## Verification Gate Summary Matrix

| Gate | Domain | Responsible Knights / Skills | Pass Threshold |
| :--- | :--- | :--- | :--- |
| **V1** | Asset & Dedupe | `SIR_CODEX`, `ANYA_OMEGA` | 1 canonical 720p Full Show Premiere master selected; `Christmas26-05-Santa-Claus-Neon (1).mp4` excluded |
| **V2** | Audio & Video QA | `SIR_SONUS`, `SIR_BORIS`, `camelot-ffmpeg-forge` | H.264/AAC + `+faststart`; `-14.0 LUFS` (`+/- 0.5 LU`) & `<= -1.0 dBTP`; `1080x1920` (`9:16`) Shorts; `3x2` contact-sheet visual sign-off |
| **V3** | Attribution & Links | `SIR_LINK`, `SIR_CODEX` | HTTP `301`/`302` redirect + valid `utm_*` params on all 5 `/r/xmas26-*` slugs via Bifrost (`:3001`) |
| **V4** | Security & Law Compliance | `ANYA_OMEGA`, `SIR_GHOST`, `SIR_SENTINEL` | Zero new `.py` files (Global Law 6); 0 secrets/tokens (`squires.colony ghost`); Node RSS `<= 4096 MB` (Global Law 3) |
| **V5** | Provenance Seal | `LADY_MNEMOSYNE`, `SIR_CODEX` | `camelot_cli ledger update` + `ledger reconcile` completed with `6/6` mirrors `IN SYNC` |

---

## Gate V1 — Asset & Dedupe Verification

**Objective:** Confirm deterministic selection of the canonical Premiere master from the two 720p Full Show cuts in `C:\Users\vizio\Downloads\` and strict exclusion of the duplicate Neon clip `Christmas26-05-Santa-Claus-Neon (1).mp4`.

### Candidate Inventory (`C:\Users\vizio\Downloads\`)
1. `Christmas 26 Concert Cartoon Film - Full Show with Skits and Halfway Show 720p.mp4` (`FULL-HALFWAY`)
2. `Christmas 26 Concert Cartoon Film - Full Show with the New Skits 720p.mp4` (`FULL-NEWSKITS`)
3. `Christmas26-05-Santa-Claus-Neon.mp4` (`CLIP-NEON` — canonical)
4. `Christmas26-05-Santa-Claus-Neon (1).mp4` (**DUPLICATE — MUST BE EXCLUDED**)

### Verification Commands (PowerShell 5.1)
```powershell
$dl = "C:\Users\vizio\Downloads"
Get-ChildItem -Path $dl -Filter "*720p*.mp4" | Select-Object Name, Length, LastWriteTime
Get-FileHash -Algorithm SHA256 "$dl\Christmas26-05-Santa-Claus-Neon.mp4", "$dl\Christmas26-05-Santa-Claus-Neon (1).mp4"

# Confirm batch manifests / scripts do not reference the "(1)" duplicate
Select-String -Path "docs\plans\christmas-26-concert-blast\*", "scripts\*" -Pattern "Santa-Claus-Neon \(1\)" -ErrorAction SilentlyContinue
```

### Pass Criteria
- Exactly one canonical Premiere master is designated in the release manifest (`FULL-HALFWAY` or `FULL-NEWSKITS`), with its duration, resolution (`1280x720`), and SHA-256 checksum recorded before packaging.
- `Christmas26-05-Santa-Claus-Neon (1).mp4` has an identical hash to `Christmas26-05-Santa-Claus-Neon.mp4` (or is explicitly quarantined) and appears in **zero** active FFmpeg inputs, Shorts manifests, or upload queues.

---

## Gate V2 — Audio & Video QA (`SIR_SONUS` + `camelot-ffmpeg-forge`)

**Objective:** Validate stream integrity, EBU R128 broadcast loudness, `9:16` vertical Shorts geometry, and visual frame/caption composition before publication.

### Checks & Commands (PowerShell 5.1)
1. **Stream Integrity (`ffprobe` — H.264 / AAC / `faststart`):**
   ```powershell
   # Check video/audio codecs, dimensions, frame rate, and container metadata
   ffprobe -v error -print_format json -show_format -show_streams "<master_or_short.mp4>"

   # Confirm moov atom precedes mdat (web faststart)
   ffprobe -v trace "<master_or_short.mp4>" 2>&1 | Select-String -Pattern "type:'moov'|type:'mdat'" | Select-Object -First 2
   ```
   - Video stream: `codec_name=h264`, `pix_fmt=yuv420p`.
   - Audio stream: `codec_name=aac`, `sample_rate=48000`.
   - `moov` box appears before `mdat` (`-movflags +faststart`).

2. **Broadcast Loudness Verification (`-14.0 LUFS +/- 0.5 LU` / `-1.0 dBTP` via `loudnorm`):**
   ```powershell
   ffmpeg -hide_banner -nostats -i "<master_or_short.mp4>" -af "loudnorm=I=-14:TP=-1.0:LRA=7:print_format=json" -f null NUL
   ```
   - Measured Integrated Loudness (`input_i`): **`-14.5 LUFS <= I <= -13.5 LUFS`** (`-14 LUFS +/- 0.5 LU`).
   - Measured True Peak (`input_tp`): **`<= -1.0 dBTP`** (zero inter-sample clipping).

3. **`9:16` (`1080x1920`) Shorts Framing & Safe-Zone Check:**
   ```powershell
   ffprobe -v error -select_streams v:0 -show_entries stream=width,height,display_aspect_ratio,r_frame_rate -show_entries format=duration -of default=noprint_wrappers=1 "<short_9x16.mp4>"
   ```
   - Every vertical Short reports `width=1080`, `height=1920`, `display_aspect_ratio=9:16`, and `15s <= duration <= 38s`.

4. **`3x2` Contact-Sheet Visual Inspection (`camelot-ffmpeg-forge`):**
   ```powershell
   ffmpeg -i "<short_9x16.mp4>" -vf "fps=1/4,scale=480:-1,tile=3x2" -frames:v 1 "<short_9x16>_qa_contact_sheet.png"
   ```
   - Render a `3x2` contact sheet for the Premiere master and every `9:16` Short.
   - Visually inspect each `3x2` sheet to confirm clean framing, Obsidian (`#050507`) / Luxora Gold (`#D4AF37`) caption contrast, and zero overlap with YouTube Shorts UI chrome (bottom `350px` / right `140px`).

### Pass Criteria
- 100% of Full Show and Shorts deliverables exit `0` on `ffprobe`, meet `-14 LUFS (+/- 0.5 LU)` / `<= -1.0 dBTP`, verify `1080x1920` on all Shorts, and pass `3x2` contact-sheet inspection.

---

## Gate V3 — Attribution & Links Verification (`SIR_LINK`)

**Objective:** Verify live HTTP `301`/`302` redirection and intact UTM attribution query parameters across all five Bifrost (`:3001`) campaign shortlinks.

### Target Shortlink Matrix (Bifrost `:3001`)
| Slug | Channel | Expected Query Attribution |
| :--- | :--- | :--- |
| `/r/xmas26-yt` | YouTube (Pinned Comment / Description / Community) | `utm_source=youtube`, `utm_campaign=xmas26_blast` |
| `/r/xmas26-tt` | TikTok (Bio / Caption CTA) | `utm_source=tiktok`, `utm_campaign=xmas26_blast` |
| `/r/xmas26-ig` | Instagram (Reels / Stories) | `utm_source=instagram`, `utm_campaign=xmas26_blast` |
| `/r/xmas26-x` | X / Twitter (Drop Threads) | `utm_source=x`, `utm_campaign=xmas26_blast` |
| `/r/xmas26-fb` | Facebook (Reels / Page Shares) | `utm_source=facebook`, `utm_campaign=xmas26_blast` |

### Verification Commands (PowerShell 5.1)
```powershell
Invoke-RestMethod -Uri "http://localhost:3001/health"

$slugs = @("xmas26-yt", "xmas26-tt", "xmas26-ig", "xmas26-x", "xmas26-fb")
foreach ($s in $slugs) {
    $resp = Invoke-WebRequest -Uri "http://localhost:3001/r/$s" -MaximumRedirection 0 -ErrorAction SilentlyContinue
    [PSCustomObject]@{
        Slug       = "/r/$s"
        StatusCode = $resp.StatusCode
        Location   = $resp.Headers["Location"]
    }
}
```

### Pass Criteria
- Bifrost `:3001/health` returns healthy status.
- All 5 slugs return HTTP `301` or `302` with a valid `Location` header pointing to the canonical YouTube Christmas Concert Special URL and carrying intact `utm_source`, `utm_medium`, and `utm_campaign=xmas26_blast` parameters.
- No internal hostnames, private tokens, or debug secrets appear in redirect targets or headers.

---

## Gate V4 — Security & Law Compliance (`ANYA_OMEGA` + `SIR_GHOST` + `SIR_SENTINEL`)

**Objective:** Enforce Camelot-OS constitutional mandates across code, secrets hygiene, and runtime memory limits prior to release.

### Checks & Commands (PowerShell 5.1)
1. **Zero New `.py` Files (Global Law 6 — Native Pentad + Vulkan 1.4):**
   ```powershell
   git status --short
   git diff --name-only --diff-filter=A | Select-String -Pattern "\.py$"
   cargo run -p camelot-lang-gate --quiet
   ```
   - Zero newly added `.py` files anywhere in the working tree or staged diff.

2. **Zero Leaked Keys / Tokens (`SIR_GHOST` Air-Gap Scan):**
   ```powershell
   .venv\Scripts\python.exe -m squires.colony ghost docs\plans\christmas-26-concert-blast
   .venv\Scripts\python.exe -m squires.colony ghost apps\bifrost
   ```
   - Zero plaintext API keys, OAuth secrets, operator tokens, or PII detected in campaign plans, scripts, copy templates, or Bifrost link definitions.

3. **RAM Within 4 GB Node Ceiling (Global Law 3):**
   ```powershell
   Get-Process ffmpeg, ffprobe, node, pwsh -ErrorAction SilentlyContinue |
     Select-Object ProcessName, Id, @{Name="WorkingSetMB";Expression={[math]::Round($_.WorkingSet64 / 1MB, 2)}}
   ```
   - Distributed node worker RSS (`ffmpeg`, batch PowerShell, squire scanners) remains strictly **`<= 4096 MB`** (`4 GB` ceiling) via sequential execution.
   - Central Sovereign Server processes (Bifrost Gateway `:3001` / OmniRoute) remain strictly within the **`<= 8192 MB`** (`8 GB`) Sovereign Server allowance.

### Pass Criteria
- `ANYA_OMEGA`, `SIR_GHOST`, and `SIR_SENTINEL` gates pass with zero new `.py` files, zero leaked credentials, and verified memory compliance under Global Law 3.

---

## Gate V5 — Provenance Seal (`camelot_cli` Ledger Update & Reconcile)

**Objective:** Seal the campaign execution record into the authoritative root `PROVENANCE_LEDGER.md` and verify all 6 tracked mirror ledgers are synchronized.

### Commands (PowerShell 5.1)
```powershell
# Update root PROVENANCE_LEDGER.md via CLI (never hand-edit PROVENANCE_LEDGER.md)
camelot_cli ledger update --summary "XMAS26-VMAX-3.1-BLAST verified: V1-V4 passed"

# Reconcile all 6 tracked mirror ledgers
camelot_cli ledger reconcile

# Confirm 6/6 mirrors IN SYNC (read-only parity check)
.venv\Scripts\python.exe scripts\sync_provenance.py --check
.venv\Scripts\camelot.exe --json ledger status
```

*(Note: If running from the repo `.venv` entrypoint, invoke `.venv\Scripts\camelot.exe` / `.venv\Scripts\python.exe -m control_plane.camelot_cli` equivalently for `ledger update` and `ledger reconcile`.)*

### Tracked Mirror Set (6/6 `IN SYNC`)
1. `03_VAULT/PROVENANCE_LEDGER.md`
2. `docs/PROVENANCE_LEDGER.md`
3. `03_VAULT/training/configs/PROVENANCE_LEDGER.md`
4. `03_VAULT/knowledge_vault/PROVENANCE_LEDGER.md`
5. `control_plane/PROVENANCE_LEDGER.md`
6. `docs/architecture/PROVENANCE_LEDGER.md`

### Pass Criteria
- `PROVENANCE_LEDGER.md` contains the sealed campaign entry with canonical asset selection, `V1–V4` verification status, and Bifrost link confirmation.
- `ledger reconcile` and `scripts/sync_provenance.py --check` exit `0` confirming **`6/6` mirrors `IN SYNC`** (`mirrors_aligned: true`).

---

## Final Release Sign-Off Checklist

- [ ] **Gate V1 Passed:** Canonical 720p Premiere master selected; `Christmas26-05-Santa-Claus-Neon (1).mp4` excluded.
- [ ] **Gate V2 Passed:** `ffprobe` (H.264/AAC, `+faststart`), `-14 LUFS (+/- 0.5 LU)` / `-1.0 dBTP` `loudnorm`, `1080x1920` (`9:16`) Shorts framing, and `3x2` contact sheets verified.
- [ ] **Gate V3 Passed:** HTTP `301`/`302` redirects and UTM tags verified on `/r/xmas26-yt`, `/r/xmas26-tt`, `/r/xmas26-ig`, `/r/xmas26-x`, and `/r/xmas26-fb` via Bifrost `:3001`.
- [ ] **Gate V4 Passed:** `0` new `.py` files (Global Law 6), `0` leaked secrets (`squires.colony ghost`), and RSS within `4 GB` Node ceiling (Global Law 3).
- [ ] **Gate V5 Passed:** `camelot_cli ledger update` + `ledger reconcile` completed with `6/6` mirrors `IN SYNC`.


## Gate V6 — Engagement Funnel & Platform Compliance
- Verify `?sub_confirmation=1` triggers YouTube's native subscribe prompt on channel links.
- Verify Pinned Comment carries `/r/xmas26-yt` cleanly without bulk bot-replying links on YouTube comments.
- Verify IG/FB/TikTok Comment-to-DM keyword (`CHRISTMAS`) delivers the tracked `SIR_LINK` (`/r/xmas26-ig`, `/r/xmas26-fb`, `/r/xmas26-tt`).
