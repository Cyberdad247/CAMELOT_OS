# SPDX-License-Identifier: MIT
"""Glass Fabric KAREN — thin Python fold shim (native core: crates/camelot-karen).

The Rust daemon tails the seq-numbered delta log and appends durable
``karen_batch`` records to its camelot-journal store. This shim folds new
audit records into PROVENANCE_LEDGER.md via the sanctioned
``append_provenance_entry`` + mirror reconcile — the only writer path for
the markdown ledger. Idempotent: records whose ``seq_range`` end is at or
below the folded delta cursor are skipped (crash-replay safe).
"""
from __future__ import annotations

import argparse
import ctypes
import json
import os
import sys
from pathlib import Path
from typing import Any

from .delta_paths import karen_artifact_path, karen_audit_dir, karen_fold_state_path, repo_root
from .ledger_sync import append_provenance_entry, reconcile_all_ledgers

ACTOR = "KAREN_GLASS_FABRIC"
TAG = "glass-fabric-karen"

def _pid_alive(pid: int) -> bool:
    if pid <= 0:
        return False
    if sys.platform.startswith("win"):
        try:
            handle = ctypes.windll.kernel32.OpenProcess(0x1000, 0, pid)  # type: ignore[attr-defined]
        except Exception:
            return False
        if handle:
            ctypes.windll.kernel32.CloseHandle(handle)  # type: ignore[attr-defined]
            return True
        return False
    try:
        os.kill(pid, 0)
    except OSError:
        return False
    return True

def _watcher_probe(home: Path) -> dict[str, Any]:
    try:
        pid = int((home / "logs" / "worldtree_watcher.pid").read_text(encoding="ascii").strip())
    except (OSError, ValueError):
        return {"watcher_alive": False, "watcher_pid": None}
    return {"watcher_alive": _pid_alive(pid), "watcher_pid": pid}

def _load_fold_state(path: Path) -> dict[str, Any]:
    state: dict[str, Any] = {"folded_seq": 0, "folded_delta_seq": 0, "total_folded": 0}
    if path.exists():
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, dict):
                state.update(data)
        except (OSError, json.JSONDecodeError):
            pass
    return state

def _save_fold_state(path: Path, state: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(f".json.tmp.{os.getpid()}")
    tmp.write_text(json.dumps(state, indent=2) + "\n", encoding="utf-8")
    os.replace(tmp, path)

def _read_journal_records(audit_dir: Path) -> list[dict[str, Any]]:
    """All camelot-journal records (segments + loose files), sorted by seq."""
    records: list[dict[str, Any]] = []
    def _ingest(text: str) -> None:
        for line in text.splitlines():
            try:
                obj = json.loads(line)
            except json.JSONDecodeError:
                continue
            if isinstance(obj, dict) and isinstance(obj.get("seq"), int):
                records.append(obj)
    for sub, pat in (("segments", "*.jsonl"), ("records", "*.json")):
        folder = audit_dir / sub
        if folder.is_dir():
            for f in sorted(folder.glob(pat)):
                try:
                    _ingest(f.read_text(encoding="utf-8", errors="replace"))
                except OSError:
                    continue
    records.sort(key=lambda r: int(r["seq"]))
    return records

def load_karen_artifact(home: Path | None = None) -> dict[str, Any]:
    """Latest KAREN health artifact (STANDBY defaults), enriched with fold state."""
    root = home or repo_root()
    data: dict[str, Any] = {
        "status": "STANDBY", "mode": "CIA_CAPTURE_INGEST_AUDIT",
        "watchdog": _watcher_probe(root), "events_in_batch": 0,
        "total_events": 0, "last_sync_utc": None,
    }
    path = karen_artifact_path(root)
    if path.exists():
        try:
            parsed = json.loads(path.read_text(encoding="utf-8"))
        except (OSError, json.JSONDecodeError):
            parsed = None
        data = {**data, **parsed} if isinstance(parsed, dict) else {**data, "status": "DEGRADED"}
    fold = _load_fold_state(karen_fold_state_path(root))
    folded_seq = int(fold.get("folded_seq") or 0)
    data["fold"] = {
        "folded_seq": folded_seq,
        "folded_delta_seq": int(fold.get("folded_delta_seq") or 0),
        "pending": max(0, int(data.get("audit_last_seq") or 0) - folded_seq),
    }
    return data

def fold_audit_records(home: Path | None = None, *, dry_run: bool = False) -> dict[str, Any]:
    """Fold pending karen_batch journal records into the provenance ledger."""
    root = home or repo_root()
    fold_path = karen_fold_state_path(root)
    state = _load_fold_state(fold_path)
    folded_seq = int(state.get("folded_seq") or 0)
    folded_delta = int(state.get("folded_delta_seq") or 0)
    pending = [r for r in _read_journal_records(karen_audit_dir(root)) if int(r["seq"]) > folded_seq]
    folded = skipped_replay = 0
    for record in pending:
        if str(record.get("kind", "")) != "karen_batch":
            folded_seq = int(record["seq"])
            continue
        try:
            payload = json.loads(str(record.get("payload") or "{}"))
        except json.JSONDecodeError:
            payload = {}
        seq_range = payload.get("seq_range") or [0, 0]
        range_end = int(seq_range[1]) if len(seq_range) > 1 else 0
        if range_end and range_end <= folded_delta:
            skipped_replay += 1
            folded_seq = int(record["seq"])
            continue
        if not dry_run:
            verification = [f"karen journal seq={record['seq']} ts={record.get('ts_utc', '')}"]
            verification.extend(str(v) for v in payload.get("verification") or [])
            append_provenance_entry(
                title=str(payload.get("title") or "Glass Fabric KAREN delta batch"),
                actor=str(payload.get("actor") or ACTOR),
                scope=[str(s) for s in payload.get("scope") or ["(no paths)"]],
                verification=verification,
                tag=str(payload.get("tag") or TAG),
            )
        folded += 1
        folded_delta = max(folded_delta, range_end)
        folded_seq = int(record["seq"])
    if folded and not dry_run:
        reconcile_all_ledgers()
        state.update({"folded_seq": folded_seq, "folded_delta_seq": folded_delta,
                      "total_folded": int(state.get("total_folded") or 0) + folded})
        _save_fold_state(fold_path, state)
    return {"status": "FOLDED" if folded else "IDLE", "pending": len(pending), "folded": folded,
            "skipped_replay": skipped_replay, "folded_seq": folded_seq,
            "folded_delta_seq": folded_delta, "dry_run": dry_run}

def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(prog="glass_fabric_karen", description="Glass Fabric KAREN fold shim (native daemon: crates/camelot-karen)")
    ap.add_argument("--home", default="", help="CAMELOT_OS root (default: repo root)")
    ap.add_argument("--fold", "--once", action="store_true", dest="fold", help="fold pending audit records into the provenance ledger")
    ap.add_argument("--status", action="store_true", help="print the KAREN health artifact")
    ap.add_argument("--dry-run", action="store_true", help="report without appending/syncing")
    args = ap.parse_args(argv)
    home = Path(args.home) if args.home else None
    if args.status:
        print(json.dumps(load_karen_artifact(home), indent=2, default=str))
        return 0
    print(json.dumps(fold_audit_records(home, dry_run=args.dry_run), indent=2, default=str))
    return 0

if __name__ == "__main__":
    raise SystemExit(main())
