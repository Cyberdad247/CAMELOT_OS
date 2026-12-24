# SPDX-License-Identifier: MIT
# Camelot-OS Universal Install, Build & Deploy Wrapper (Windows PowerShell)
# Usage: .\install.ps1 [preflight|install|build|verify|deploy|all] [-Profile cybertronia|vps-hub|edge] [-DryRun] [-ApplyTailscale]

param(
  [ValidateSet('preflight', 'install', 'build', 'verify', 'deploy', 'all')]
  [string]$Command = 'all',
  [ValidateSet('cybertronia', 'vps-hub', 'edge')]
  [string]$Profile = 'cybertronia',
  [switch]$DryRun,
  [switch]$ApplyTailscale
)

$ErrorActionPreference = 'Stop'
$nodeCmd = Get-Command node -ErrorAction SilentlyContinue
if (-not $nodeCmd) {
  Write-Error 'Node.js >= 20 is required. Install from https://nodejs.org/ and re-run.'
  exit 1
}

$argsList = @('scripts/camelot-deploy.mjs', $Command, '--profile', $Profile)
if ($DryRun) { $argsList += '--dry-run' }
if ($ApplyTailscale) { $argsList += '--apply-tailscale' }

& node @argsList
exit $LASTEXITCODE
