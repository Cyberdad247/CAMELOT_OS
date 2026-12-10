#!/usr/bin/env bash
# Deploy Excalibur Global Sovereign PWA to VPS Hermes Prime (camelot-host / 100.110.180.18)
set -euo pipefail

VPS_ALIAS="${1:-vps-camelot-hub}"
APP_DIR="apps/excalibur-cmd-1"
REMOTE_DIR="/opt/camelot-excalibur-pwa"
SERVICE="excalibur-global-pwa"
PORT="3010"

echo "[1/5] Building Excalibur Global PWA bundle locally..."
npm --prefix "$APP_DIR" run build

# Guard: the production install omits devDependencies, so a top-level require of one
# (e.g. vite) would crash-loop the remote service instead of failing here.
for dep in vite; do
  if grep -q "require(\"${dep}\")" "$APP_DIR/dist/server.cjs"; then
    echo "ERROR: dist/server.cjs hard-requires '${dep}', a devDependency that --omit=dev never installs." >&2
    echo "       Import it lazily inside the dev-only branch of server.ts (see 233c972f)." >&2
    exit 1
  fi
done

echo "[2/5] Syncing dist/ + package.json + unit to $VPS_ALIAS:$REMOTE_DIR..."
ssh "$VPS_ALIAS" "mkdir -p $REMOTE_DIR"
scp -r "$APP_DIR/dist" "$APP_DIR/package.json" "$VPS_ALIAS:$REMOTE_DIR/"
scp deploy/vps/excalibur-global-pwa.service "$VPS_ALIAS:/etc/systemd/system/${SERVICE}.service"

echo "[3/5] Installing production deps and restarting $SERVICE (MemoryMax=512M)..."
# `enable --now` is a no-op on an already-running unit, which silently leaves stale
# code serving. Always restart so the freshly synced bundle is what answers.
ssh "$VPS_ALIAS" "cd $REMOTE_DIR && npm install --omit=dev --legacy-peer-deps --no-audit --no-fund && systemctl daemon-reload && systemctl enable ${SERVICE}.service >/dev/null 2>&1; systemctl restart ${SERVICE}.service"

echo "[4/5] Ensuring Tailscale Serve :$PORT -> 127.0.0.1:$PORT (idempotent)..."
ssh "$VPS_ALIAS" "
  status=\$(tailscale serve status 2>/dev/null || true)
  if printf '%s' \"\$status\" | grep -q 'https://[^ ]*:$PORT' && \
     printf '%s' \"\$status\" | grep -q 'proxy http://127.0.0.1:$PORT'; then
    echo '      already configured; leaving serve config untouched'
  else
    tailscale serve --bg --https=$PORT http://127.0.0.1:$PORT
  fi
"

echo "[5/5] Verifying the live surface..."
ssh "$VPS_ALIAS" "
  for _ in \$(seq 1 20); do
    curl -sf -o /dev/null http://127.0.0.1:$PORT/api/health && break
    sleep 1
  done
  if ! curl -sf -o /dev/null http://127.0.0.1:$PORT/api/health; then
    echo 'ERROR: service is not answering /api/health' >&2
    systemctl --no-pager status ${SERVICE}.service | tail -15 >&2
    journalctl -u ${SERVICE}.service -n 30 --no-pager >&2
    exit 1
  fi
  echo \"      health   : \$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$PORT/api/health)\"
  echo \"      root     : \$(curl -s -o /dev/null -w '%{http_code} -> %{redirect_url}' http://127.0.0.1:$PORT/)\"
  echo \"      /v2/     : \$(curl -s -o /dev/null -w '%{http_code}' http://127.0.0.1:$PORT/v2/)\"
  echo \"      fabric   : \$(curl -s -o /dev/null -w '%{http_code} %{content_type}' http://127.0.0.1:$PORT/api/fabric/status)\"
  echo \"      active   : \$(systemctl is-active ${SERVICE}.service) pid \$(systemctl show ${SERVICE}.service -p MainPID --value)\"
"
echo "LIVE: https://camelot-host.tailcd0c29.ts.net:$PORT"
