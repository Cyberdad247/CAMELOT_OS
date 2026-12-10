#!/data/data/com.termux/files/usr/bin/bash
# ==============================================================================
# Sovereign S26 Ultra — Termux Direct SSH, Localhost Sidecar (:8765) & Boot Hook
# ==============================================================================
set -euo pipefail

echo "=================================================================="
echo "📱 CAMELOT S26 ULTRA — HYBRID PWA + TERMUX SPINE BOOTSTRAP"
echo "=================================================================="

# 1. Termux wake-lock so sshd & local sidecar survive screen-off
if command -v termux-wake-lock &>/dev/null; then
    termux-wake-lock
    echo "  [OK] Termux wake-lock active"
fi

# 2. Ensure OpenSSH and Python are installed
if ! command -v sshd &>/dev/null; then
    echo "  [INSTALL] Installing openssh via pkg..."
    pkg update -y && pkg install -y openssh
fi
if ! command -v python3 &>/dev/null; then
    echo "  [INSTALL] Installing python via pkg..."
    pkg install -y python
fi

mkdir -p "$HOME/.ssh" "$HOME/.camelot/excalibur/queue" "$HOME/.camelot/logs" "$HOME/.termux/boot"
chmod 700 "$HOME/.ssh"

# 3. Authorize Cybertronia public key in ~/.ssh/authorized_keys
CYBERTRONIA_PUBKEY="${CYBERTRONIA_PUBKEY:-ssh-ed25519 AAAAC3NzaC1lZDI1NTE5AAAAIC76uAFxEy5kLDdyy8/pFyTLy2M9Xm1cteeloh3/klwG Vizion711@gmail.com}"
AUTH_KEYS="$HOME/.ssh/authorized_keys"
touch "$AUTH_KEYS"
chmod 600 "$AUTH_KEYS"
if ! grep -Fq "$CYBERTRONIA_PUBKEY" "$AUTH_KEYS"; then
    printf '%s\n' "$CYBERTRONIA_PUBKEY" >> "$AUTH_KEYS"
    echo "  [OK] Authorized Cybertronia ed25519 key in ~/.ssh/authorized_keys"
else
    echo "  [OK] Cybertronia ed25519 key already authorized"
fi

if pgrep -x sshd >/dev/null 2>&1; then
    echo "  [OK] Termux sshd already running on :8022 (user=$(whoami))"
else
    sshd
    echo "  [OK] Termux sshd started on :8022 (user=$(whoami))"
fi

# 4. Install & launch CORS-locked Termux Local Sidecar on 127.0.0.1:8765
SIDECAR_PY="$HOME/.camelot/s26_local_sidecar.py"
cat > "$SIDECAR_PY" <<'PYEOF'
#!/usr/bin/env python3
import json, os, shutil, subprocess
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer

ALLOWED_ORIGINS = {
    "https://excalibur-s26-orb.vercel.app",
    "https://cybertronia.tailcd0c29.ts.net:3010",
    "http://127.0.0.1:3010",
}

def _battery():
    if shutil.which("termux-battery-status"):
        try:
            r = subprocess.run(["termux-battery-status"], capture_output=True, text=True, timeout=3)
            if r.returncode == 0 and r.stdout.strip():
                return json.loads(r.stdout)
        except Exception:
            pass
    return {"available": False}

class SidecarHandler(BaseHTTPRequestHandler):
    def _cors(self):
        origin = (self.headers.get("Origin") or "").strip()
        if origin in ALLOWED_ORIGINS:
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
            self.send_header("Access-Control-Allow-Methods", "GET, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Camelot-Lease-ID")

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if self.path not in ("/health", "/telemetry"):
            self.send_response(404)
            self.end_headers()
            return
        payload = {
            "status": "ok",
            "service": "s26-termux-sidecar",
            "port": 8765,
            "sshd_port": 8022,
            "user": os.environ.get("USER", "termux"),
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        }
        if self.path == "/telemetry":
            payload["battery"] = _battery()
        body = json.dumps(payload).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self._cors()
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, fmt, *args):
        pass

if __name__ == "__main__":
    import threading, time, urllib.request
    def _heartbeat_loop():
        hub_url = os.environ.get("CAMELOT_HUB_OUTBOX_URL", "http://100.110.180.18:8095/api/v1/outbox/ingest")
        token = os.environ.get("CAMELOT_HUB_TOKEN", "").strip()
        while True:
            if token:
                try:
                    ev = json.dumps({
                        "kind": "s26_heartbeat",
                        "node": "vashawns-s26-ultra",
                        "battery": _battery(),
                        "ts": datetime.now(timezone.utc).isoformat(),
                    }).encode("utf-8")
                    req = urllib.request.Request(
                        hub_url, data=ev, method="POST",
                        headers={"Content-Type": "application/json", "x-camelot-token": token},
                    )
                    urllib.request.urlopen(req, timeout=4).close()
                except Exception:
                    pass
            time.sleep(60)
    threading.Thread(target=_heartbeat_loop, daemon=True).start()
    HTTPServer(("127.0.0.1", 8765), SidecarHandler).serve_forever()
PYEOF
chmod 700 "$SIDECAR_PY"

if pgrep -f "s26_local_sidecar.py" >/dev/null 2>&1; then
    echo "  [OK] Termux Local Sidecar already running on 127.0.0.1:8765"
else
    nohup python3 "$SIDECAR_PY" >> "$HOME/.camelot/logs/sidecar.log" 2>&1 &
    echo "  [OK] Termux Local Sidecar started on 127.0.0.1:8765 (CORS-locked)"
fi

# 5. Install Termux:Boot auto-start hook (~/.termux/boot/start-camelot-s26.sh)
BOOT_HOOK="$HOME/.termux/boot/start-camelot-s26.sh"
cat > "$BOOT_HOOK" <<'BOOTEOF'
#!/data/data/com.termux/files/usr/bin/bash
termux-wake-lock 2>/dev/null || true
pgrep -x sshd >/dev/null 2>&1 || sshd
pgrep -f "s26_local_sidecar.py" >/dev/null 2>&1 || nohup python3 "$HOME/.camelot/s26_local_sidecar.py" >> "$HOME/.camelot/logs/sidecar.log" 2>&1 &
BOOTEOF
chmod 700 "$BOOT_HOOK"
echo "  [OK] Installed Termux:Boot hook at $BOOT_HOOK"

# 6. Verify Tailscale mesh reachability to Cybertronia Excalibur CMD & VPS Hub
if command -v curl &>/dev/null; then
    if curl -sk --max-time 3 https://cybertronia.tailcd0c29.ts.net:3010/hybrid >/dev/null 2>&1; then
        echo "  [OK] Excalibur Hybrid PWA reachable: https://cybertronia.tailcd0c29.ts.net:3010/hybrid"
    else
        echo "  [WARN] Excalibur Hybrid PWA not reachable at https://cybertronia.tailcd0c29.ts.net:3010/hybrid"
    fi
fi

if command -v tailscale &>/dev/null; then
    echo "  [OK] Tailscale detected on S26"
    tailscale ping -c 1 100.110.180.18 || echo "  [WARN] VPS Hub unreachable"
fi

echo "=================================================================="
echo "⚔️ S26 ULTRA HYBRID SPINE READY"
echo "   Direct SSH    : ssh s26-termux (100.106.246.126:8022, user=$(whoami))"
echo "   Local Sidecar : http://127.0.0.1:8765/health (CORS-locked)"
echo "   Hybrid PWA    : https://cybertronia.tailcd0c29.ts.net:3010/hybrid"
echo "=================================================================="
