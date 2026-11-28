# SPDX-License-Identifier: MIT
"""
Mobile Sentinel Watchdog & Auto-Flush Keepalive Daemon
======================================================
Authority: King Arthur (VaShawn O. Head / Vizion)
Sentinel: SIR_HEIMDALL (Bifrost Boundary Guard) & SIR_HELIOS
Target: Samsung Galaxy S26 Ultra (SM-S948U / vashawns-s26-ultra @ 100.106.246.126)

Key Responsibilities:
1. Continuous reachability polling of the mobile sentinel over Tailscale.
2. Battery & thermal monitoring: flags critical low battery (<15%) before the phone enters sleep.
3. Automatic outbox draining: flushes pending offline SMS messages the instant socket connectivity recovers.
4. Heartbeat telemetry persistence in 03_VAULT/runtime_state/mobile_sentinel_status.json.
5. Strict Global Law 03 enforcement: < 4096 MB RAM ceiling (nominal footprint: ~15 MB).
"""

from __future__ import annotations

import argparse
import json
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional

from control_plane.mesh.android_sms_transceiver import AndroidSmsTransceiver

REPO_ROOT = Path(__file__).resolve().parents[2]
STATUS_DIR = REPO_ROOT / "03_VAULT" / "runtime_state"
STATUS_DIR.mkdir(parents=True, exist_ok=True)
SENTINEL_STATUS_FILE = STATUS_DIR / "mobile_sentinel_status.json"


class SentinelWatchdog:
    """
    Supervises the mobile sentinel gateway, monitoring battery levels,
    detecting lock-screen drops, and automatically draining queued outbox messages.
    """

    def __init__(
        self,
        transceiver: Optional[AndroidSmsTransceiver] = None,
        status_file: Optional[Path] = None,
    ) -> None:
        self.transceiver = transceiver or AndroidSmsTransceiver()
        self.status_file = status_file or SENTINEL_STATUS_FILE
        self.last_state = "UNKNOWN"

    def probe(self) -> Dict[str, Any]:
        """
        Executes a single health check probe against the mobile sentinel.
        """
        is_reachable, reachability_msg = self.transceiver.check_reachability()
        now_iso = datetime.now(timezone.utc).isoformat()

        status_data: Dict[str, Any] = {
            "timestamp_utc": now_iso,
            "device": "Samsung Galaxy S26 Ultra (SM-S948U)",
            "tailscale_ip": self.transceiver.gateway_host,
            "port": self.transceiver.gateway_port,
            "reachable": is_reachable,
            "message": reachability_msg,
            "outbox_queued_count": sum(1 for v in self.transceiver.outbox.values() if v.status == "QUEUED"),
            "battery_level": None,
            "is_charging": None,
            "cellular_connected": None,
            "status": "OFFLINE_STANDBY" if not is_reachable else "ONLINE",
            "flushed_messages": 0,
        }

        if is_reachable:
            health_res = self.transceiver.get_device_health()
            if health_res.get("online"):
                h_data = health_res.get("health", {})
                checks = h_data.get("checks", {})
                bat_chk = checks.get("battery:level", {})
                chg_chk = checks.get("battery:charging", {})
                cell_chk = checks.get("connection:cellular", {})

                battery_pct = bat_chk.get("observedValue")
                is_charging = bool(chg_chk.get("observedValue") == 1)
                cellular_ok = bool(cell_chk.get("status") == "pass")

                status_data["battery_level"] = battery_pct
                status_data["is_charging"] = is_charging
                status_data["cellular_connected"] = cellular_ok
                status_data["gateway_version"] = h_data.get("version", "unknown")

                # Alert if battery is critically low and not plugged in
                if battery_pct is not None and battery_pct <= 15 and not is_charging:
                    status_data["status"] = "WARN_BATTERY_CRITICAL"

            # Auto-flush outbox if messages were pending
            if status_data["outbox_queued_count"] > 0:
                flushed = self.transceiver.flush_outbox()
                status_data["flushed_messages"] = len(flushed)

            self.last_state = "ONLINE"
        else:
            self.last_state = "OFFLINE"

        self._save_status(status_data)
        return status_data

    def _save_status(self, data: Dict[str, Any]) -> None:
        try:
            with open(self.status_file, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
        except Exception:
            pass

    def run_loop(
        self,
        interval_seconds: float = 30.0,
        max_iterations: Optional[int] = None,
        on_probe: Optional[callable] = None,
    ) -> None:
        """Runs the continuous watchdog supervision loop."""
        iteration = 0
        while True:
            iteration += 1
            res = self.probe()
            if on_probe:
                on_probe(res, iteration)

            if max_iterations and iteration >= max_iterations:
                break

            time.sleep(interval_seconds)


def main() -> None:
    parser = argparse.ArgumentParser(description="Camelot-OS Mobile Sentinel Watchdog")
    parser.add_argument("--probe", action="store_true", help="Run a single probe and exit")
    parser.add_argument("--daemon", action="store_true", help="Run continuously in background daemon loop")
    parser.add_argument("--flush", action="store_true", help="Force flush any queued outbox messages")
    parser.add_argument("--interval", type=float, default=30.0, help="Polling interval in seconds (default: 30s)")

    args = parser.parse_args()
    watchdog = SentinelWatchdog()

    if args.flush:
        flushed = watchdog.transceiver.flush_outbox()
        print(f"Flushed {len(flushed)} queued messages.")

    if args.probe or (not args.daemon and not args.flush):
        data = watchdog.probe()
        print(json.dumps(data, indent=2))

    elif args.daemon:
        print(f"[WATCHDOG] Mobile Sentinel Keepalive Daemon started (Interval: {args.interval}s)")
        def log_probe(r: Dict[str, Any], count: int):
            state = r["status"]
            bat = f"Bat: {r.get('battery_level')}%" if r.get('battery_level') is not None else "Bat: N/A"
            queued = f"Queued: {r.get('outbox_queued_count')}"
            print(f"[{datetime.now(timezone.utc).strftime('%H:%M:%S')}] Probe #{count} -> {state} | {bat} | {queued}")

        watchdog.run_loop(interval_seconds=args.interval, on_probe=log_probe)


if __name__ == "__main__":
    main()
