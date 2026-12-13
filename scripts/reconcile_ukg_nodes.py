#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Reconcile VKG crystals <-> UKG nodes.

Buckets (case-insensitive stems):
  - shared:     crystal present in both dirs
  - hex_only:   VKG_<16hex> crystal with no UKG mirror -> BACKFILLED
                (payload copied verbatim; .toon summary regenerated)
  - named_only: non-hex-named VKG files with no UKG node -> REPORT ONLY
                (multiple naming schemes historically; never auto-delete)
  - ukg_only:   UKG nodes with no VKG crystal -> REPORT ONLY

Observed at first run: 110 shared / 5 hex_only / 35 named_only / 22 ukg_only.

Usage: .venv\\Scripts\\python.exe scripts/reconcile_ukg_nodes.py [--check]
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
VKG_DIR = REPO_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "vkg_crystals"
UKG_DIR = REPO_ROOT / "03_VAULT" / "UKG" / "nodes"
_HEX_RE = re.compile(r"^vkg_[0-9a-f]{16}$", re.IGNORECASE)


def find_gaps(vkg_dir: Path, ukg_dir: Path) -> dict[str, list[str]]:
    vkg = {f.stem.lower(): f for f in vkg_dir.glob("*.json")}
    ukg = {f.stem.lower(): f for f in ukg_dir.glob("*.json")}
    hex_only = sorted(s for s in set(vkg) - set(ukg) if _HEX_RE.match(s))
    return {
        "shared": sorted(set(vkg) & set(ukg)),
        "hex_only": hex_only,
        "named_only": sorted((set(vkg) - set(ukg)) - set(hex_only)),
        "ukg_only": sorted(set(ukg) - set(vkg)),
    }


def _toon_summary(payload: dict) -> str:
    cid = str(payload.get("crystal_id", "")).upper()
    knight = str(payload.get("knight", "UNKNOWN")).upper()
    title = str(payload.get("title", "Untitled")).replace("|", "_")
    date = str(payload.get("created_at") or payload.get("created_at_utc") or "")[:10]
    glyph = str(payload.get("glyph", ""))
    triplets = payload.get("triplet_count", len(payload.get("triplets", [])))
    sha = str(payload.get("manifest_sha256") or payload.get("sha256_hash") or "")[:16]
    return (
        f"type:VKG_CRYSTAL | id:{cid} | knight:{knight} | date:{date} | "
        f"title:{title} | glyph:{glyph} | triplets:{triplets} | "
        f"status:BACKFILLED_BY_RECONCILE | provenance_sha:{sha}"
    )


def backfill_hex(vkg_dir: Path, ukg_dir: Path, gaps: dict[str, list[str]]) -> list[str]:
    """Mirror hex-only VKG crystals into UKG nodes. Returns written IDs."""
    written: list[str] = []
    vkg = {f.stem.lower(): f for f in vkg_dir.glob("*.json")}
    for stem in gaps["hex_only"]:
        payload_text = vkg[stem].read_text(encoding="utf-8")
        try:
            payload = json.loads(payload_text)
        except json.JSONDecodeError:
            continue
        cid = str(payload.get("crystal_id") or stem).upper()
        (ukg_dir / f"{cid}.json").write_text(payload_text, encoding="utf-8")
        (ukg_dir / f"{cid}.toon").write_text(_toon_summary(payload), encoding="utf-8")
        written.append(cid)
    return written


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    check_only = "--check" in sys.argv
    gaps = find_gaps(VKG_DIR, UKG_DIR)
    print(
        f"shared={len(gaps['shared'])} hex_only={len(gaps['hex_only'])} "
        f"named_only={len(gaps['named_only'])} ukg_only={len(gaps['ukg_only'])}"
    )
    if check_only:
        return 1 if gaps["hex_only"] else 0
    written = backfill_hex(VKG_DIR, UKG_DIR, gaps)
    for cid in written:
        print(f"BACKFILLED {cid}")
    print(f"named_only (report-only): {gaps['named_only']}")
    print(f"ukg_only (report-only): {gaps['ukg_only']}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
