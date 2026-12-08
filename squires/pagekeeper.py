# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
"""
CLARITY_CORE v1.0.0 — SQUIRE PAGEKEEPER
=======================================
Autonomous Working Set Balancer and Memory Governor for Camelot-OS nodes.
Enforces Global Law 03:
  - Camelot-OS Node RAM Ceiling: 4,096 MB max (4 GB)
  - Sovereign Server Allowance: 8,192 MB max (8 GB)
  - Autonomous working set trimming via Win32 psapi.EmptyWorkingSet / Linux malloc_trim.
"""

from __future__ import annotations

import ctypes
import gc
import json
import logging
import os
import platform
import sys
import time
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

LOG = logging.getLogger("SquirePageKeeper")

NODE_MAX_RAM_MB: float = 4096.0
SERVER_MAX_RAM_MB: float = 8192.0
DEFAULT_PRESSURE_THRESHOLD_PCT: float = 80.0


@dataclass
class MemoryAuditStatus:
    timestamp: str
    total_physical_mb: float
    free_physical_mb: float
    used_physical_mb: float
    utilization_pct: float
    process_working_set_mb: float
    node_ceiling_mb: float
    node_compliant: bool
    pressure_detected: bool
    action_taken: str
    reclaimed_mb: float = 0.0
    node_tree_working_set_mb: float = 0.0
    node_tree_process_count: int = 1

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)


class SquirePageKeeper:
    """Autonomous squire responsible for memory governance and working set trimming."""

    def __init__(
        self,
        node_ceiling_mb: float = NODE_MAX_RAM_MB,
        pressure_threshold_pct: float = DEFAULT_PRESSURE_THRESHOLD_PCT,
        trim_cooldown_s: float = 15.0,
    ) -> None:
        self.node_ceiling_mb = node_ceiling_mb
        self.pressure_threshold_pct = pressure_threshold_pct
        self.trim_cooldown_s = trim_cooldown_s
        self._last_trim_monotonic: float = 0.0

    @staticmethod
    def get_system_memory() -> Tuple[float, float, float, float]:
        """Returns (total_physical_mb, free_physical_mb, used_physical_mb, utilization_pct)."""
        if platform.system() == "Windows":
            class MEMORYSTATUSEX(ctypes.Structure):
                _fields_ = [
                    ("dwLength", ctypes.c_ulong),
                    ("dwMemoryLoad", ctypes.c_ulong),
                    ("ullTotalPhys", ctypes.c_ulonglong),
                    ("ullAvailPhys", ctypes.c_ulonglong),
                    ("ullTotalPageFile", ctypes.c_ulonglong),
                    ("ullAvailPageFile", ctypes.c_ulonglong),
                    ("ullTotalVirtual", ctypes.c_ulonglong),
                    ("ullAvailVirtual", ctypes.c_ulonglong),
                    ("ullAvailExtendedVirtual", ctypes.c_ulonglong),
                ]

            stat = MEMORYSTATUSEX()
            stat.dwLength = ctypes.sizeof(MEMORYSTATUSEX)
            if ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(stat)):
                total_mb = round(stat.ullTotalPhys / (1024 * 1024), 2)
                avail_mb = round(stat.ullAvailPhys / (1024 * 1024), 2)
                used_mb = round(total_mb - avail_mb, 2)
                pct = round(float(stat.dwMemoryLoad), 1)
                return total_mb, avail_mb, used_mb, pct

        elif platform.system() == "Linux":
            try:
                meminfo = Path("/proc/meminfo").read_text(encoding="utf-8")
                data: Dict[str, float] = {}
                for line in meminfo.splitlines():
                    parts = line.split(":")
                    if len(parts) == 2:
                        k = parts[0].strip()
                        v = parts[1].strip().split()[0]
                        data[k] = float(v)
                total_mb = round(data.get("MemTotal", 0.0) / 1024.0, 2)
                avail_mb = round(data.get("MemAvailable", data.get("MemFree", 0.0)) / 1024.0, 2)
                used_mb = round(total_mb - avail_mb, 2)
                pct = round((used_mb / total_mb) * 100.0, 1) if total_mb > 0 else 0.0
                return total_mb, avail_mb, used_mb, pct
            except Exception:
                pass

        # Fallback simulation
        return 8192.0, 2048.0, 6144.0, 75.0

    @staticmethod
    def get_process_memory(pid: Optional[int] = None) -> float:
        """Returns process working set in MB."""
        target_pid = pid or os.getpid()
        if platform.system() == "Windows":
            class PROCESS_MEMORY_COUNTERS(ctypes.Structure):
                _fields_ = [
                    ("cb", ctypes.c_ulong),
                    ("PageFaultCount", ctypes.c_ulong),
                    ("PeakWorkingSetSize", ctypes.c_size_t),
                    ("WorkingSetSize", ctypes.c_size_t),
                    ("QuotaPeakPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaPeakNonPagedPoolUsage", ctypes.c_size_t),
                    ("QuotaNonPagedPoolUsage", ctypes.c_size_t),
                    ("PagefileUsage", ctypes.c_size_t),
                    ("PeakPagefileUsage", ctypes.c_size_t),
                ]

            PROCESS_QUERY_INFORMATION = 0x0400
            h_proc = ctypes.windll.kernel32.OpenProcess(PROCESS_QUERY_INFORMATION, False, target_pid)
            if h_proc:
                try:
                    counters = PROCESS_MEMORY_COUNTERS()
                    counters.cb = ctypes.sizeof(PROCESS_MEMORY_COUNTERS)
                    if ctypes.windll.psapi.GetProcessMemoryInfo(
                        h_proc, ctypes.byref(counters), counters.cb
                    ):
                        return round(counters.WorkingSetSize / (1024 * 1024), 2)
                finally:
                    ctypes.windll.kernel32.CloseHandle(h_proc)

        elif platform.system() == "Linux":
            try:
                statm = Path(f"/proc/{target_pid}/statm").read_text().split()
                # Page size is usually 4KB
                pages = int(statm[1])
                return round((pages * 4096) / (1024 * 1024), 2)
            except Exception:
                pass

        return 50.0

    def trim_self(self) -> float:
        """Flushes GC and trims the current process working set."""
        before = self.get_process_memory()
        gc.collect()

        if platform.system() == "Windows":
            try:
                h_current = ctypes.windll.kernel32.GetCurrentProcess()
                ctypes.windll.psapi.EmptyWorkingSet(h_current)
            except Exception as exc:
                LOG.debug(f"[PageKeeper] Self-trim error: {exc}")
        elif platform.system() == "Linux":
            try:
                libc = ctypes.CDLL("libc.so.6")
                libc.malloc_trim(0)
            except Exception:
                pass

        time.sleep(0.05)
        after = self.get_process_memory()
        reclaimed = max(0.0, round(before - after, 2))
        return reclaimed

    @staticmethod
    def get_descendant_pids(root_pid: Optional[int] = None) -> List[int]:
        """Returns all descendant PIDs of `root_pid` (excluding `root_pid` itself)."""
        root = root_pid or os.getpid()
        children_by_parent: Dict[int, List[int]] = {}

        if platform.system() == "Windows":
            TH32CS_SNAPPROCESS = 0x00000002

            class PROCESSENTRY32W(ctypes.Structure):
                _fields_ = [
                    ("dwSize", ctypes.c_ulong),
                    ("cntUsage", ctypes.c_ulong),
                    ("th32ProcessID", ctypes.c_ulong),
                    ("th32DefaultHeapID", ctypes.POINTER(ctypes.c_ulong)),
                    ("th32ModuleID", ctypes.c_ulong),
                    ("cntThreads", ctypes.c_ulong),
                    ("th32ParentProcessID", ctypes.c_ulong),
                    ("pcPriClassBase", ctypes.c_long),
                    ("dwFlags", ctypes.c_ulong),
                    ("szExeFile", ctypes.c_wchar * 260),
                ]

            kernel32 = ctypes.windll.kernel32
            snap = kernel32.CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0)
            if snap and snap != ctypes.c_void_p(-1).value:
                try:
                    entry = PROCESSENTRY32W()
                    entry.dwSize = ctypes.sizeof(PROCESSENTRY32W)
                    if kernel32.Process32FirstW(snap, ctypes.byref(entry)):
                        while True:
                            children_by_parent.setdefault(entry.th32ParentProcessID, []).append(
                                entry.th32ProcessID
                            )
                            if not kernel32.Process32NextW(snap, ctypes.byref(entry)):
                                break
                finally:
                    kernel32.CloseHandle(snap)
        elif platform.system() == "Linux":
            proc_root = Path("/proc")
            try:
                for p in proc_root.iterdir():
                    if not p.name.isdigit():
                        continue
                    try:
                        stat_txt = (p / "stat").read_text(encoding="utf-8")
                        rparen = stat_txt.rfind(")")
                        if rparen != -1:
                            fields = stat_txt[rparen + 2 :].split()
                            ppid = int(fields[1])
                            children_by_parent.setdefault(ppid, []).append(int(p.name))
                    except Exception:
                        continue
            except Exception:
                pass

        descendants: List[int] = []
        stack = list(children_by_parent.get(root, ()))
        seen = {root}
        while stack:
            pid = stack.pop()
            if pid in seen:
                continue
            seen.add(pid)
            descendants.append(pid)
            stack.extend(children_by_parent.get(pid, ()))
        return descendants

    def get_process_tree_memory(self, root_pid: Optional[int] = None) -> Tuple[float, List[int]]:
        """Returns (aggregate_working_set_mb, [root_pid, *descendant_pids])."""
        root = root_pid or os.getpid()
        pids = [root] + self.get_descendant_pids(root)
        total_mb = 0.0
        for pid in pids:
            total_mb += self.get_process_memory(pid)
        return round(total_mb, 2), pids

    def trim_system_working_sets(
        self, max_procs: int = 150, scope: str = "camelot"
    ) -> Tuple[int, float]:
        """Trims working sets safely.

        Default `scope='camelot'` trims only descendant Camelot-OS worker processes
        instead of indiscriminately emptying 150 unrelated host processes (which
        causes page-fault storms under RAM pressure). Pass `scope='all'` to opt in
        to host-wide trimming.
        """
        if platform.system() != "Windows":
            return 0, 0.0

        _, before_free, _, _ = self.get_system_memory()
        psapi = ctypes.windll.psapi
        kernel32 = ctypes.windll.kernel32
        PROCESS_SET_QUOTA = 0x0100
        PROCESS_QUERY_INFORMATION = 0x0400

        trimmed_count = 0
        current_pid = os.getpid()
        target_pids: List[int] = []

        if scope == "all":
            a_pids = (ctypes.c_ulong * 1024)()
            cb_needed = ctypes.c_ulong()
            if psapi.EnumProcesses(ctypes.byref(a_pids), ctypes.sizeof(a_pids), ctypes.byref(cb_needed)):
                n_pids = cb_needed.value // ctypes.sizeof(ctypes.c_ulong)
                target_pids = [
                    a_pids[i]
                    for i in range(min(n_pids, max_procs))
                    if a_pids[i] not in (0, 4, current_pid)
                ]
        else:
            target_pids = self.get_descendant_pids(current_pid)[:max_procs]

        for pid in target_pids:
            h_proc = kernel32.OpenProcess(PROCESS_SET_QUOTA | PROCESS_QUERY_INFORMATION, False, pid)
            if h_proc:
                try:
                    if psapi.EmptyWorkingSet(h_proc):
                        trimmed_count += 1
                except Exception:
                    pass
                finally:
                    kernel32.CloseHandle(h_proc)

        if trimmed_count > 0:
            time.sleep(0.05)
        _, after_free, _, _ = self.get_system_memory()
        reclaimed = max(0.0, round(after_free - before_free, 2))
        return trimmed_count, reclaimed

    def audit(self) -> MemoryAuditStatus:
        """Takes a point-in-time audit of system and process-tree memory against Global Law 03."""
        total_mb, free_mb, used_mb, pct = self.get_system_memory()
        proc_mb = self.get_process_memory()
        tree_mb, tree_pids = self.get_process_tree_memory()

        node_compliant = tree_mb <= self.node_ceiling_mb
        pressure = pct >= self.pressure_threshold_pct

        return MemoryAuditStatus(
            timestamp=datetime.now(timezone.utc).isoformat(),
            total_physical_mb=total_mb,
            free_physical_mb=free_mb,
            used_physical_mb=used_mb,
            utilization_pct=pct,
            process_working_set_mb=proc_mb,
            node_ceiling_mb=self.node_ceiling_mb,
            node_compliant=node_compliant,
            pressure_detected=pressure,
            action_taken="AUDIT_ONLY",
            reclaimed_mb=0.0,
            node_tree_working_set_mb=tree_mb,
            node_tree_process_count=len(tree_pids),
        )

    def govern(self, force_trim: bool = False) -> MemoryAuditStatus:
        """Evaluates memory state and executes surgical trims if under pressure or non-compliant."""
        status = self.audit()

        action = "NO_ACTION_REQUIRED"
        reclaimed = 0.0
        now = time.monotonic()
        cooldown_active = (
            not force_trim
            and self._last_trim_monotonic > 0.0
            and (now - self._last_trim_monotonic) < self.trim_cooldown_s
        )

        if (force_trim or status.pressure_detected or not status.node_compliant) and not cooldown_active:
            # 1. Trim own process
            reclaimed_self = self.trim_self()

            # 2. Trim Camelot descendant working sets only (no host-wide page-fault storm)
            trimmed_procs, reclaimed_sys = self.trim_system_working_sets(scope="camelot")
            reclaimed = round(reclaimed_self + reclaimed_sys, 2)
            self._last_trim_monotonic = now

            action = f"TRIM_EXECUTED (self: {reclaimed_self}MB, {trimmed_procs} child procs: {reclaimed_sys}MB)"
        elif cooldown_active:
            action = "COOLDOWN_SKIPPED"

        # Re-evaluate
        final_status = self.audit()
        final_status.action_taken = action
        final_status.reclaimed_mb = reclaimed
        return final_status

    def can_admit(
        self, priority: int = 2, max_concurrency: int = 4
    ) -> tuple[bool, int, str]:
        """Adaptive RAM backpressure admission gate based on system memory utilization.

        Returns (admitted, allowed_concurrency, reason):
          - < 80.0%: admit up to max(1, max_concurrency) ("OK")
          - 80.0% <= pct < 90.0%: defer priority >= 3, else throttle to concurrency 1
          - >= 90.0%: allow only P0/P1 (priority <= 1) at concurrency 1, else shed
        """
        _, _, _, pct = self.get_system_memory()
        if pct < 80.0:
            return True, max(1, max_concurrency), "OK"
        if pct < 90.0:
            if priority >= 3:
                return False, 1, "THROTTLED_DEFER_LOW_PRIORITY"
            return True, 1, "THROTTLED_CONCURRENCY_1"
        if priority <= 1:
            return True, 1, "CRITICAL_OVERRIDE"
        return False, 0, "SHED_RAM_PRESSURE"
