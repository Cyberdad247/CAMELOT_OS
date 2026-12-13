#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Regenerate 01_KERNEL/memory/NOTEBOOK_MANIFEST.json from the live fleet.

Merges live NotebookLM inventory (vfs.notebooklm_client.list_notebooks)
into the existing manifest: enriched entries (category/knight/hub fields)
are preserved and annotated with live source counts; new notebooks get
basic entries; entries no longer live are kept but marked MISSING_IN_LIVE
(history is never deleted). Refuses to overwrite on empty live list
(expired auth must never shrink the manifest).

Usage: .venv\\Scripts\\python.exe scripts/regen_notebook_manifest.py
       .venv\\Scripts\\python.exe scripts/regen_notebook_manifest.py --check
"""

from __future__ import annotations

import json
import sys
from datetime import datetime, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT))
sys.path.insert(0, str(REPO_ROOT / "01_KERNEL"))

MANIFEST_PATH = REPO_ROOT / "01_KERNEL" / "memory" / "NOTEBOOK_MANIFEST.json"
ROOT_UUID = "a0a4bfb9-e847-4c38-be39-7aee398f0795"


def merge(manifest: dict, live: list[dict]) -> dict:
    now = datetime.now(timezone.utc).isoformat()
    notebooks: dict = manifest.get("notebooks", {})
    live_ids = set()
    for nb in live:
        nid = (nb.get("id") or "").lower()
        if not nid:
            continue
        live_ids.add(nid)
        entry = notebooks.get(nid)
        if entry is None:
            entry = notebooks[nid] = {
                "id": nid,
                "title": nb.get("title", ""),
                "category": "LIVE_FLEET_UNCLASSIFIED",
                "knight_id": None,
                "canonical_uuid": nid,
                "anchor_tether": ROOT_UUID,
                "status": "ACTIVE_LIVE",
                "domain_tags": [],
                "absorbed_notebook_count": 0,
                "absorbed_notebooks": [],
            }
        entry["title"] = nb.get("title", entry.get("title", ""))
        entry["sources_live"] = nb.get("source_count", 0)
        entry["last_seen_live"] = now
        if entry.get("status") == "MISSING_IN_LIVE":
            entry["status"] = "ACTIVE_LIVE"
    for nid, entry in notebooks.items():
        if nid.lower() not in live_ids and entry.get("status") != "MISSING_IN_LIVE":
            entry["status"] = "MISSING_IN_LIVE"
            entry["missing_since_live_sync"] = now
    manifest["notebooks"] = notebooks
    manifest["total_notebooks"] = len(live)
    manifest["live_notebook_count"] = len(live)
    manifest["manifest_entry_count"] = len(notebooks)
    manifest["last_live_sync"] = now
    manifest["last_distillation"] = now
    return manifest


def main() -> int:
    if hasattr(sys.stdout, "reconfigure"):
        sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    check_only = "--check" in sys.argv
    from vfs.notebooklm_client import list_notebooks

    live = list_notebooks()
    if not live:
        print("REFUSING to regen: live list empty (auth expired?). Run: .venv\\Scripts\\notebooklm login")
        return 2
    manifest = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    merged = merge(manifest, live)
    rendered = json.dumps(merged, indent=2, ensure_ascii=False) + "\n"
    if check_only:
        # Structural compare: strip run timestamps (they change every run).
        def _strip(obj):
            if isinstance(obj, dict):
                return {k: _strip(v) for k, v in obj.items()
                        if k not in ("last_live_sync", "last_distillation", "last_seen_live", "missing_since_live_sync")}
            if isinstance(obj, list):
                return [_strip(v) for v in obj]
            return obj

        current = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
        in_sync = _strip(merged) == _strip(current)
        print(f"live={len(live)} entries={len(merged['notebooks'])} in_sync={in_sync}")
        return 0 if in_sync else 1
    MANIFEST_PATH.write_text(rendered, encoding="utf-8")
    missing = sum(1 for e in merged["notebooks"].values() if e.get("status") == "MISSING_IN_LIVE")
    print(f"Regenerated NOTEBOOK_MANIFEST.json: live={len(live)} entries={len(merged['notebooks'])} missing_in_live={missing}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
