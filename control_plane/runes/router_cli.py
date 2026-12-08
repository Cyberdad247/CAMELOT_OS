# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""CLI entry point for python -m control_plane.runic_router."""

from __future__ import annotations

import json
import os
from datetime import datetime, timezone
from typing import Any


def _cli_main() -> None:
    import argparse
    import sys
    from control_plane.runes.runic_router import (
        CAMELOT_HOME,
        OMEGA_RUNES,
        RUNIC_COMMANDS,
        _dispatch_gcmn_purge,
        detect_and_route,
        list_runes,
        normalize_rune,
        parse_rune,
        route_rune,
    )

    # Reconfigure stdout/stderr to UTF-8 so the ν (U+03BD) glyph in
    # νKG_CRYSTAL_OMEGA_STANDARDIZED and Greek letters in governance markers
    # don't trip the cp1252 codec on Windows. Safe no-op on POSIX (UTF-8 is
    # the default there).
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except (AttributeError, ValueError):
        # AttributeError: Python <3.7 (we target 3.11+, but defensive).
        # ValueError: stdout already captured or reconfigured by a test
        # harness that doesn't allow reconfigure.
        pass

    ap = argparse.ArgumentParser(
        prog="python -m control_plane.runic_router",
        description="CAMELOT-OS Runic Dispatch",
    )
    ap.add_argument("--rune", help="Rune name (e.g. FORGE, //BOOT, Omega_SYNC)")
    ap.add_argument("--task", default="", help="Task parameter passed to the handler")
    ap.add_argument("--detect", metavar="TEXT", help="Parse free-form text for a rune prefix")
    ap.add_argument("--list", action="store_true", help="List all available runes")
    ap.add_argument(
        "--purge_stubs",
        action="store_true",
        help=(
            "Emergency scrub: force-kill the GCMN_STUBS path for this "
            "session and emit a STUB_PURGED envelope. Requires "
            "`CAMELOT_OPS_EMERGENCY=1` in env as a witness (degraded "
            "signature per activation ADR §8)."
        ),
    )
    args = ap.parse_args()

    if args.purge_stubs:
        # Witness check — degraded signature per activation ADR §8. We
        # require the EXACT string `"1"` (matches `_gcmn_stubs_enabled`
        # semantics) so truthy strings like "true"/"yes" do not silently
        # authorize a force-kill.
        if os.environ.get("CAMELOT_OPS_EMERGENCY") != "1":
            print(
                json.dumps(
                    {
                        "error": (
                            "--purge_stubs requires CAMELOT_OPS_EMERGENCY=1 "
                            "in env (degraded signature witness per "
                            "activation ADR §8)."
                        )
                    }
                )
            )
            sys.exit(1)
        result = _dispatch_gcmn_purge()
        # Append receipt to PROVENANCE_LEDGER.md. The runic_router treats
        # runtime receipts (e.g. heartbeat, watchdog) as writeable here;
        # the `audit_ledger_pointer=None` governance signal applies to the
        # audited-trail claims, not to runtime housekeeping lines. We
        # annotate a failure into metadata if the append fails rather than
        # crashing — the dispatch itself succeeded.
        try:
            ledger_path = CAMELOT_HOME / "PROVENANCE_LEDGER.md"
            now_iso = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
            with open(ledger_path, "a", encoding="utf-8") as f:
                f.write(
                    f"\n| {now_iso} | SIR_SENTINEL | FORCE_KILL: "
                    f"--purge_stubs activated; GCMN_STUBS path disabled "
                    f"for session; tombstone=STUB_PURGED | PURGED |\n"
                )
        except OSError as e:
            result.metadata["ledger_append_error"] = str(e)
        print(
            json.dumps(
                {
                    "rune": result.rune,
                    "knight": result.knight,
                    "directive": result.directive,
                    "mode": result.mode,
                    "task_id": result.task_id,
                    "queued": result.queued,
                    "metadata": result.metadata,
                },
                indent=2,
                ensure_ascii=False,
            )
        )
        return

    if args.list:
        runes = list_runes()
        print("=== Runic Commands ===")
        for r in runes["runic_commands"]:
            print(f"  {r}")
        print("\n=== Omega Runes ===")
        for r in runes["omega_runes"]:
            print(f"  {r}")
        return

    if args.detect:
        result = detect_and_route(args.detect)
        if result is None:
            print(json.dumps({"error": "No rune detected in input"}))
            sys.exit(1)
    elif args.rune:
        raw_rune = (
            args.rune if (args.rune.startswith("//") or args.rune.startswith("Omega_")) else f"//{args.rune.upper()}"
        )
        rune = normalize_rune(raw_rune)
        result = route_rune(rune, args.task)
    else:
        ap.print_help()
        return

    print(
        json.dumps(
            {
                "rune": result.rune,
                "knight": result.knight,
                "directive": result.directive,
                "mode": result.mode,
                "task_id": result.task_id,
                "queued": result.queued,
                "metadata": result.metadata,
            },
            indent=2,
        )
    )
