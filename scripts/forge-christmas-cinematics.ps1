<#
.SYNOPSIS
  Forge animated-cover cinematic masters for Christmas 26 numbers.

.DESCRIPTION
  Camelot FFmpeg Forge pipeline (camelot-ffmpeg-forge skill):
  Probe -> section-planned zoompan (from each packet beat_map) ->
  loudnorm -14 LUFS 1080p24 master (faststart) -> ffprobe verify ->
  3x2 contact-sheet QA. Never overwrites sources; resumable (skips
  verified outputs). Sequential only (Global Law 3).
#>
[CmdletBinding()]
param(
    [string]$StagingRoot = "C:\Users\vizio\CAMELOT_OS\.camelot\tmp\ovr-nb\christmas26",
    [string]$PacketRoot = "C:\Users\vizio\CAMELOT_OS\.camelot\staging\repos\christmas-26-animated-concert\generator\packets",
    [string]$ArtworkRoot = "C:\Users\vizio\CAMELOT_OS\apps\pwa\public\christmas-concert\artwork",
    [string]$OutDir = "",
    [string]$OnlyCsv = "",
    [switch]$Force,
    [string]$Preset = "veryfast",
    [int]$Crf = 23,
    [int]$Threads = 4
)

$ErrorActionPreference = "Stop"
$Only = @()
if ($OnlyCsv) { $Only = @($OnlyCsv -split "," | ForEach-Object { [int]$_.Trim() }) }
if (-not $OutDir) { $OutDir = Join-Path $StagingRoot "cinematics" }
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$report = @()

function Get-ZoomExpression {
    param([object[]]$Sections)
    # Piecewise-linear zoom by section name, continuous across sections.
    $zones = @()
    $z = 1.0
    foreach ($s in ($Sections | Sort-Object { [double]$_.start_s })) {
        $name = [string]$s.section
        if ($name -match "chorus") { $zEnd = [Math]::Min($z + 0.18, 1.5) }
        elseif ($name -match "bridge") { $zEnd = [Math]::Max($z - 0.12, 1.05) }
        elseif ($name -match "outro") { $zEnd = [Math]::Max($z - 0.25, 1.02) }
        elseif ($name -match "intro") { $zEnd = $z + 0.06 }
        else { $zEnd = [Math]::Min($z + 0.05, 1.45) }
        $zones += @{ start = [double]$s.start_s; end = [double]$s.end_s; z0 = $z; z1 = $zEnd }
        $z = $zEnd
    }
    # Build nested if(...) from the last zone backwards. T = on/24 (seconds).
    $expr = "1.05"
    for ($i = $zones.Count - 1; $i -ge 0; $i--) {
        $zn = $zones[$i]
        $slope = ($zn.z1 - $zn.z0) / [Math]::Max($zn.end - $zn.start, 0.001)
        $lin = ("{0}+({1})*(on/24-{2})" -f $zn.z0.ToString("0.###", [Globalization.CultureInfo]::InvariantCulture),
            $slope.ToString("0.#####", [Globalization.CultureInfo]::InvariantCulture),
            $zn.start.ToString("0.###", [Globalization.CultureInfo]::InvariantCulture))
        $expr = "if(lt(on/24,{0}),{1},{2})" -f $zn.end.ToString("0.###", [Globalization.CultureInfo]::InvariantCulture), $lin, $expr
    }
    # commas inside the expression must be escaped for the filtergraph parser
    return ($expr -replace ",", "\,")
}

function New-ContactSheet {
    param([string]$Master, [string]$Sheet)
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    & ffmpeg -y -i $Master -vf "fps=1/20,scale=480:-1,tile=3x2" -frames:v 1 $Sheet *> $null
    $ErrorActionPreference = $prevEap
}

function Escape-DrawText {
    # Escape filtergraph-special chars for drawtext text='...' (bisected:
    # textfile= renders nothing on this build; text= renders correctly).
    param([string]$Text)
    $t = $Text -replace '\\', '\\\\'
    # ASCII apostrophe breaks this build's quoted-string parser even when
    # backslash-escaped (bisected on track 10); U+2019 renders identically.
    $t = $t.Replace("'", [string][char]0x2019)
    $t = $t -replace ':', '\:'
    $t = $t -replace ',', '\,'
    $t = $t -replace ';', '\;'
    $t = $t -replace '\[', '\['
    $t = $t -replace '\]', '\]'
    return $t
}

function Get-ContentCrop {
    # Artwork ships with baked-in black pillarbox bars. Detect the real
    # content bounds with cropdetect; fall back to the full frame.
    param([string]$ArtPath)
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    $err = & ffmpeg -loop 1 -framerate 5 -i $ArtPath -vf "cropdetect=limit=24:round=2:reset=0" -frames:v 10 -f null - 2>&1 | Out-String
    $ErrorActionPreference = $prevEap
    $found = [regex]::Matches($err, "crop=(\d+:\d+:\d+:\d+)")
    if ($found.Count -gt 0) { return $found[$found.Count - 1].Groups[1].Value }
    return $null
}

function Probe-Duration {
    param([string]$Path)
    $raw = & ffprobe -v error -show_entries format=duration -of json $Path | Out-String
    return [double]((ConvertFrom-Json $raw).format.duration)
}

$audioDir = Join-Path $StagingRoot "audio"
$packetFiles = Get-ChildItem $PacketRoot -Filter "*.json" | Sort-Object Name
foreach ($pf in $packetFiles) {
    $packet = Get-Content $pf.FullName -Raw | ConvertFrom-Json
    $n = [int]$packet.track
    if ($Only.Count -gt 0 -and $n -notin $Only) { continue }

    $slug = [System.IO.Path]::GetFileNameWithoutExtension($pf.Name) -replace '^\d+-', ''
    $audio = Join-Path $audioDir ("{0:d2}-{1}.mp3" -f $n, $slug)
    $art = Join-Path $ArtworkRoot ("{0:d2}.jpg" -f $n)
    if (-not (Test-Path $audio)) { $report += @{ track = $n; status = "SKIP-NO-AUDIO" }; continue }
    if (-not (Test-Path $art)) { $report += @{ track = $n; status = "SKIP-NO-ART" }; continue }

    $out = Join-Path $OutDir ("{0:d2}-{1}.cinematic.mp4" -f $n, $slug)
    $sheet = Join-Path $OutDir ("{0:d2}-{1}.contact.png" -f $n, $slug)
    $dur = Probe-Duration $audio

    if ((Test-Path $out) -and -not $Force) {
        try {
            $od = Probe-Duration $out
            if ([Math]::Abs($od - $dur) -lt 2.0) {
                if (-not (Test-Path $sheet)) { New-ContactSheet -Master $out -Sheet $sheet }
                $report += @{ track = $n; status = "SKIP-VERIFIED"; duration = $od }
                continue
            }
        } catch { }
    }

    $work = Join-Path $OutDir (".work\{0:d2}" -f $n)
    New-Item -ItemType Directory -Force -Path $work | Out-Null

    $zExpr = Get-ZoomExpression -Sections @($packet.beat_map)
    # NOTE (bisected 2026-12-18): a drive-letter colon in fontfile breaks
    # this ffmpeg build's filter parser even escaped/quoted, and drawtext
    # without fontfile crashes in fontconfig. Relative font name + cwd=$work
    # renders cleanly. textfile= renders nothing on this build; use text=.
    Copy-Item "C:\Windows\Fonts\georgia.ttf" (Join-Path $work "georgia.ttf") -Force
    $cropDet = Get-ContentCrop -ArtPath $art
    $preCrop = if ($cropDet) { "crop=$cropDet," } else { "" }
    $titleEsc = Escape-DrawText ("Christmas 26 - {0}" -f [string]$packet.title)
    $creditEsc = Escape-DrawText "Made by Invisioned Marketing Inc."
    $vf = "${preCrop}scale=2560:1440:force_original_aspect_ratio=increase,crop=2560:1440:x=0:y='(in_h-out_h)*0.55'," +
          "zoompan=z='$zExpr':x='(iw-iw/zoom)*0.55':y='(ih-ih/zoom)*0.45':d=1:s=1920x1080:fps=24," +
          "drawtext=fontfile=georgia.ttf:text='$titleEsc':fontsize=54:fontcolor=0xD4AF37:box=1:boxcolor=black@0.55:boxborderw=12:x=(w-text_w)/2:y=h-150:enable='lt(t,8)'," +
          "drawtext=fontfile=georgia.ttf:text='$creditEsc':fontsize=24:fontcolor=0xF5F2EB:box=1:boxcolor=black@0.45:boxborderw=8:x=w-text_w-24:y=h-44," +
          "format=yuv420p,fps=24"

    Write-Host "[FORGE] track $n $($packet.title) dur=$([Math]::Round($dur,1))s -> $out"
    $fflog = Join-Path $work "ffmpeg.log"
    # PS 5.1 + EAP Stop turns native stderr progress into a terminating
    # NativeCommandError; run ffmpeg under Continue and check $LASTEXITCODE.
    $prevEap = $ErrorActionPreference
    $ErrorActionPreference = "Continue"
    Push-Location $work
    & ffmpeg -y -loop 1 -framerate 24 -i $art -i $audio -map 0:v:0 -map 1:a:0 -filter_threads 2 -vf $vf `
        -c:v libx264 -preset $Preset -crf $Crf -profile:v high -level 4.1 -x264-params "lookahead-threads=1:sync-lookahead=0" -threads $Threads `
        -af "loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 128k -ar 48000 `
        -movflags +faststart -shortest $out *> $fflog
    $ffCode = $LASTEXITCODE
    Pop-Location
    $ErrorActionPreference = $prevEap
    if ($ffCode -ne 0) {
        Get-Content $fflog -Tail 15 | Write-Host
        $report += @{ track = $n; status = "FAIL-FFMPEG-$LASTEXITCODE" }
        continue
    }

    $od = Probe-Duration $out
    New-ContactSheet -Master $out -Sheet $sheet
    $report += @{ track = $n; title = [string]$packet.title; status = "OK"; duration = $od; expected = $dur; contactSheet = $sheet }
    Write-Host "[OK] track $n master $od s (audio $dur s) sheet=$sheet"
}

$report | ConvertTo-Json -Depth 4 | Set-Content -Path (Join-Path $OutDir "forge-report.json") -Encoding utf8
$report | Format-Table -AutoSize | Out-String
