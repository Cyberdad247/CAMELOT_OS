<#
.SYNOPSIS
  Forge Christmas 26 animated-concert v2 masters (Disney-keyframe cinematics).

.DESCRIPTION
  Per storyboard shot: HF Wan clip insert (first ~3s, when clips-v2 has one)
  + keyframe cinematic segment (zoompan camera move by shot.camera) for the
  section remainder, timed to the packet beat_map. Sections concat, then the
  ORIGINAL master audio is muxed (loudnorm -14 LUFS) — AV-sync law: generated
  visuals carry no audio. Title/credit burned like v1. ffprobe-verified.
  Resumable: tracks whose output verifies within 2s of audio are skipped.
#>
[CmdletBinding()]
param(
    [string]$StagingRoot = "C:\Users\vizio\CAMELOT_OS\.camelot\tmp\ovr-nb\christmas26",
    [string]$ArtworkRoot = "C:\Users\vizio\CAMELOT_OS\apps\pwa\public\christmas-concert\artwork",
    [string]$OnlyCsv = "",
    [switch]$Force,
    [string]$Preset = "veryfast",
    [int]$Crf = 23,
    [int]$Threads = 2
)
$ErrorActionPreference = "Stop"
$Only = @()
if ($OnlyCsv) { $Only = @($OnlyCsv -split "," | ForEach-Object { [int]$_.Trim() }) }

$boardDir = Join-Path $StagingRoot "storyboards"
$kfDir    = Join-Path $StagingRoot "keyframes-v2"
$clipDir  = Join-Path $StagingRoot "clips-v2"
$audioDir = Join-Path $StagingRoot "audio"
$outDir   = Join-Path $StagingRoot "cinematics-v2"
New-Item -ItemType Directory -Force -Path $outDir | Out-Null
$report = @()

function Probe-Duration([string]$Path) {
    $raw = & ffprobe -v error -show_entries format=duration -of json $Path | Out-String
    return [double]((ConvertFrom-Json $raw).format.duration)
}
function Escape-DrawText([string]$Text) {
    $t = $Text -replace '\\', '\\\\'
    $t = $t.Replace("'", [string][char]0x2019)
    $t = $t -replace ':', '\:'; $t = $t -replace ',', '\,'
    $t = $t -replace ';', '\;'; $t = $t -replace '\[', '\['; $t = $t -replace '\]', '\]'
    return $t
}
function Get-ZoomFilter([string]$Camera, [double]$Dur) {
    $frames = [Math]::Max(1, [int]($Dur * 24))
    $prog = "on/$frames"
    $z = "1.03+0.10*$prog"; $x = "(iw-iw/zoom)*0.5"; $y = "(ih-ih/zoom)*0.45"
    if ($Camera -match "orbit") { $z = "1.15"; $x = "(iw-iw/zoom)*(0.25+0.5*$prog)" }
    elseif ($Camera -match "aerial") { $z = "max(1.35-0.33*$prog,1.02)" }
    elseif ($Camera -match "push") { $z = "min(1.02+0.20*$prog,1.32)" }
    elseif ($Camera -match "wide") { $z = "min(1.01+0.06*$prog,1.18)" }
    $z = $z -replace ",", "\,"
    return "scale=2560:1440:force_original_aspect_ratio=increase,crop=2560:1440:x=0:y='(in_h-out_h)*0.55'," +
           "zoompan=z='$z':x='$x':y='$y':d=1:s=1920x1080:fps=24,format=yuv420p,fps=24"
}
function Invoke-Ffmpeg([string]$LogPath, [string[]]$FfmpegArgs, [string]$WorkDir) {
    $prevEap = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    Push-Location $WorkDir
    & ffmpeg -y @FfmpegArgs *> $LogPath
    $code = $LASTEXITCODE
    Pop-Location; $ErrorActionPreference = $prevEap
    return $code
}

foreach ($bf in (Get-ChildItem $boardDir -Filter "*.storyboard.json" | Sort-Object Name)) {
    $board = Get-Content $bf.FullName -Raw | ConvertFrom-Json
    $n = [int]$board.track; $slug = [string]$board.slug
    if ($Only.Count -gt 0 -and $n -notin $Only) { continue }
    $audio = Join-Path $audioDir ("{0:d2}-{1}.mp3" -f $n, $slug)
    if (-not (Test-Path $audio)) { $report += @{ track = $n; status = "SKIP-NO-AUDIO" }; continue }
    $audioDur = Probe-Duration $audio
    $out = Join-Path $outDir ("{0:d2}-{1}.animated.mp4" -f $n, $slug)
    if ((Test-Path $out) -and -not $Force) {
        try { if ([Math]::Abs((Probe-Duration $out) - $audioDur) -lt 2.0) { $report += @{ track = $n; status = "SKIP-VERIFIED" }; continue } } catch { }
    }

    $work = Join-Path $outDir (".work\{0:d2}" -f $n)
    New-Item -ItemType Directory -Force -Path $work | Out-Null
    Copy-Item "C:\Windows\Fonts\georgia.ttf" (Join-Path $work "georgia.ttf") -Force
    $segments = @()
    $trackOk = $true
    foreach ($shot in @($board.shots)) {
        $i = [int]$shot.shot; $dur = [double]$shot.end_s - [double]$shot.start_s
        $kf = Join-Path $kfDir ("{0:d2}-{1}-s{2:d2}-{3}.jpg" -f $n, $slug, $i, $shot.section)
        $hf = Join-Path $clipDir ("{0:d2}-{1}-s{2:d2}-{3}.mp4" -f $n, $slug, $i, $shot.section)
        if (-not (Test-Path $kf)) {
            # Poster fallback: a moderation-blocked shot must never stall the
            # track — the locked poster art carries the segment (zoompan).
            $poster = Join-Path $ArtworkRoot ("{0:d2}.jpg" -f $n)
            if (Test-Path $poster) { Write-Host "[POSTER-FALLBACK] t$n s$i -> $poster"; $kf = $poster }
            else { $report += @{ track = $n; shot = $i; status = "SKIP-NO-KEYFRAME" }; $trackOk = $false; continue }
        }
        $remaining = $dur; $segIdx = 0
        if ((Test-Path $hf) -and $dur -gt 6) {
            $hfDur = Probe-Duration $hf
            $segIdx++
            $segA = Join-Path $work ("t{0:d2}-s{1:d2}a.mp4" -f $n, $i)
            $code = Invoke-Ffmpeg (Join-Path $work "ff-a.log") @(
                "-i", $hf, "-vf", "scale=1920:1080:force_original_aspect_ratio=increase,crop=1920:1080,fps=24,format=yuv420p",
                "-t", ("{0:f}" -f $hfDur), "-c:v", "libx264", "-preset", $Preset, "-crf", $Crf, "-threads", $Threads, $segA) $work
            if ($code -ne 0) { $trackOk = $false; continue }
            $segments += $segA; $remaining = $dur - $hfDur
        }
        if ($remaining -gt 0.2) {
            $segIdx++
            $segB = Join-Path $work ("t{0:d2}-s{1:d2}b.mp4" -f $n, $i)
            $vf = Get-ZoomFilter ([string]$shot.camera) $remaining
            $code = Invoke-Ffmpeg (Join-Path $work "ff-b.log") @(
                "-loop", "1", "-framerate", "24", "-i", $kf, "-vf", $vf, "-t", ("{0:f}" -f $remaining),
                "-c:v", "libx264", "-preset", $Preset, "-crf", $Crf, "-profile:v", "high", "-level", "4.1",
                "-threads", $Threads, $segB) $work
            if ($code -ne 0) { $trackOk = $false; continue }
            $segments += $segB
        }
    }
    if (-not $trackOk -or $segments.Count -eq 0) { $report += @{ track = $n; status = "FAIL-SEGMENTS" }; continue }

    $listFile = Join-Path $work "concat.txt"
    ($segments | ForEach-Object { "file '$($_ -replace "'", "''")'" }) | Set-Content $listFile -Encoding ascii
    $joined = Join-Path $work "joined.mp4"
    $code = Invoke-Ffmpeg (Join-Path $work "ff-cat.log") @("-f", "concat", "-safe", "0", "-i", $listFile, "-c", "copy", $joined) $work
    if ($code -ne 0) { $report += @{ track = $n; status = "FAIL-CONCAT-$code" }; continue }

    $titleEsc = Escape-DrawText ("Christmas 26 - {0}" -f [string]$board.title)
    $creditEsc = Escape-DrawText "Made by Invisioned Marketing Inc."
    $vf = "drawtext=fontfile=georgia.ttf:text='$titleEsc':fontsize=54:fontcolor=0xD4AF37:box=1:boxcolor=black@0.55:boxborderw=12:x=(w-text_w)/2:y=h-150:enable='lt(t,8)'," +
          "drawtext=fontfile=georgia.ttf:text='$creditEsc':fontsize=24:fontcolor=0xF5F2EB:box=1:boxcolor=black@0.45:boxborderw=8:x=w-text_w-24:y=h-44"
    $code = Invoke-Ffmpeg (Join-Path $work "ff-final.log") @(
        "-i", $joined, "-i", $audio, "-map", "0:v:0", "-map", "1:a:0", "-vf", $vf,
        "-c:v", "libx264", "-preset", $Preset, "-crf", $Crf, "-profile:v", "high", "-level", "4.1", "-threads", $Threads,
        "-af", "loudnorm=I=-14:TP=-1.5:LRA=11", "-c:a", "aac", "-b:a", "128k", "-ar", "48000",
        "-movflags", "+faststart", $out) $work
    if ($code -ne 0) { Get-Content (Join-Path $work "ff-final.log") -Tail 12 | Write-Host; $report += @{ track = $n; status = "FAIL-FINAL-$code" }; continue }

    $sheet = Join-Path $outDir ("{0:d2}-{1}.contact.png" -f $n, $slug)
    $prevEap = $ErrorActionPreference; $ErrorActionPreference = "Continue"
    & ffmpeg -y -i $out -vf "fps=1/20,scale=480:-1,tile=3x2" -frames:v 1 $sheet *> $null
    $ErrorActionPreference = $prevEap
    $od = Probe-Duration $out
    $delta = [Math]::Abs($od - $audioDur)
    $report += @{ track = $n; title = [string]$board.title; status = $(if ($delta -lt 2.0) { "OK" } else { "OK-DURATION-DRIFT" }); duration = $od; expected = $audioDur; contactSheet = $sheet }
    Write-Host "[OK] track $n animated master $od s (audio $audioDur s, delta $([Math]::Round($delta,2)))"
}
$report | ConvertTo-Json -Depth 4 | Set-Content -Path (Join-Path $outDir "forge-v2-report.json") -Encoding utf8
$report | Format-Table -AutoSize | Out-String
