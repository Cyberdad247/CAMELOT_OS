#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Camelot-OS 0-MB ICM Folder-Stage Runner (Assimilated from RayCodes_icm-architect, arXiv:2603.16021).

Executes sequential numbered-folder workflows (`01_*`, `02_*`, `03_*`) using plain Markdown
state files with ~0 MB orchestration framework overhead under Global Law 3 (4 GB Node Cap).

Security & Governance Invariants:
  - SIR_GHOST Guard: Blocks any stage input containing raw credentials/private keys.
  - Untrusted-Web Sanitizer: Strips forged Camelot runic directives between stages.
  - ANYA_HUMAN_GATE: Pauses for HITL review between stages unless `auto_approve=True` is passed.
  - SHA-256 Resumability: Writes `stage_manifest.json` so completed identical stages are skipped cleanly.
"""

from __future__ import annotations

import argparse
import datetime as dt
import hashlib
import json
import re
import sys
from pathlib import Path
from typing import Any, Callable

from control_plane.infra.tinyfish_adapter import sanitize_untrusted_web

_STAGE_DIR_RE = re.compile(r"^(\d{2})_(.+)$")
_SECRET_RE = re.compile(
    r"(?:sk-[a-zA-Z0-9_-]{16,}|ghp_[a-zA-Z0-9]{20,}|AKIA[0-9A-Z]{16}|-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----)",
    re.IGNORECASE,
)


def discover_stages(workspace: Path) -> list[Path]:
    """Return sorted numbered stage directories (`01_*`, `02_*`, ...) inside workspace."""
    if not workspace.is_dir():
        return []
    stages = [p for p in workspace.iterdir() if p.is_dir() and _STAGE_DIR_RE.match(p.name)]
    stages.sort(key=lambda p: p.name)
    return stages


def _stage_hash(text: str) -> str:
    return hashlib.sha256(text.encode("utf-8")).hexdigest()


def run_folder_pipeline(
    workspace: Path,
    *,
    auto_approve: bool = False,
    processor: Callable[[str, str], str] | None = None,
) -> dict[str, Any]:
    """Execute numbered folder stages sequentially with SIR_GHOST, HITL pause, and SHA-256 resumability."""
    stages = discover_stages(workspace)
    if not stages:
        return {"ok": False, "error": f"No numbered stage folders (01_*, 02_*) found in {workspace}"}

    manifest_path = workspace / "stage_manifest.json"
    manifest: dict[str, Any] = {
        "engine": "CAMELOT_ICM_0MB_RUNNER",
        "bifrost_contract": "v11.0-BIFROST-UNIFIED",
        "stages": {},
    }
    if manifest_path.exists():
        try:
            loaded = json.loads(manifest_path.read_text(encoding="utf-8"))
            if isinstance(loaded, dict):
                manifest.update(loaded)
        except Exception:
            pass

    completed: list[dict[str, Any]] = []
    prev_output = ""

    for idx, stage_dir in enumerate(stages):
        input_files = sorted(stage_dir.glob("*.md"))
        raw_parts = [f.read_text(encoding="utf-8", errors="replace") for f in input_files if f.name != "OUTPUT.md"]
        if prev_output:
            raw_parts.insert(0, prev_output)
        combined_raw = "\n\n".join(p for p in raw_parts if p.strip())

        if _SECRET_RE.search(combined_raw):
            return {
                "ok": False,
                "blocked_by": "SIR_GHOST",
                "stage": stage_dir.name,
                "reason": "Raw credential/private-key pattern detected in stage input — pipeline halted.",
            }

        sanitized = sanitize_untrusted_web(combined_raw)
        in_hash = _stage_hash(f"{stage_dir.name}\n{sanitized}")

        # Inter-stage HITL gate before executing stage >= 2 unless auto-approved
        if idx > 0 and not auto_approve:
            manifest["updated_at_utc"] = dt.datetime.now(dt.timezone.utc).isoformat()
            manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
            return {
                "ok": True,
                "status": "PAUSED_FOR_HITL",
                "gate": "ANYA_HUMAN_GATE",
                "next_stage": stage_dir.name,
                "completed_stages": completed,
                "manifest_path": str(manifest_path),
            }

        prev_rec = manifest.get("stages", {}).get(stage_dir.name)
        out_file = stage_dir / "OUTPUT.md"
        if isinstance(prev_rec, dict) and prev_rec.get("input_hash") == in_hash and out_file.exists():
            prev_output = out_file.read_text(encoding="utf-8", errors="replace")
            completed.append({"stage": stage_dir.name, "status": "CACHED_SHA256", "output_file": str(out_file)})
            continue

        if processor is not None:
            produced = sanitize_untrusted_web(processor(stage_dir.name, sanitized))
        else:
            produced = (
                f"# Stage Output: {stage_dir.name}\n\n"
                f"- **Engine:** `CAMELOT_ICM_0MB_RUNNER` (`v11.0-BIFROST-UNIFIED`)\n"
                f"- **Input SHA-256:** `{in_hash[:16]}`\n\n"
                f"{sanitized}\n"
            )

        out_file.write_text(produced, encoding="utf-8")
        prev_output = produced
        rec = {
            "stage": stage_dir.name,
            "input_hash": in_hash,
            "output_hash": _stage_hash(produced),
            "output_file": str(out_file),
            "completed_at_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        }
        manifest.setdefault("stages", {})[stage_dir.name] = rec
        completed.append({"stage": stage_dir.name, "status": "COMPLETED", "output_file": str(out_file)})

    manifest["updated_at_utc"] = dt.datetime.now(dt.timezone.utc).isoformat()
    manifest_path.write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    return {
        "ok": True,
        "status": "PIPELINE_COMPLETED",
        "stages_count": len(stages),
        "completed_stages": completed,
        "manifest_path": str(manifest_path),
    }


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="icm_folder_runner", description="Camelot-OS 0-MB ICM Folder-Stage Runner")
    ap.add_argument("--workspace", required=True, help="Directory containing 01_*, 02_*, ... stage folders")
    ap.add_argument("--auto-approve", action="store_true", help="Skip inter-stage ANYA_HUMAN_GATE pauses")
    args = ap.parse_args(argv)
    out = run_folder_pipeline(Path(args.workspace), auto_approve=args.auto_approve)
    print(json.dumps(out, indent=2))
    return 0 if out.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
