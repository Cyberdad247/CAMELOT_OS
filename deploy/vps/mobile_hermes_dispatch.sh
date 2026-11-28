#!/usr/bin/env bash
# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Camelot-OS: Excalibur Mobile Hermes Dispatcher (Samsung S26 / Termux aarch64)
# Connects edge intents to the VPS Hub Hermes Bridge (:8095) over Tailscale Bifrost Dark Mesh

set -euo pipefail

# Default to Camelot Hub KVM563 Tailscale IP (100.110.180.18) or fallback to public IP (162.35.107.134)
BIFROST_HOST="${BIFROST_HOST:-100.110.180.18}"
BIFROST_PORT="${BIFROST_PORT:-8095}"
BIFROST_TOKEN="${BIFROST_AUTH_TOKEN:-CAMELOT_BIFROST_SECURE_TOKEN_SLAB_VAL}"

case "${1:-}" in
  --status|-s)
    echo "🔍 Querying Hermes Bridge status on ${BIFROST_HOST}:${BIFROST_PORT}..."
    curl -sS "http://${BIFROST_HOST}:${BIFROST_PORT}/v1/hermes/status" \
      -H "Authorization: Bearer ${BIFROST_TOKEN}" \
      -H "Content-Type: application/json"
    echo ""
    exit 0
    ;;
  --trim|-t)
    echo "🧹 Triggering Scarcity Memory Trim on ${BIFROST_HOST}:${BIFROST_PORT}..."
    curl -sS -X POST "http://${BIFROST_HOST}:${BIFROST_PORT}/v1/hermes/trim" \
      -H "Authorization: Bearer ${BIFROST_TOKEN}" \
      -H "Content-Type: application/json"
    echo ""
    exit 0
    ;;
  --help|-h|"")
    echo "=========================================================================="
    echo "⚔️  CAMELOT-OS EXCALIBUR MOBILE HERMES DISPATCH (S26 / Termux aarch64)"
    echo "=========================================================================="
    echo "Usage: hermes-dispatch \"<intent_vector>\" [action_target]"
    echo "       hermes-dispatch --status"
    echo "       hermes-dispatch --trim"
    echo ""
    echo "Examples:"
    echo "  hermes-dispatch \"//STATUS check system health\""
    echo "  hermes-dispatch \"//SCAN memory allocation\" scarcity"
    echo "  hermes-dispatch --status"
    echo "=========================================================================="
    exit 0
    ;;
esac

INTENT="$1"
TARGET="${2:-general}"

PAYLOAD=$(cat <<EOF
{
  "client_id": "vashawns-s26-ultra",
  "intent_vector": "$INTENT",
  "action_target": "$TARGET",
  "parameters": {
    "device": "Samsung_S26_Ultra",
    "runtime": "Termux_aarch64",
    "transport": "Tailscale_Bifrost_mTLS"
  }
}
EOF
)

echo "🚀 Dispatching intent to VPS Hermes Core [${BIFROST_HOST}:${BIFROST_PORT}]..."
curl -sS -X POST "http://${BIFROST_HOST}:${BIFROST_PORT}/v1/hermes/dispatch" \
  -H "Authorization: Bearer ${BIFROST_TOKEN}" \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD"
echo ""
