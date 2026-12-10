#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Lady Mnemosyne Sorting Squires — thin Python boundary over the native guild core.

Dedupe, shaping, dossier layout and outbox accounting are native
(`crates/camelot-mnemosyne-squires` / `crates/camelot-web-sanitize`). Python keeps
only the repo-relative paths, the CLI, and the credentialed CloudBrain push.
"""

from __future__ import annotations

import argparse
import datetime as dt
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path
from typing import Any, Callable

from control_plane.infra.mnemosyne_sorting_engine import MnemosyneSortingEngine

REPO_ROOT = Path(__file__).resolve().parents[1]
OPEN_NOTEBOOK_DIR = REPO_ROOT / "03_VAULT" / "runtime_state" / "open_notebook"
ROUTED_SOURCES_DIR = OPEN_NOTEBOOK_DIR / "routed_sources"
ROUTING_LEDGER_PATH = OPEN_NOTEBOOK_DIR / "mnemosyne_routing_ledger.json"
LEDGER_RING_LIMIT = 500
_BINARY_NAME = "camelot-mnemosyne-squires.exe" if os.name == "nt" else "camelot-mnemosyne-squires"


def resolve_binary() -> Path:
    """Locate the native guild core, building the debug binary once if needed."""
    override = os.environ.get("MNEMOSYNE_SQUIRES_BIN", "").strip()
    candidates = [Path(override)] if override else []
    candidates += [REPO_ROOT / "target" / p / _BINARY_NAME for p in ("release", "debug")]
    for candidate in candidates:
        if candidate.exists():
            return candidate
    cargo = shutil.which("cargo")
    if not cargo:
        raise RuntimeError("camelot-mnemosyne-squires is not built and cargo is unavailable")
    subprocess.run([cargo, "build", "-q", "-p", "camelot-mnemosyne-squires"], cwd=REPO_ROOT, check=True)
    binary = REPO_ROOT / "target" / "debug" / _BINARY_NAME
    if not binary.exists():
        raise RuntimeError(f"cargo build produced no binary at {binary}")
    return binary


def _core(op: str, **payload: Any) -> dict[str, Any]:
    """Run one native operation over the stdin/stdout JSON contract."""
    proc = subprocess.run([str(resolve_binary())], input=json.dumps({"op": op, **payload}),
                          capture_output=True, text=True, encoding="utf-8", errors="replace")
    if proc.returncode != 0 or not proc.stdout.strip():
        raise RuntimeError(f"mnemosyne-squires {op} failed (rc={proc.returncode}): {proc.stderr.strip()}")
    return json.loads(proc.stdout)


def _load_ledger(path: Path) -> dict[str, Any]:
    try:
        data = json.loads(path.read_text(encoding="utf-8")) if path.exists() else {}
        if isinstance(data, dict):
            return data
    except Exception:
        pass
    return {"governor": "LADY_MNEMOSYNE", "deliveries": []}


def _save_ledger(path: Path, ledger: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(ledger, indent=2), encoding="utf-8")


def _push_via_cloudbrain(target_id: str, ingest_mode: str, payload: str, title: str) -> bool:
    kernel_dir = str(REPO_ROOT / "01_KERNEL")
    if kernel_dir not in sys.path:
        sys.path.insert(0, kernel_dir)
    from memory.cloudbrain_connector import CloudBrainConnector  # type: ignore

    return bool(CloudBrainConnector(knight_id=target_id).push_to_notebook(ingest_mode, payload, title))


class MnemosyneSquireGuild:
    """Triage -> Archivist -> Courier pipeline plus the CloudBrain outbox worker."""

    GOVERNOR = "LADY_MNEMOSYNE"

    def __init__(self, *, engine: MnemosyneSortingEngine | None = None, routed_dir: Path | None = None,
                 ledger_path: Path | None = None):
        self.engine = engine or MnemosyneSortingEngine()
        self.routed_dir = routed_dir or ROUTED_SOURCES_DIR
        self.ledger_path = ledger_path or ROUTING_LEDGER_PATH

    def status(self) -> dict[str, Any]:
        return {"ok": True, "governor": self.GOVERNOR, "squires": ["SQUIRE_TRIAGE", "SQUIRE_ARCHIVIST", "SQUIRE_COURIER"],
                "catalog": self.engine.catalog_summary(), "routed_sources_dir": str(self.routed_dir),
                "ledger_path": str(self.ledger_path),
                "total_deliveries_logged": len(_load_ledger(self.ledger_path).get("deliveries", []))}

    def ingest_and_route(self, title: str, content: str, *, explicit_tags: list[str] | None = None,
                         min_score: float = 2.5, max_targets: int = 6,
                         push_live: bool = False) -> dict[str, Any]:
        plan = self.engine.sort_source_material(title, content, explicit_tags=explicit_tags,
                                                min_score=min_score, max_targets=max_targets)
        if not plan.get("ok"):
            return plan
        ledger, now = _load_ledger(self.ledger_path), dt.datetime.now(dt.timezone.utc)
        built = _core("ingest", title=plan["title"], content=content, routes=plan.get("routes", []),
                      deliveries=ledger.get("deliveries", []), content_hash=plan["content_hash"],
                      now=now.isoformat(), stamp=now.strftime("%Y%m%d_%H%M%S"),
                      routed_dir=str(self.routed_dir))
        routed: list[dict[str, Any]] = []
        for item in built["items"]:
            receipt = item["receipt"]
            local_file = Path(receipt["local_vfs_path"])
            local_file.parent.mkdir(parents=True, exist_ok=True)
            local_file.write_text(item["payload"], encoding="utf-8")
            if push_live and receipt["target_kind"] == "knight":
                try:
                    receipt["cloud_pushed"] = _push_via_cloudbrain(receipt["target_id"], receipt["ingest_mode"],
                                                                  item["payload"], plan["title"])
                except Exception as exc:
                    receipt["cloud_error"] = f"{type(exc).__name__}: {exc}"
            routed.append(receipt)
        if routed:
            ledger["deliveries"] = (list(ledger.get("deliveries", [])) + routed)[-LEDGER_RING_LIMIT:]
            ledger["updated_at_utc"] = now.isoformat()
            _save_ledger(self.ledger_path, ledger)
        return {"ok": True, "governor": self.GOVERNOR, "title": plan["title"],
                "content_hash": plan["content_hash"], "catalog_size": plan["catalog_size"],
                "delivered_count": len(routed), "skipped_duplicates_count": len(built["skipped"]),
                "push_live": push_live, "deliveries": routed, "skipped_duplicates": built["skipped"]}

    def drain_outbox(self, *, batch_size: int = 10, max_retries: int = 3, dry_run: bool = False,
                     push_fn: Callable[[str, str, str, str], bool] | None = None) -> dict[str, Any]:
        ledger = _load_ledger(self.ledger_path)
        now = dt.datetime.now(dt.timezone.utc).isoformat()
        plan = _core("plan_outbox", deliveries=list(ledger.get("deliveries", [])),
                     batch_size=batch_size, dry_run=dry_run)
        results: list[dict[str, Any]] = []

        for attempt in plan.get("attempts", []):
            index = attempt["index"]
            if attempt.get("missing"):
                results.append({"index": index, "ok": False, "missing": True, "error": attempt.get("error", "")})
                continue
            push = push_fn or _push_via_cloudbrain
            try:
                ok = bool(push(attempt["target_id"], attempt["ingest_mode"], attempt["payload"], attempt["title"]))
                results.append({"index": index, "ok": ok,
                                "error": None if ok else "CloudBrainConnector returned False"})
            except Exception as exc:
                results.append({"index": index, "ok": False, "error": f"{type(exc).__name__}: {exc}"})

        applied = _core("apply_outbox", deliveries=list(ledger.get("deliveries", [])), results=results,
                        now=now, max_retries=max_retries)
        if results and not dry_run:
            ledger["deliveries"] = applied["deliveries"][-LEDGER_RING_LIMIT:]
            ledger["updated_at_utc"] = now
            _save_ledger(self.ledger_path, ledger)

        return {"ok": True, "worker": "SQUIRE_SYNC_WORKER", "dry_run": dry_run,
                "attempted": plan["attempted"], "pushed": applied["pushed"],
                "dead_lettered": applied["dead_lettered"], "pending_remaining": plan["pending_remaining"]}


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="mnemosyne_squires", description="Lady Mnemosyne Sorting & Routing Squires")
    ap.add_argument("--status", action="store_true")
    ap.add_argument("--file", default="", help="Source Markdown/text file to sort and route")
    ap.add_argument("--title", default="")
    ap.add_argument("--text", default="")
    ap.add_argument("--tags", nargs="*", default=None)
    ap.add_argument("--max-targets", type=int, default=6)
    ap.add_argument("--min-score", type=float, default=2.5)
    ap.add_argument("--push-live", action="store_true", help="Also push live to target CloudBrain NotebookLM nodes")
    ap.add_argument("--drain-outbox", action="store_true", help="Drain pending offline deliveries to CloudBrain")
    ap.add_argument("--batch-size", type=int, default=10)
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args(argv)
    guild = MnemosyneSquireGuild()
    if args.drain_outbox:
        out = guild.drain_outbox(batch_size=args.batch_size, dry_run=args.dry_run)
    elif args.file:
        out = guild.ingest_and_route(args.title or Path(args.file).stem,
                                     Path(args.file).read_text(encoding="utf-8", errors="replace"),
                                     explicit_tags=args.tags, min_score=args.min_score,
                                     max_targets=args.max_targets, push_live=args.push_live)
    elif args.text or args.title:
        out = guild.ingest_and_route(args.title or "Untitled Source", args.text, explicit_tags=args.tags,
                                     min_score=args.min_score, max_targets=args.max_targets,
                                     push_live=args.push_live)
    else:
        out = guild.status()
    print(json.dumps(out, indent=2))
    return 0 if out.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
