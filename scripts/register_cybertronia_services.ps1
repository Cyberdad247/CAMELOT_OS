# SPDX-License-Identifier: MIT
<#
.SYNOPSIS
  Camelot-OS Production Service Supervisor for Cybertronia (Windows Scheduled Tasks).
  Enforces Global Law 3 (<= 4 GB Node RAM Cap) with explicit NODE_OPTIONS & GOMEMLIMIT caps.
.EXAMPLE
  .\scripts\register_cybertronia_services.ps1 -CheckOnly
  .\scripts\register_cybertronia_services.ps1 -Install
  .\scripts\register_cybertronia_services.ps1 -Uninstall
#>

[CmdletBinding()]
param(
    [switch]$Install,
    [switch]$Uninstall,
    [switch]$CheckOnly
)

$ErrorActionPreference = "Stop"
$RepoRoot = (Resolve-Path (Join-Path $PSScriptRoot "..")).Path
$PythonExe = Join-Path $RepoRoot ".venv\Scripts\python.exe"
$NodeExe = (Get-Command node -ErrorAction SilentlyContinue).Source
if (-not $NodeExe) { $NodeExe = "node.exe" }

$Services = @(
    @{
        Name        = "CamelotOS-ExcaliburCMD-3010"
        Description = "Excalibur Command Center (:3010) with 512MB V8 heap cap"
        Executable  = "powershell.exe"
        Arguments   = "-NoProfile -WindowStyle Hidden -Command `"$env:NODE_ENV='production'; $env:PORT='3010'; $env:EXCALIBUR_CMD_PORT='3010'; $env:NODE_OPTIONS='--max-old-space-size=512'; Set-Location '$RepoRoot\apps\excalibur-cmd-1'; & '$NodeExe' dist\server.cjs`""
        TriggerType = "AtLogOn"
    },
    @{
        Name        = "CamelotOS-Cybertronia-ReforgeSync"
        Description = "Cybertronia <-> KVM563 VPS Hub Reforge Sync Daemon (15m interval)"
        Executable  = "powershell.exe"
        Arguments   = "-NoProfile -WindowStyle Hidden -Command `"$env:GOMAXPROCS='2'; $env:GOMEMLIMIT='384MiB'; Set-Location '$RepoRoot'; & '$PythonExe' control_plane\infra\cybertronia_reforge_sync.py --daemon --interval 900`""
        TriggerType = "AtLogOn"
    },
    @{
        Name        = "CamelotOS-StabilityHarness-6h"
        Description = "Camelot-OS 6-Hour Continuous Stability Verification Harness"
        Executable  = "powershell.exe"
        Arguments   = "-NoProfile -WindowStyle Hidden -Command `"Set-Location '$RepoRoot'; & '$PythonExe' scripts\verify_continuous_stability.py`""
        TriggerType = "Every6Hours"
    }
)

if ($Uninstall) {
    foreach ($svc in $Services) {
        if (Get-ScheduledTask -TaskName $svc.Name -ErrorAction SilentlyContinue) {
            Unregister-ScheduledTask -TaskName $svc.Name -Confirm:$false
            Write-Output "REMOVED: $($svc.Name)"
        } else {
            Write-Output "ABSENT:  $($svc.Name)"
        }
    }
    exit 0
}

if ($Install) {
    foreach ($svc in $Services) {
        $action = New-ScheduledTaskAction -Execute $svc.Executable -Argument $svc.Arguments -WorkingDirectory $RepoRoot
        if ($svc.TriggerType -eq "Every6Hours") {
            $trigger = New-ScheduledTaskTrigger -Once -At (Get-Date).AddMinutes(5) -RepetitionInterval (New-TimeSpan -Hours 6)
        } else {
            $trigger = New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME
        }
        $settings = New-ScheduledTaskSettingsSet -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -RestartCount 3 -RestartInterval (New-TimeSpan -Minutes 2) -ExecutionTimeLimit (New-TimeSpan -Hours 0)
        Register-ScheduledTask -TaskName $svc.Name -Action $action -Trigger $trigger -Settings $settings -Description $svc.Description -Force | Out-Null
        Write-Output "REGISTERED: $($svc.Name) ($($svc.TriggerType))"
    }
    exit 0
}

# Default / -CheckOnly: report registration & binary readiness without mutating OS tasks
$report = foreach ($svc in $Services) {
    $existing = Get-ScheduledTask -TaskName $svc.Name -ErrorAction SilentlyContinue
    [PSCustomObject]@{
        TaskName   = $svc.Name
        Trigger    = $svc.TriggerType
        Registered = [bool]$existing
        State      = if ($existing) { [string]$existing.State } else { "NOT_REGISTERED" }
    }
}
$report | Format-Table -AutoSize
if (-not (Test-Path $PythonExe)) { Write-Error "Missing Python venv: $PythonExe"; exit 1 }
if (-not (Test-Path (Join-Path $RepoRoot "apps\excalibur-cmd-1\dist\server.cjs"))) { Write-Error "Missing Excalibur bundle dist\server.cjs"; exit 1 }
Write-Output "Supervisor preflight OK (RepoRoot=$RepoRoot, Global Law 3 caps configured)."
