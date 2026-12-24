#!/usr/bin/env sh
# SPDX-License-Identifier: MIT
# Camelot-OS Universal Install, Build & Deploy Wrapper (Linux / macOS POSIX sh)
# Usage: ./install.sh [preflight|install|build|verify|deploy|all] [--profile cybertronia|vps-hub|edge] [--dry-run] [--apply-tailscale]

set -eu

if ! command -v node >/dev/null 2>&1; then
  echo "Error: Node.js >= 20 is required. Install from https://nodejs.org/ and re-run." >&2
  exit 1
fi

CMD="${1:-all}"
if [ "$#" -gt 0 ]; then
  shift
fi

exec node "$(dirname "$0")/scripts/camelot-deploy.mjs" "$CMD" "$@"
