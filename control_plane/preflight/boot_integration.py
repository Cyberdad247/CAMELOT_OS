# SPDX-License-Identifier: MIT

"""control_plane.preflight.boot_integration — boot-phase wrapper (slice #1 Task 8).

This module threads VFS preflight into the existing Camelot-OS boot
sequence as the FIRST phase — stratifying BEFORE the existing
EXCALIBUR pre-flight (control_plane.infra.excalibur_preflight).

Surface contract (matching EXCALIBUR's boot_excalibur_preflight):
    boot_vfs_preflight(home: Path) -> tuple[bool, str]
        - Returns (True,  msg) on GO            (msg shown GREEN)
        - Returns (False, msg) on REJECT/halt    (msg shown WARN/RED)

The caller (control_plane.infra.boot_sequence.run_boot) treats the
first phase (VFS preflight) as non-required in the day-0 cycle, then
promotes to required=True after sovereign graduation.

Adviser-mode graduation
-----------------------
- Day-0 (no `_graduated.flag`): REJECT becomes a non-blocking
  advisor_finding → boot proceeds, operator summary surfaces every
  finding immediately.
- Post-graduation (`_graduated.flag` present): REJECT halts the boot
  (returns False, "VFS_PREFLIGHT REJECT: ..."). Strict mode.

Internally calls execute_catalog(); does no YAML parsing of its own.
Anya triage is fed a harmless stub that returns _ADVISORY_UNAVAILABLE,
so boot_vfs_preflight NEVER crashes when AnyaGate is unreachable
(slice #1 design §3.4 graceful-degradation sentinel).
"""
from __future__ import annotations

import json
import os
import time
from pathlib import Path
from typing import Any

from .runner import (
    _ADVISORY_UNAVAILABLE,
    CatalogError,
    _spec_text_for_hash,
    compute_catalog_hash_from_text,
    execute_catalog,
    load_catalog,
)
from .state import GraduationFlag

# Freshness window for reusing the newest GO manifest on quick boots.
_PREFLIGHT_INTERVAL_ENV = "CAMELOT_PREFLIGHT_MIN_INTERVAL_S"
_DEFAULT_PREFLIGHT_INTERVAL_S = 900.0


def _min_interval_s() -> float:
    raw = os.environ.get(_PREFLIGHT_INTERVAL_ENV)
    if raw:
        try:
            return max(0.0, float(raw))
        except ValueError:
            pass
    return _DEFAULT_PREFLIGHT_INTERVAL_S


def _force_refresh() -> bool:
    return os.environ.get("CAMELOT_PREFLIGHT_FORCE", "").strip().lower() in {
        "1", "true", "yes", "on",
    }


def _cached_go(
    run_root: Path, catalog_hash: str, interval_s: float
) -> tuple[bool, str] | None:
    """Reuse the newest GO manifest while it is fresh and the catalog matches.

    The catalog cost lives in a repo-wide SPDX walk (25s+ under load), so an
    automated boot must not repeat it on every invocation. A cached hit is
    only ever a *non-blocking* GO: any block_boot verdict, catalog change, or
    stale manifest falls through to a real run, and strict mode never caches
    (see boot_vfs_preflight).
    """
    preflight_root = run_root / "preflight"
    try:
        runs = sorted(
            (
                entry
                for entry in preflight_root.iterdir()
                if entry.is_dir() and (entry / "_manifest.json").is_file()
            ),
            key=lambda entry: entry.name,
        )
    except OSError:
        return None
    for run_dir in reversed(runs[-5:]):
        manifest_path = run_dir / "_manifest.json"
        try:
            payload = json.loads(manifest_path.read_text(encoding="utf-8"))
            age_s = time.time() - manifest_path.stat().st_mtime
        except (OSError, ValueError):
            continue
        if payload.get("catalog_hash") != catalog_hash:
            continue
        if str(payload.get("halt_decision", "continue")) == "block_boot":
            return None
        if age_s < 0 or age_s > interval_s:
            return None
        return (
            True,
            f"VFS_PREFLIGHT GO (cached): {payload.get('checks_passed')}/"
            f"{payload.get('checks_total')} CONFIRMED "
            f"catalog_hash={catalog_hash[:8]} age={round(age_s)}s "
            f"< {interval_s:.0f}s run={payload.get('run_id')}",
        )
    return None


def boot_vfs_preflight(home: Path, *, quick: bool = False) -> tuple[bool, str]:
    """Boot-phase VFS preflight entry point.

    Stratifies before EXCALIBUR pre-flight (slice #1 design §10).
    Returns (ok, msg) for the boot summary row, matching the EXCALIBUR
    pre-flight contract.

    `quick=True` (automated/`--status` boots) may reuse a fresh GO
    manifest instead of re-running the catalog; full boots and strict
    mode always stratify for real. `CAMELOT_PREFLIGHT_FORCE=1` disables
    the reuse, `CAMELOT_PREFLIGHT_MIN_INTERVAL_S` sets the window.
    """
    # Single state root for BOTH artifacts and the graduation flag.
    # execute_catalog writes per-run dirs at
    # <run_root>/preflight/<UTC>/ and GraduationFlag(run_root).path()
    # resolves to <run_root>/preflight/_graduated.flag — one consistent
    # location, so strict detection, first_run, and graduation all agree
    # (fixes the pre-graduation mismatch where first_run stayed True in
    # strict mode and graduation wrote to a nested, unread path).
    run_root = home / "03_VAULT" / "runtime_state"
    checks_root = home / "vfs" / "checks"
    strict_mode = GraduationFlag(run_root).is_strict()

    try:
        specs = load_catalog(checks_root)
    except (CatalogError, FileNotFoundError, OSError) as exc:
        return False, (
            f"VFS_PREFLIGHT error: {type(exc).__name__}: {exc}"
        )

    if not specs:
        # Empty catalog: nothing to assert ⇒ proceed (informative message).
        return True, (
            f"VFS_PREFLIGHT GO: 0 check(s) catalog_hash=(empty) "
            f"halt=allow_boot strict_mode={strict_mode}"
        )

    catalog_hash = compute_catalog_hash_from_text(
        "\n".join(_spec_text_for_hash(spec) for spec in specs)
    )

    if quick and not strict_mode and not _force_refresh():
        interval_s = _min_interval_s()
        if interval_s > 0:
            cached = _cached_go(run_root, catalog_hash, interval_s)
            if cached is not None:
                return cached

    scene_text = _scene_for(home)

    try:
        manifest = execute_catalog(
            specs=specs,
            run_root=run_root,
            scene_text=scene_text,
            strict_mode=strict_mode,
            anya_triage_fn=lambda _intent: dict(_ADVISORY_UNAVAILABLE),
        )
    except Exception as exc:  # noqa: BLE001 — boot-phase sentinel
        return False, (
            f"VFS_PREFLIGHT error: {type(exc).__name__}: {exc}"
        )

    halt = (manifest.halt_decision or "").lower() if hasattr(
        manifest, "halt_decision"
    ) else ""
    if halt == "block_boot":
        return _halt_msg(manifest, strict_mode)
    return _go_msg(manifest, strict_mode)


def _halt_msg(manifest: Any, strict_mode: bool) -> tuple[bool, str]:
    summary = _summarize_manifest(manifest)
    return False, (
        f"VFS_PREFLIGHT REJECT: {summary} "
        f"strict_mode={strict_mode}; hard halt per ADR 0006."
    )


def _go_msg(manifest: Any, strict_mode: bool) -> tuple[bool, str]:
    summary = _summarize_manifest(manifest)
    return True, (
        f"VFS_PREFLIGHT GO: {summary} strict_mode={strict_mode}"
    )


def _summarize_manifest(manifest: Any) -> str:
    """Build a one-line, color-friendly summary for the boot row.

    Accepts either a RunManifest attribute object OR a plain dict
    (handy in tests and for code that has already serialized to dict).
    """
    if isinstance(manifest, dict):
        checks = manifest.get("checks", []) or []
        halt = manifest.get("halt_decision", "allow_boot")
        catalog_hash = (manifest.get("catalog_hash", "") or "")[:8]
    else:
        checks = getattr(manifest, "checks", []) or []
        halt = getattr(manifest, "halt_decision", "allow_boot")
        catalog_hash = (getattr(manifest, "catalog_hash", "") or "")[:8]
    return (
        f"{len(checks)} check(s) catalog_hash={catalog_hash} halt={halt}"
    )


def _scene_for(home: Path) -> str:
    """Brief, opaque scene representation for the preflight substrate.

    The catalog checks read this opaque string for hints; it is *not*
    parsed by execute_catalog. Kept tiny + line-oriented for the
    YAML probes to extract.
    """
    return (
        f"home={home}\n"
        f"profile=cybertronia-win\n"
        f"runner=control_plane.preflight.boot_integration\n"
    )
