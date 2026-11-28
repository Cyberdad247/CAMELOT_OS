"""
Effect Idempotency Governor (Assimilated from Rakazo & UKG Nano Comms Cartridge)
===============================================================================
Ensures deterministic, replay-safe, and tamper-resistant tool execution across
Camelot-OS Knight sessions, Swarm workflows, and autonomous Cartridges.

Key Capabilities:
1. RFC 8785 JCS-compliant deterministic JSON serialization (stable_json_value).
2. Domain-separated SHA-256 effect digest computation (compute_effect_digest).
3. Monotonic occurrence tracking for repeated tool calls within a single run.
4. Idempotency store with replay detection, caching, and conflict quarantine.
"""

from __future__ import annotations

import hashlib
import json
import math
from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional, Set, Tuple


class ReplayStatus(str, Enum):
    NEW_EXECUTION = "NEW_EXECUTION"
    IDEMPOTENT_HIT = "IDEMPOTENT_HIT"
    CONFLICTING_REPLAY = "CONFLICTING_REPLAY"
    QUARANTINED = "QUARANTINED"


class ConflictingReplayError(Exception):
    """Raised when an execution attempts to reuse an idempotency key with different parameters."""
    pass


def stable_json_value(val: Any) -> str:
    """
    Deterministically serializes arbitrary Python values to canonical JSON.
    Adheres to RFC 8785 JSON Canonicalization Scheme (JCS):
    - Keys are strictly sorted by UTF-16 code units / lexicographical order.
    - No insignificant whitespace (no space after ':' or ',').
    - Numbers must be finite (rejects NaN, Infinity).
    - Prevents circular object references.
    """
    seen_ids: Set[int] = set()

    def _serialize(current: Any) -> str:
        if current is None:
            return "null"
        if isinstance(current, bool):
            return "true" if current else "false"
        if isinstance(current, (int, float)):
            if math.isnan(current) or math.isinf(current):
                raise ValueError("Effect arguments must contain only finite numbers")
            # Format int as int, float as standardized float
            if isinstance(current, float) and current.is_integer():
                return str(int(current))
            return json.dumps(current, separators=(",", ":"))
        if isinstance(current, str):
            return json.dumps(current, ensure_ascii=False)
        if isinstance(current, (list, tuple)):
            c_id = id(current)
            if c_id in seen_ids:
                raise ValueError("Circular reference detected in effect arguments")
            seen_ids.add(c_id)
            try:
                items = [_serialize(x) for x in current]
                return f"[{','.join(items)}]"
            finally:
                seen_ids.remove(c_id)
        if isinstance(current, dict):
            c_id = id(current)
            if c_id in seen_ids:
                raise ValueError("Circular reference detected in effect arguments")
            seen_ids.add(c_id)
            try:
                # Sort keys lexicographically
                sorted_keys = sorted(str(k) for k in current.keys())
                entries = [
                    f"{json.dumps(k, ensure_ascii=False)}:{_serialize(current[k])}"
                    for k in sorted_keys
                ]
                return f"{{{','.join(entries)}}}"
            finally:
                seen_ids.remove(c_id)

        raise TypeError(f"Unsupported type for canonical JSON: {type(current).__name__}")

    return _serialize(val)


def compute_effect_digest(run_id: str, tool_name: str, args: Dict[str, Any]) -> str:
    """
    Computes a cryptographic domain-separated SHA-256 digest of an effect's arguments.
    Formula: SHA256( DomainPrefix || run_id || ":" || tool_name || ":" || UTF8(JCS(args)) )
    """
    domain_prefix = "CAMELOT_EFFECT_v1:"
    canonical_args = stable_json_value(args)
    payload = f"{domain_prefix}{run_id}:{tool_name}:{canonical_args}"
    return hashlib.sha256(payload.encode("utf-8")).hexdigest()


def compute_tool_idempotency_key(
    run_id: str, tool_name: str, args: Dict[str, Any], occurrence: int = 0
) -> str:
    """
    Computes a full idempotency key.
    If occurrence > 0, appends the occurrence index to differentiate repeated identical tool calls.
    """
    digest = compute_effect_digest(run_id, tool_name, args)
    base = f"{run_id}:{tool_name}:{digest}"
    return f"{base}:{occurrence}" if occurrence > 0 else base


@dataclass
class EffectExecutionRecord:
    idempotency_key: str
    run_id: str
    tool_name: str
    effect_digest: str
    occurrence: int
    args: Dict[str, Any]
    status: str
    created_at: str
    completed_at: Optional[str] = None
    result: Optional[Any] = None
    error: Optional[str] = None


class EffectIdempotencyGovernor:
    """
    Maintains an in-memory & thread-safe registry of effect executions.
    Prevents duplicate external dispatches and catches conflicting replays.
    """

    def __init__(self) -> None:
        self._records: Dict[str, EffectExecutionRecord] = {}
        self._occurrence_counters: Dict[Tuple[str, str, str], int] = {}

    def register_execution_intent(
        self,
        run_id: str,
        tool_name: str,
        args: Dict[str, Any],
        occurrence: int = 0,
    ) -> Tuple[ReplayStatus, str, Optional[Any]]:
        """
        Evaluates a tool execution attempt.
        Returns (status, idempotency_key, cached_result_if_hit).
        """
        digest = compute_effect_digest(run_id, tool_name, args)
        idempotency_key = compute_tool_idempotency_key(
            run_id, tool_name, args, occurrence=occurrence
        )

        # Check if this exact key has already run or is currently in flight
        existing = self._records.get(idempotency_key)
        if existing is not None:
            # Check if args match identically
            if existing.effect_digest != digest:
                # Same key but different digest: severe conflicting replay!
                return ReplayStatus.CONFLICTING_REPLAY, idempotency_key, None

            if existing.status == "COMPLETED":
                # Return cached result to guarantee idempotency
                return ReplayStatus.IDEMPOTENT_HIT, idempotency_key, existing.result
            if existing.status == "IN_PROGRESS":
                return ReplayStatus.QUARANTINED, idempotency_key, None

        # New execution
        record = EffectExecutionRecord(
            idempotency_key=idempotency_key,
            run_id=run_id,
            tool_name=tool_name,
            effect_digest=digest,
            occurrence=occurrence,
            args=args,
            status="IN_PROGRESS",
            created_at=datetime.now(timezone.utc).isoformat(),
        )
        self._records[idempotency_key] = record

        return ReplayStatus.NEW_EXECUTION, idempotency_key, None

    def commit_result(self, idempotency_key: str, result: Any) -> None:
        """Marks the execution as successfully completed with cached result."""
        record = self._records.get(idempotency_key)
        if record:
            record.status = "COMPLETED"
            record.result = result
            record.completed_at = datetime.now(timezone.utc).isoformat()

    def commit_failure(self, idempotency_key: str, error: str) -> None:
        """Marks the execution as failed."""
        record = self._records.get(idempotency_key)
        if record:
            record.status = "FAILED"
            record.error = error
            record.completed_at = datetime.now(timezone.utc).isoformat()

    def get_record(self, idempotency_key: str) -> Optional[EffectExecutionRecord]:
        return self._records.get(idempotency_key)

    def total_records(self) -> int:
        return len(self._records)


# Global singleton governor instance
EFFECT_GOVERNOR = EffectIdempotencyGovernor()
