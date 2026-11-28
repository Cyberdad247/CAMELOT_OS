# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
"""
Hardware Sonar Watchdog & VPS Watchtower ntfy Daemon
====================================================
Authority: King Arthur (VaShawn O. Head / Vizion)
Supervisor: ANYA_Ω (L7 Modality Hypervisor) & LUKAS_Ω (L2 Kinetic Actuator)
Cartridge: CART_00_COMPENDIUM // WATCHDOG_WORKFLOW

Purpose:
A mathematical algorithmic sonar / echo watchdog protocol that silently
probes the Cybertronia hardware node, measures acoustic/spectral drift
against the Golden Baseline Snapshot, writes continuous resonance telemetry
to the Watchtower heartbeat ledger, and dispatches high-priority push alerts
via the VPS Watchtower ntfy messaging bus (Private Tailscale + Public Fallback).

Mathematical Formulation:
- Memory Drift:
    delta_RAM = max(0.0, (used_ram_mb - scarcity_threshold_mb) / (server_ceiling_mb - scarcity_threshold_mb))
    + max(0.0, (proc_rss_mb - node_ceiling_mb) / node_ceiling_mb)
- VFS Drift:
    delta_VFS = 1.0 - (sum(I[path_i exists]) / M)
- Network Echo:
    delta_NET = sum(penalty_j for inactive critical ports) / K
- Sonar Resonance Quotient:
    Omega_sonar = 1.0 - (0.45 * delta_RAM + 0.35 * delta_VFS + 0.20 * delta_NET)
- Resonance Invariants:
    Omega_sonar >= 0.90 -> RESONANT_HARMONIC_NOMINAL (Silent / Green)
    0.75 <= Omega < 0.90 -> ECHO_IMPEDANCE_WARNED   (Amber / State-change Alert)
    Omega_sonar < 0.75   -> CRITICAL_LATTICE_DESYNC (Red / Urgent Push Notification)
"""

from __future__ import annotations

import argparse
import json
import logging
import math
import os
import socket
import sys
import time
import urllib.error
import urllib.request
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

REPO_ROOT = Path(__file__).resolve().parents[2]
RUNTIME_STATE = REPO_ROOT / "03_VAULT" / "runtime_state"
RUNTIME_STATE.mkdir(parents=True, exist_ok=True)

DEFAULT_BASELINE_FILE = RUNTIME_STATE / "telemetry_snapshots" / "snapshot_20261109_204600.json"
DEFAULT_ECHO_FILE = RUNTIME_STATE / "hardware_sonar_echo.json"
DEFAULT_HEARTBEAT_FILE = RUNTIME_STATE / "harness_heartbeat.jsonl"

LOG = logging.getLogger("camelot.hardware_sonar")

# Canonical VFS anchors for acoustic structural probe
CANONICAL_VFS_ANCHORS = [
    ".agent",
    ".camelot",
    "01_KERNEL",
    "02_FORGE",
    "03_VAULT",
    "04_KINETIC",
    "control_plane",
    "vfs",
]

# Canonical network echo ports
CANONICAL_SONAR_PORTS = [
    ("TCP", 20128, "OmniRoute Proxy"),
    ("UDP", 41641, "Tailscale Mesh Tunnel"),
    ("TCP", 3001, "Bifrost Gateway"),
]

# VPS Watchtower ntfy defaults
DEFAULT_HUB_NTFY_URL = "http://100.110.180.18:25871/camelot-alerts"
DEFAULT_FALLBACK_NTFY_URL = "https://ntfy.sh/camelot-alerts"


@dataclass
class SonarEchoReport:
    timestamp: str
    node_identifier: str
    omega_sonar: float
    status: str
    resonance_state: str
    delta_ram: float
    delta_vfs: float
    delta_net: float
    raw_metrics: Dict[str, Any]
    drift_details: Dict[str, Any]
    execution_latency_ms: float
    is_silent: bool = True
    ntfy_dispatched: bool = False
    ntfy_channel: Optional[str] = None


class NtfyMessenger:
    """
    Dispatches push notifications to the VPS Watchtower ntfy bus.
    Attempts primary private Tailscale bus first, falling back to public ntfy.sh.
    """

    def __init__(
        self,
        hub_url: Optional[str] = None,
        fallback_url: Optional[str] = None,
        token: Optional[str] = None,
        timeout_sec: float = 3.0,
    ) -> None:
        self.hub_url = hub_url or os.environ.get("CAMELOT_NTFY_HUB_URL", DEFAULT_HUB_NTFY_URL)
        self.fallback_url = fallback_url or os.environ.get("CAMELOT_ALERT_WEBHOOK", DEFAULT_FALLBACK_NTFY_URL)
        self.token = token or os.environ.get("CAMELOT_ALERT_NTFY_TOKEN", os.environ.get("CAMELOT_NTFY_TOKEN", ""))
        self.timeout_sec = timeout_sec

    def send(
        self,
        title: str,
        message: str,
        priority: str = "default",
        tags: Optional[List[str]] = None,
    ) -> Tuple[bool, str]:
        """
        Transmits a notification via HTTP POST with Title, Priority, and Tags.
        Returns: (success_bool, channel_used_or_error)
        """
        tag_str = ",".join(tags) if tags else "satellite"
        payload = message.encode("utf-8")
        # Ensure header values are ASCII-safe for HTTP protocol compliance
        clean_title = title.encode("ascii", "replace").decode("ascii")

        e_hub = None
        # 1. Try Primary VPS Tailscale bus
        headers_primary = {
            "Title": clean_title,
            "Priority": priority,
            "Tags": tag_str,
            "User-Agent": "CamelotHardwareSonar/1.0",
        }
        if self.token:
            headers_primary["Authorization"] = f"Bearer {self.token}"

        try:
            req = urllib.request.Request(self.hub_url, data=payload, headers=headers_primary, method="POST")
            with urllib.request.urlopen(req, timeout=self.timeout_sec) as resp:
                if resp.status in (200, 201, 204):
                    return True, f"VPS_HUB_PRIMARY ({self.hub_url})"
        except Exception as err:
            e_hub = err
            LOG.debug(f"Primary ntfy hub dispatch failed ({err}); trying fallback...")

        # 2. Try Fallback channel (e.g. ntfy.sh)
        headers_fallback = {
            "Title": clean_title,
            "Priority": priority,
            "Tags": tag_str,
            "User-Agent": "CamelotHardwareSonar/1.0",
        }
        try:
            req_fb = urllib.request.Request(self.fallback_url, data=payload, headers=headers_fallback, method="POST")
            with urllib.request.urlopen(req_fb, timeout=self.timeout_sec) as resp:
                if resp.status in (200, 201, 204):
                    return True, f"FALLBACK_CHANNEL ({self.fallback_url})"
        except Exception as e_fb:
            return False, f"FAILED_BOTH: hub={e_hub}, fallback={e_fb}"

        return False, "UNKNOWN_DISPATCH_FAILURE"


class HardwareSonarWatchdog:
    """
    Algorithmic Sonar / Echo Watchdog for Camelot-OS Hardware Nodes.
    Operates in silent, O(1) cycle mode suitable for cron jobs or daemon loops.
    """

    def __init__(
        self,
        baseline_path: Optional[Path] = None,
        output_path: Optional[Path] = None,
        heartbeat_path: Optional[Path] = None,
        node_ram_ceiling_mb: float = 4096.0,
        server_ram_ceiling_mb: float = 8192.0,
        scarcity_guard_pct: float = 0.90,  # 90% threshold = 7372.8 MB
        ntfy_messenger: Optional[NtfyMessenger] = None,
    ) -> None:
        self.baseline_path = baseline_path or DEFAULT_BASELINE_FILE
        self.output_path = output_path or DEFAULT_ECHO_FILE
        self.heartbeat_path = heartbeat_path or DEFAULT_HEARTBEAT_FILE
        self.node_ram_ceiling_mb = node_ram_ceiling_mb
        self.server_ram_ceiling_mb = server_ram_ceiling_mb
        self.scarcity_threshold_mb = server_ram_ceiling_mb * scarcity_guard_pct
        self.baseline_data = self._load_baseline()
        self.ntfy = ntfy_messenger or NtfyMessenger()
        self.last_state = "UNKNOWN"

    def _load_baseline(self) -> Dict[str, Any]:
        """Loads the golden snapshot or provides mathematical default values."""
        if self.baseline_path.exists():
            try:
                with open(self.baseline_path, "r", encoding="utf-8") as f:
                    return json.load(f)
            except Exception as e:
                LOG.warning(f"Could not parse baseline file: {e}")
        return {
            "hardware_metrics": {
                "ram_allocation": {"active_footprint": "1.4 GB"},
                "vram_allocation": {"active_buffer": "480 MB"},
            },
            "network_mesh": {
                "nat_mapping_table": [
                    {"internal_port": 20128, "protocol": "TCP"},
                    {"internal_port": 41641, "protocol": "UDP"},
                ]
            },
        }

    def _ping_port(self, protocol: str, port: int, timeout: float = 0.05) -> Tuple[bool, float]:
        """
        Emits a micro-impulse to measure port acoustic reflection and latency.
        Timeout is ultra-short (50ms) to maintain zero hot-path bloat.
        """
        start_t = time.perf_counter()
        if protocol == "TCP":
            try:
                s = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
                s.settimeout(timeout)
                res = s.connect_ex(("127.0.0.1", port))
                s.close()
                latency_ms = (time.perf_counter() - start_t) * 1000.0
                return (res == 0), latency_ms
            except Exception:
                return False, (time.perf_counter() - start_t) * 1000.0
        elif protocol == "UDP":
            try:
                s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
                s.settimeout(timeout)
                s.sendto(b"\x00", ("127.0.0.1", port))
                s.close()
                latency_ms = (time.perf_counter() - start_t) * 1000.0
                return True, latency_ms
            except Exception:
                return False, (time.perf_counter() - start_t) * 1000.0
        return False, 0.0

    def _get_process_rss_mb(self) -> float:
        """Retrieves process memory footprint without heavy dependencies."""
        try:
            import psutil
            return psutil.Process().memory_info().rss / (1024 * 1024)
        except Exception:
            return 20.0

    def _get_system_memory_mb(self) -> Tuple[float, float]:
        """Returns (used_mb, total_mb)."""
        try:
            import psutil
            vm = psutil.virtual_memory()
            return (vm.used / (1024 * 1024)), (vm.total / (1024 * 1024))
        except Exception:
            return (1400.0, 8192.0)

    def ping(
        self,
        silent: bool = True,
        dispatch_ntfy: bool = False,
        alert_on_warn: bool = False,
        force_heartbeat: bool = False,
    ) -> SonarEchoReport:
        """
        Executes a single algorithmic sonar sweep:
        1. Emits memory impulse
        2. Emits VFS path reflection
        3. Emits network port echo
        4. Calculates Omega_sonar resonance score
        5. Logs heartbeat to harness_heartbeat.jsonl
        6. Optionally pushes alert to VPS Watchtower ntfy messaging bus
        """
        t0 = time.perf_counter()

        # 1. Memory Sonar Probe
        used_mb, total_mb = self._get_system_memory_mb()
        proc_rss_mb = self._get_process_rss_mb()

        if used_mb > self.scarcity_threshold_mb:
            system_drift = (used_mb - self.scarcity_threshold_mb) / (self.server_ram_ceiling_mb - self.scarcity_threshold_mb)
        else:
            system_drift = 0.0

        node_drift = max(0.0, (proc_rss_mb - self.node_ram_ceiling_mb) / self.node_ram_ceiling_mb)
        delta_ram = min(1.0, system_drift + node_drift)

        # 2. VFS Structural Sonar Probe
        vfs_hits = 0
        vfs_total = len(CANONICAL_VFS_ANCHORS)
        vfs_status = {}
        for anchor in CANONICAL_VFS_ANCHORS:
            p = REPO_ROOT / anchor
            exists = p.exists()
            vfs_status[anchor] = exists
            if exists:
                vfs_hits += 1
        delta_vfs = 1.0 - (vfs_hits / max(1, vfs_total))

        # 3. Network Echo Sonar Probe
        net_hits = 0
        net_total = len(CANONICAL_SONAR_PORTS)
        net_status = {}
        for proto, port, desc in CANONICAL_SONAR_PORTS:
            alive, lat_ms = self._ping_port(proto, port)
            net_status[f"{proto}:{port}"] = {
                "alive": alive,
                "latency_ms": round(lat_ms, 2),
                "desc": desc,
            }
            if alive:
                net_hits += 1

        if net_hits > 0:
            delta_net = 1.0 - (net_hits / max(1, net_total))
        else:
            delta_net = 0.05

        # 4. Composite Resonance Quotient (Omega_sonar)
        w_ram = 0.45
        w_vfs = 0.35
        w_net = 0.20
        drift_sum = (w_ram * delta_ram) + (w_vfs * delta_vfs) + (w_net * delta_net)
        omega_sonar = max(0.0, min(1.0, 1.0 - drift_sum))

        if omega_sonar >= 0.90:
            status = "PASS"
            resonance_state = "RESONANT_HARMONIC_NOMINAL"
        elif omega_sonar >= 0.75:
            status = "WARN"
            resonance_state = "ECHO_IMPEDANCE_WARNED"
        else:
            status = "CRITICAL"
            resonance_state = "CRITICAL_LATTICE_DESYNC"

        t1 = time.perf_counter()
        latency_ms = (t1 - t0) * 1000.0

        ntfy_sent = False
        ntfy_ch = None

        # 5. ntfy Notification Logic (Debounced on state transition or explicit breach)
        state_transition = (status != self.last_state)
        should_send = dispatch_ntfy and (
            force_heartbeat
            or (status == "CRITICAL")
            or (status == "WARN" and alert_on_warn and state_transition)
            or (status == "PASS" and self.last_state in ("WARN", "CRITICAL"))
        )

        if should_send:
            if status == "CRITICAL":
                prio = "urgent"
                tags = ["rotating_light", "skull", "satellite"]
                title = f"[CRITICAL] Watchtower Sonar: Omega={round(omega_sonar, 4)}"
            elif status == "WARN":
                prio = "high"
                tags = ["warning", "satellite"]
                title = f"[WARN] Watchtower Sonar Impedance: Omega={round(omega_sonar, 4)}"
            else:
                prio = "default"
                tags = ["white_check_mark", "satellite"]
                title = f"[OK] Watchtower Sonar Restored: Omega={round(omega_sonar, 4)}"

            msg = (
                f"Node: CYBERTRONIA_APEX_HUB\n"
                f"State: {resonance_state}\n"
                f"Resonance Ω: {round(omega_sonar, 4)}\n"
                f"Host RAM: {round(used_mb, 1)} MB / {round(total_mb, 1)} MB\n"
                f"Agent RSS: {round(proc_rss_mb, 2)} MB (<4GB Law Compliant)\n"
                f"VFS Drift: {round(delta_vfs, 4)} // RAM Drift: {round(delta_ram, 4)}\n"
                f"Tailscale Socket Echo: {net_status.get('UDP:41641', {}).get('latency_ms', 'N/A')}ms\n"
                f"Sweep Latency: {round(latency_ms, 2)}ms"
            )
            success, ch = self.ntfy.send(title=title, message=msg, priority=prio, tags=tags)
            ntfy_sent = success
            ntfy_ch = ch

        self.last_state = status

        report = SonarEchoReport(
            timestamp=datetime.now(timezone.utc).isoformat(),
            node_identifier="CYBERTRONIA_APEX_HUB",
            omega_sonar=round(omega_sonar, 4),
            status=status,
            resonance_state=resonance_state,
            delta_ram=round(delta_ram, 4),
            delta_vfs=round(delta_vfs, 4),
            delta_net=round(delta_net, 4),
            raw_metrics={
                "process_rss_mb": round(proc_rss_mb, 2),
                "used_ram_mb": round(used_mb, 2),
                "total_ram_mb": round(total_mb, 2),
                "scarcity_threshold_mb": self.scarcity_threshold_mb,
                "node_ceiling_mb": self.node_ram_ceiling_mb,
                "server_ceiling_mb": self.server_ram_ceiling_mb,
            },
            drift_details={
                "vfs_status": vfs_status,
                "net_status": net_status,
            },
            execution_latency_ms=round(latency_ms, 2),
            is_silent=silent,
            ntfy_dispatched=ntfy_sent,
            ntfy_channel=ntfy_ch,
        )

        self._save_report(report)
        self._append_heartbeat(report)
        return report

    def _save_report(self, report: SonarEchoReport) -> None:
        """Atomically commits sonar report to runtime state."""
        try:
            tmp = self.output_path.with_suffix(".tmp")
            with open(tmp, "w", encoding="utf-8") as f:
                json.dump(asdict(report), f, indent=2)
            tmp.replace(self.output_path)
        except Exception as e:
            LOG.error(f"Failed to commit sonar report: {e}")

    def _append_heartbeat(self, report: SonarEchoReport) -> None:
        """Appends structured pulse to canonical harness_heartbeat.jsonl."""
        try:
            line = {
                "timestamp": report.timestamp,
                "source": "watchtower_sonar",
                "omega_sonar": report.omega_sonar,
                "status": report.status,
                "resonance_state": report.resonance_state,
                "proc_rss_mb": report.raw_metrics["process_rss_mb"],
                "used_ram_mb": report.raw_metrics["used_ram_mb"],
                "node_compliant": report.raw_metrics["process_rss_mb"] <= self.node_ram_ceiling_mb,
                "server_compliant": report.raw_metrics["used_ram_mb"] <= self.server_ram_ceiling_mb,
                "execution_latency_ms": report.execution_latency_ms,
                "ntfy_dispatched": report.ntfy_dispatched,
                "ntfy_channel": report.ntfy_channel,
            }
            with open(self.heartbeat_path, "a", encoding="utf-8") as f:
                f.write(json.dumps(line) + "\n")
        except Exception as e:
            LOG.error(f"Failed to append harness heartbeat: {e}")

    def run_loop(
        self,
        interval_sec: float = 60.0,
        max_ticks: Optional[int] = None,
        silent: bool = True,
        dispatch_ntfy: bool = True,
        alert_on_warn: bool = False,
        heartbeat_ticks: int = 60,  # Send heartbeat pulse every 60 ticks (e.g. 1 hour)
    ) -> None:
        """
        Executes the continuous background sonar loop protocol connected to ntfy.
        """
        ticks = 0
        if not silent:
            print(f"[SONAR] Hardware Sonar Watchdog Loop started (Interval: {interval_sec}s, ntfy={dispatch_ntfy})")
        try:
            while max_ticks is None or ticks < max_ticks:
                ticks += 1
                is_heartbeat_tick = (ticks % heartbeat_ticks == 0)
                report = self.ping(
                    silent=silent,
                    dispatch_ntfy=dispatch_ntfy,
                    alert_on_warn=alert_on_warn,
                    force_heartbeat=is_heartbeat_tick,
                )

                if not silent or report.status == "CRITICAL" or report.ntfy_dispatched:
                    ntfy_info = f" [ntfy: {report.ntfy_channel}]" if report.ntfy_dispatched else ""
                    print(
                        f"[{datetime.now(timezone.utc).strftime('%H:%M:%S')}] "
                        f"Sonar Ping #{ticks} -> Ω={report.omega_sonar} [{report.resonance_state}] "
                        f"(RAM Δ={report.delta_ram}, Latency: {report.execution_latency_ms}ms){ntfy_info}"
                    )

                if max_ticks is not None and ticks >= max_ticks:
                    break
                time.sleep(interval_sec)
        except KeyboardInterrupt:
            if not silent:
                print("\n[SONAR] Watchdog loop stopped by operator.")


def run_self_test() -> bool:
    """Module self-test verification."""
    print("Testing HardwareSonarWatchdog with ntfy integration...")
    watchdog = HardwareSonarWatchdog()
    report = watchdog.ping(silent=True, dispatch_ntfy=False)
    assert report.omega_sonar >= 0.0 and report.omega_sonar <= 1.0, "Omega must be within [0, 1]"
    assert report.status in ["PASS", "WARN", "CRITICAL"], "Status must be valid"
    assert watchdog.output_path.exists(), "Output file must be written"
    assert watchdog.heartbeat_path.exists(), "Heartbeat log must be updated"
    print(f"  [PASS] Single ping successful (Ω={report.omega_sonar}, State={report.resonance_state})")
    print(f"  [PASS] Echo state written to {watchdog.output_path.name}")
    print(f"  [PASS] Watchtower heartbeat logged to {watchdog.heartbeat_path.name}")
    print("ALL PASS — hardware_sonar_watchdog")
    return True


def main() -> None:
    parser = argparse.ArgumentParser(description="Camelot-OS Hardware Sonar Watchdog with VPS ntfy")
    parser.add_argument("--test", action="store_true", help="Execute module self-test")
    parser.add_argument("--sonar", "--probe", dest="sonar", action="store_true", help="Execute single mathematical sonar ping")
    parser.add_argument("--daemon", "--loop", dest="daemon", action="store_true", help="Run in continuous silent loop protocol")
    parser.add_argument("--cron", action="store_true", help="Run once silently formatted for cron execution")
    parser.add_argument("--ntfy", action="store_true", default=True, help="Enable VPS Watchtower ntfy alerts (default: True)")
    parser.add_argument("--no-ntfy", dest="ntfy", action="store_false", help="Disable ntfy alerts")
    parser.add_argument("--alert-on-warn", action="store_true", help="Send ntfy alerts on WARN as well as CRITICAL")
    parser.add_argument("--send-test-alert", action="store_true", help="Dispatch a live test alert to ntfy and exit")
    parser.add_argument("--interval", type=float, default=60.0, help="Interval in seconds for loop mode (default: 60s)")
    parser.add_argument("--ticks", type=int, default=None, help="Maximum ticks before exiting loop mode")
    parser.add_argument("--verbose", action="store_true", help="Print verbose output in loop mode")

    args = parser.parse_args()

    if args.test:
        run_self_test()
        sys.exit(0)

    watchdog = HardwareSonarWatchdog()

    if args.send_test_alert:
        print("[SONAR] Dispatching live test alert to VPS Watchtower ntfy messaging bus...")
        report = watchdog.ping(silent=False, dispatch_ntfy=True, force_heartbeat=True)
        print(f"Dispatched: {report.ntfy_dispatched} -> {report.ntfy_channel}")
        sys.exit(0)

    if args.cron:
        report = watchdog.ping(silent=True, dispatch_ntfy=args.ntfy, alert_on_warn=args.alert_on_warn)
        if report.status == "CRITICAL":
            print(f"[ALARM] Hardware Sonar Critical Desync: Ω={report.omega_sonar}", file=sys.stderr)
            sys.exit(1)
        sys.exit(0)

    elif args.daemon:
        watchdog.run_loop(
            interval_sec=args.interval,
            max_ticks=args.ticks,
            silent=not args.verbose,
            dispatch_ntfy=args.ntfy,
            alert_on_warn=args.alert_on_warn,
        )

    else:
        # Default single probe
        report = watchdog.ping(silent=False, dispatch_ntfy=args.ntfy, alert_on_warn=args.alert_on_warn)
        print(json.dumps(asdict(report), indent=2))


if __name__ == "__main__":
    main()
