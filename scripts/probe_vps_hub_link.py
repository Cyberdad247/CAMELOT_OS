#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""Read-only TCP/HTTP probe of the Camelot-OS VPS Hub link.

Probes HUB_TAILSCALE_IP ports 3001 (Bifrost), 8095 (Mesh Bridge), 80 (nginx),
22 (SSH), and the public IP port 80. Prints a JSON report and records it to
03_VAULT/runtime_state/cybertronia_thin_node_probe.json for the entiremap.
"""

import json
import socket
import sys
from datetime import datetime, timezone
from pathlib import Path
from urllib.request import urlopen

REPO_ROOT = Path(__file__).resolve().parents[1]
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from control_plane.infra.mesh_topology import (  # noqa: E402
    HUB_PUBLIC_IP,
    HUB_TAILSCALE_IP,
)


def tcp_probe(host: str, port: int, timeout: float = 2.0) -> bool:
    try:
        with socket.create_connection((host, port), timeout=timeout):
            return True
    except OSError:
        return False


def http_status(url: str, timeout: float = 4.0):
    try:
        with urlopen(url, timeout=timeout) as resp:  # noqa: S310
            return int(resp.status)
    except Exception:
        return None


def main() -> int:
    targets = [
        (f"{HUB_TAILSCALE_IP}", 3001, "bifrost_gateway"),
        (f"{HUB_TAILSCALE_IP}", 8095, "vps_mobile_mesh_bridge"),
        (f"{HUB_TAILSCALE_IP}", 80, "hub_http"),
        (f"{HUB_TAILSCALE_IP}", 22, "hub_ssh"),
        (f"{HUB_PUBLIC_IP}", 80, "public_worldtree_http"),
        (f"{HUB_PUBLIC_IP}", 22, "public_ssh"),
    ]
    ports = {}
    for host, port, name in targets:
        ports[f"{name} ({host}:{port})"] = "OPEN" if tcp_probe(host, port) else "CLOSED"

    report = {
        "probe_time_utc": datetime.now(timezone.utc).isoformat(),
        "hub_tailscale_ip": HUB_TAILSCALE_IP,
        "hub_public_ip": HUB_PUBLIC_IP,
        "tcp": ports,
        "http_status": {
            f"http://{HUB_PUBLIC_IP}/": http_status(f"http://{HUB_PUBLIC_IP}/"),
            f"http://{HUB_TAILSCALE_IP}:3001/health": http_status(
                f"http://{HUB_TAILSCALE_IP}:3001/health"
            ),
        },
        "sync_state": (
            "SYNCED"
            if ports.get(f"vps_mobile_mesh_bridge ({HUB_TAILSCALE_IP}:8095)") == "OPEN"
            else "ISLAND_MODE"
        ),
    }
    state_path = (
        REPO_ROOT / "03_VAULT" / "runtime_state" / "cybertronia_thin_node_probe.json"
    )
    try:
        state_path.parent.mkdir(parents=True, exist_ok=True)
        state_path.write_text(json.dumps(report, indent=2), encoding="utf-8")
    except OSError as exc:
        print(f"[WARN] could not record probe state: {exc}", file=sys.stderr)

    print(json.dumps(report, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
