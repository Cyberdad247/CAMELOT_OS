<#
.SYNOPSIS
  Compile per-track animation storyboards for Christmas 26 animated-concert v2.

.DESCRIPTION
  Reads the locked generator packets (beat_map sections, lip_sync_marks,
  anchors, headline cast) and emits one deterministic storyboard JSON per
  track: an ordered shot list with section timing, lip-sync mode, camera,
  anchor keyframe slot, poster reference, and a generation prompt in the
  house style (cast.yaml: Modern Disney/Pixar 3D cinematic render).
  No network calls. Generation itself runs through the operator video seat;
  this script only plans shots. Output defaults to the staging tmp tree.
#>
[CmdletBinding()]
param(
    [string]$PacketRoot = "C:\Users\vizio\CAMELOT_OS\.camelot\staging\repos\christmas-26-animated-concert\generator\packets",
    [string]$ArtworkRoot = "C:\Users\vizio\CAMELOT_OS\apps\pwa\public\christmas-concert\artwork",
    [string]$OutDir = "C:\Users\vizio\CAMELOT_OS\.camelot\tmp\ovr-nb\christmas26\storyboards"
)
$ErrorActionPreference = "Stop"
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null

# Locked cast looks (from cast.yaml, validated 2026-12-17). Reference sheets
# are NOT on disk; prompts carry the look text until sheets are regenerated.
$CastLooks = @{
    resonance      = "Resonance trio (Sir Jide, Sir Tayo, Dame Ife) in modern luxury designer fashion with subtle Wakandan accents, warm gold and royal lighting"
    breakout_boyz  = "The Breakout Boyz quartet: hooded black leather and sunglasses, orange bomber with dreadlocks, long hair with denim jacket, short hair with black jacket; chrome and streetlight-amber light"
    tri            = "TRI, three queens (never triplets): Ruby tall with long braids in a ruby gown, Emerald curvy with voluminous curls in an emerald gown, Gold petite with a finger-wave bob in a gold gown; distinct crowns, Muse-style staging"
    mr_g           = "Mr. G, green-furred stage manager with slicked green hair, pointed ears, sunglasses, long fur coat, MR.G diamond chain and gold sneakers, green-and-gold light (never call him the Grinch in copy)"
    vizion_wealth  = "Vizion Wealth, elder host-narrator in a deep-green velvet long coat with gold embroidery, anime cel light, deep green and gold"
    julian_sol     = "Sir Julian Sol, golden-voiced Latino bandleader in a burgundy velvet coat with gold embroidery and a gold sun medallion, amber light"
}
$HouseStyle = "Modern Disney/Pixar 3D cinematic animation, dramatic lighting, chrome-and-gold holiday spectacle, snowy concert stage"

function Get-CastBlock([string[]]$Cast) {
    $parts = foreach ($c in $Cast) { if ($CastLooks.ContainsKey($c)) { $CastLooks[$c] } }
    return ($parts -join "; ")
}

$index = @()
foreach ($pf in (Get-ChildItem $PacketRoot -Filter "*.json" | Sort-Object Name)) {
    $packet = Get-Content $pf.FullName -Raw | ConvertFrom-Json
    $n = [int]$packet.track
    $slug = [System.IO.Path]::GetFileNameWithoutExtension($pf.Name) -replace '^\d+-', ''
    $poster = Join-Path $ArtworkRoot ("{0:d2}.jpg" -f $n)

    # lip-sync mode lookup by section name
    $modeBySection = @{}
    foreach ($m in @($packet.lip_sync_marks)) { $modeBySection[[string]$m.section] = [string]$m.mode }
    $castBlock = Get-CastBlock @($packet.headline_cast)

    $shots = @()
    $i = 0
    $chorusSeen = $false
    foreach ($s in ($packet.beat_map | Sort-Object { [double]$_.start_s })) {
        $i++
        $name = [string]$s.section
        $anchor = $null; $camera = "medium_stage"
        if ($i -eq 1) { $anchor = "opening"; $camera = [string]$packet.anchors.opening.camera }
        elseif ($name -match "chorus" -and -not $chorusSeen) { $anchor = "chorus_peak"; $camera = [string]$packet.anchors.chorus_peak.camera; $chorusSeen = $true }
        elseif ($i -eq @($packet.beat_map).Count) { $anchor = "closing"; $camera = [string]$packet.anchors.closing.camera }
        elseif ($name -match "chorus") { $camera = "orbit_medium" }
        elseif ($name -match "bridge") { $camera = "slow_push_in" }

        # lip_sync_marks key on lyric lines, not beat sections; fall back to
        # the packet rule (chorus/hook = lip-sync, intro/outro = dance-carried).
        $mode = if ($modeBySection.ContainsKey($name)) { $modeBySection[$name] }
                elseif ($name -match "chorus") { "LIP_SYNC" }
                elseif ($name -match "intro|outro") { "DANCE_CARRIED" }
                else { "REVIEW" }
        $action = switch -Regex ($mode) {
            "LIP_SYNC"     { "lead performers sing to camera in medium close shot, expressive Disney-style facial animation, mouths shaping the lyric" }
            "DANCE_CARRIED" { "full ensemble dance number on the concert stage, choreography hitting the beat, wide proscenium framing" }
            default        { "musical performance staging, performers singing and playing to the band, medium wide framing" }
        }
        $prompt = "$HouseStyle. Track $($n): `"$($packet.title)`" ($name section). $action. Cast: $castBlock. Camera: $camera. " +
                  "Falling snow, gold tree glow, family-friendly. No text overlays, no watermarks."
        $shots += [ordered]@{
            shot        = $i
            section     = $name
            start_s     = [double]$s.start_s
            end_s       = [double]$s.end_s
            lip_mode    = $mode
            camera      = $camera
            anchor      = $anchor
            prompt      = $prompt
            keyframe    = if ($anchor) { "keyframes-v2/{0:d2}-{1}.png" -f $n, $anchor } else { $null }
            video_out   = "clips-v2/{0:d2}-{1}-s{2:d2}-{3}.mp4" -f $n, $slug, $i, ($name -replace '[^a-z0-9]+', '-')
        }
    }

    $board = [ordered]@{
        track       = $n
        title       = [string]$packet.title
        slug        = $slug
        act         = $packet.act
        act_title   = [string]$packet.act_title
        duration_s  = [double]$packet.duration_s
        headline_cast = @($packet.headline_cast)
        poster      = $poster
        house_style = $HouseStyle
        sync_rule   = [string]$packet.lip_sync_rule
        credit      = "Made by Invisioned Marketing Inc."
        seats       = [ordered]@{ storyboard_director = "Sir Markus (operator-designated, production seat)"; architecture = "Merlin Omega"; ingress_egress_crystal = "Anya Omega"; kinetic_forge = "Sir Forge"; qc_gate = "Sir Sentinel" }
        shots       = $shots
    }
    $out = Join-Path $OutDir ("{0:d2}-{1}.storyboard.json" -f $n, $slug)
    $board | ConvertTo-Json -Depth 6 | Set-Content -Path $out -Encoding utf8
    $index += @{ track = $n; title = [string]$packet.title; shots = $shots.Count; storyboard = $out }
    Write-Host "[BOARD] track $n $($packet.title): $($shots.Count) shots -> $out"
}
$index | ConvertTo-Json -Depth 4 | Set-Content -Path (Join-Path $OutDir "storyboard-index.json") -Encoding utf8
$totalShots = ($index | ForEach-Object { [int]$_.shots } | Measure-Object -Sum).Sum
Write-Host "STORYBOARDS_DONE tracks=$($index.Count) total_shots=$totalShots"
