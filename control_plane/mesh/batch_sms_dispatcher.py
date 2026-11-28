"""
Carrier-Safe Batch SMS Dispatcher
==================================
Dispatches personalized or broadcast SMS batches through the mobile sentinel
(Samsung Galaxy S26 Ultra via Android SMS Gateway) with carrier-safe leaky-bucket
pacing, organic jitter, per-recipient failure isolation, and atomic crash recovery.

Key Capabilities:
1. Leaky-bucket pacing (default 2.0s + 0.1-0.4s organic jitter) to avoid carrier spam throttling.
2. Mail-merge variable substitution ({name}, {amount}, {code}).
3. Atomic disk checkpointing in 03_VAULT/runtime_state/sms_batches/<batch_id>.json.
4. Crash-resilient batch resumption: skips already completed recipients.
"""

from __future__ import annotations

import argparse
import json
import os
import random
import re
import time
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

from control_plane.mesh.android_sms_transceiver import AndroidSmsTransceiver

REPO_ROOT = Path(__file__).resolve().parents[2]
BATCH_STORE_DIR = REPO_ROOT / "03_VAULT" / "runtime_state" / "sms_batches"
BATCH_STORE_DIR.mkdir(parents=True, exist_ok=True)


@dataclass
class BatchRecipient:
    phone_number: str
    variables: Dict[str, Any] = field(default_factory=dict)
    status: str = "PENDING"  # PENDING, SENT, DELIVERED, FAILED
    message_id: Optional[str] = None
    rendered_text: Optional[str] = None
    dispatched_at: Optional[float] = None
    error: Optional[str] = None

    def to_dict(self) -> Dict[str, Any]:
        return asdict(self)

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> BatchRecipient:
        return cls(**data)


@dataclass
class BatchJob:
    batch_id: str
    template: str
    recipients: List[BatchRecipient]
    created_at: float
    pacing_seconds: float = 2.0
    jitter_min: float = 0.1
    jitter_max: float = 0.4
    burst_limit: int = 3
    burst_cooldown: float = 4.0
    sim_slot: int = 0
    status: str = "QUEUED"  # QUEUED, PROCESSING, COMPLETED, PAUSED, FAILED
    updated_at: Optional[float] = None

    def to_dict(self) -> Dict[str, Any]:
        d = asdict(self)
        d["recipients"] = [r.to_dict() for r in self.recipients]
        return d

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> BatchJob:
        raw_recipients = data.pop("recipients", [])
        recipients = [BatchRecipient.from_dict(r) for r in raw_recipients]
        return cls(recipients=recipients, **data)


def render_template(template: str, variables: Dict[str, Any]) -> str:
    """
    Substitutes {variable} placeholders safely. If a placeholder is missing
    from variables, leaves it or defaults gracefully.
    """
    result = template
    matches = re.findall(r"\{([a-zA-Z0-9_]+)\}", template)
    for key in matches:
        if key in variables:
            result = result.replace(f"{{{key}}}", str(variables[key]))
    return result


class BatchSmsDispatcher:
    """
    Orchestrates carrier-safe queued batch messaging via AndroidSmsTransceiver.
    """

    def __init__(
        self,
        transceiver: Optional[AndroidSmsTransceiver] = None,
        store_dir: Optional[Path] = None,
    ) -> None:
        self.transceiver = transceiver or AndroidSmsTransceiver()
        self.store_dir = store_dir or BATCH_STORE_DIR
        self.store_dir.mkdir(parents=True, exist_ok=True)

    def _get_batch_path(self, batch_id: str) -> Path:
        return self.store_dir / f"{batch_id}.json"

    def save_batch(self, batch: BatchJob) -> None:
        batch.updated_at = time.time()
        path = self._get_batch_path(batch.batch_id)
        tmp_path = path.with_suffix(".tmp")
        with open(tmp_path, "w", encoding="utf-8") as f:
            json.dump(batch.to_dict(), f, indent=2)
        tmp_path.replace(path)

    def load_batch(self, batch_id: str) -> Optional[BatchJob]:
        path = self._get_batch_path(batch_id)
        if not path.exists():
            return None
        with open(path, "r", encoding="utf-8") as f:
            data = json.load(f)
        return BatchJob.from_dict(data)

    def create_batch(
        self,
        template: str,
        recipients_data: List[Dict[str, Any]],
        pacing_seconds: float = 2.0,
        sim_slot: int = 0,
        batch_id: Optional[str] = None,
    ) -> BatchJob:
        """
        Creates and persists a new BatchJob.
        recipients_data can be:
        [{ "phone_number": "+12165864607", "variables": { "name": "Alice" } }, ...]
        or simple list of strings: ["+12165864607", ...]
        """
        b_id = batch_id or f"batch_{int(time.time())}_{os.urandom(3).hex()}"
        recipients: List[BatchRecipient] = []

        for item in recipients_data:
            if isinstance(item, str):
                recipients.append(BatchRecipient(phone_number=item))
            elif isinstance(item, dict):
                phone = item.get("phone_number") or item.get("phone") or ""
                vars_dict = item.get("variables") or {
                    k: v for k, v in item.items() if k not in ("phone_number", "phone")
                }
                recipients.append(BatchRecipient(phone_number=phone, variables=vars_dict))

        batch = BatchJob(
            batch_id=b_id,
            template=template,
            recipients=recipients,
            created_at=time.time(),
            pacing_seconds=pacing_seconds,
            sim_slot=sim_slot,
            status="QUEUED",
        )
        self.save_batch(batch)
        return batch

    def execute_batch(
        self,
        batch_id: str,
        progress_callback: Optional[Callable[[BatchRecipient, int, int], None]] = None,
        dry_run: bool = False,
    ) -> BatchJob:
        """
        Executes a batch job with carrier-safe pacing and organic jitter.
        Recipients that are already marked 'SENT' or 'DELIVERED' are skipped (crash recovery).
        """
        batch = self.load_batch(batch_id)
        if not batch:
            raise ValueError(f"Batch {batch_id} not found")

        batch.status = "PROCESSING"
        self.save_batch(batch)

        total = len(batch.recipients)
        burst_counter = 0

        for idx, recipient in enumerate(batch.recipients):
            if recipient.status in ("SENT", "DELIVERED"):
                continue

            # 1. Render message
            text = render_template(batch.template, recipient.variables)
            recipient.rendered_text = text

            # 2. Dispatch
            if dry_run:
                recipient.status = "SENT"
                recipient.message_id = f"dry_run_{int(time.time())}_{idx}"
                recipient.dispatched_at = time.time()
            else:
                res = self.transceiver.send_sms(
                    recipient=recipient.phone_number,
                    message=text,
                    sim_slot=batch.sim_slot,
                    queue_if_offline=True,
                )
                recipient.dispatched_at = time.time()
                if res.get("success"):
                    recipient.status = "SENT"
                    # Try to extract the Gateway message ID from the response body
                    resp_body_str = res.get("response_body", "{}")
                    try:
                        # Sometimes response_body is truncated to 200 chars in logs, so regex search for id
                        match = re.search(r'"id":\s*"([^"]+)"', resp_body_str)
                        if match:
                            recipient.message_id = match.group(1)
                        else:
                            recipient.message_id = res.get("msg_id")
                    except Exception:
                        recipient.message_id = res.get("msg_id")
                else:
                    recipient.status = "FAILED"
                    recipient.error = res.get("error", "Unknown dispatch failure")

            # Checkpoint state immediately
            self.save_batch(batch)

            if progress_callback:
                progress_callback(recipient, idx + 1, total)

            # 3. Pacing: do not sleep after the last item
            if idx < total - 1:
                burst_counter += 1
                if burst_counter >= batch.burst_limit:
                    sleep_duration = batch.burst_cooldown
                    burst_counter = 0
                else:
                    jitter = random.uniform(batch.jitter_min, batch.jitter_max)
                    sleep_duration = batch.pacing_seconds + jitter

                time.sleep(sleep_duration)

        # Final status calculation
        any_failed = any(r.status == "FAILED" for r in batch.recipients)
        all_done = all(r.status in ("SENT", "DELIVERED") for r in batch.recipients)

        if all_done:
            batch.status = "COMPLETED"
        elif any_failed:
            batch.status = "PARTIAL_FAILURE"
        else:
            batch.status = "COMPLETED"

        self.save_batch(batch)
        return batch

    def list_batches(self) -> List[Dict[str, Any]]:
        """Summarizes all local batches."""
        summaries = []
        for p in self.store_dir.glob("batch_*.json"):
            try:
                with open(p, "r", encoding="utf-8") as f:
                    d = json.load(f)
                    recipients = d.get("recipients", [])
                    summaries.append({
                        "batch_id": d.get("batch_id"),
                        "created_at": d.get("created_at"),
                        "status": d.get("status"),
                        "total": len(recipients),
                        "sent": sum(1 for r in recipients if r.get("status") in ("SENT", "DELIVERED")),
                        "failed": sum(1 for r in recipients if r.get("status") == "FAILED"),
                        "template": d.get("template", "")[:50] + "...",
                    })
            except Exception:
                pass
        return sorted(summaries, key=lambda x: x.get("created_at", 0), reverse=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Camelot-OS Carrier-Safe Batch SMS Dispatcher")
    subparsers = parser.add_subparsers(dest="command", required=True)

    # create
    create_p = subparsers.add_parser("create", help="Create a new batch")
    create_p.add_argument("--template", required=True, help="Message template with {var} substitutions")
    create_p.add_argument("--recipients", required=True, help="Path to JSON file or comma-separated phone numbers")
    create_p.add_argument("--pacing", type=float, default=2.0, help="Pacing interval in seconds (default: 2.0)")
    create_p.add_argument("--sim", type=int, default=0, help="SIM slot index (0 for primary, 1 for secondary)")
    create_p.add_argument("--run", action="store_true", help="Execute immediately after creating")
    create_p.add_argument("--dry-run", action="store_true", help="Simulate dispatches without transmitting radio RF")

    # run
    run_p = subparsers.add_parser("run", help="Execute an existing batch by ID")
    run_p.add_argument("batch_id", help="The batch ID to run/resume")
    run_p.add_argument("--dry-run", action="store_true", help="Dry run simulation")

    # list
    subparsers.add_parser("list", help="List all batches")

    # status
    status_p = subparsers.add_parser("status", help="Get detailed status of a batch")
    status_p.add_argument("batch_id", help="The batch ID to inspect")

    args = parser.parse_args()
    dispatcher = BatchSmsDispatcher()

    if args.command == "create":
        # Load recipients
        if os.path.exists(args.recipients):
            with open(args.recipients, "r", encoding="utf-8") as f:
                recipients_data = json.load(f)
        else:
            recipients_data = [p.strip() for p in args.recipients.split(",") if p.strip()]

        batch = dispatcher.create_batch(
            template=args.template,
            recipients_data=recipients_data,
            pacing_seconds=args.pacing,
            sim_slot=args.sim,
        )
        print(f"Created Batch ID: {batch.batch_id} ({len(batch.recipients)} recipients)")

        if args.run:
            def on_progress(rec: BatchRecipient, current: int, total: int):
                print(f"[{current}/{total}] {rec.phone_number} -> {rec.status} (msg_id: {rec.message_id or 'none'})")

            result = dispatcher.execute_batch(batch.batch_id, progress_callback=on_progress, dry_run=args.dry_run)
            print(f"Batch Execution Finished: Status = {result.status}")

    elif args.command == "run":
        def on_progress(rec: BatchRecipient, current: int, total: int):
            print(f"[{current}/{total}] {rec.phone_number} -> {rec.status} (msg_id: {rec.message_id or 'none'})")

        result = dispatcher.execute_batch(args.batch_id, progress_callback=on_progress, dry_run=args.dry_run)
        print(f"Batch Execution Finished: Status = {result.status}")

    elif args.command == "list":
        batches = dispatcher.list_batches()
        print(json.dumps(batches, indent=2))

    elif args.command == "status":
        batch = dispatcher.load_batch(args.batch_id)
        if not batch:
            print(f"Batch {args.batch_id} not found")
        else:
            print(json.dumps(batch.to_dict(), indent=2))


if __name__ == "__main__":
    main()
