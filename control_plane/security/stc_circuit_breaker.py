# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""
Deterministic STC=3 Circuit Breaker & Heimdall Node State Machine
===================================================================
Authority: SIR_HEIMDALL (Bifrost Watchman), SIR_SENTINEL (Security Prover),
           SIR_CODA (mTLS Gatekeeper)
Version: v10001.00-CYBERTRONIA

Specification:
1. Every source origin (node, IP, webhook client) and workflow trace is governed
   by a deterministic Steps-to-Compromise (STC = 3) budget.
2. Each failed signature check, schema violation, or guard rejection decrements
   the counter: 3 -> 2 -> 1 -> 0.
3. Transitions the Heimdall node state:
   - STC == 3 -> HEALTHY    (Full capabilities: sessions, commits, upgrades, forward)
   - STC == 2 -> OBSERVED   (Upgrades disabled, monitoring enabled)
   - STC == 1 -> SUSPECT    (Commits & upgrades disabled, traffic gated)
   - STC == 0 -> QUARANTINE (Circuit breaker trips OPEN, route severed)
4. At STC == 0, the circuit breaker trips open, severing the route and logging an
   HMAC-SHA256 chained audit entry to 03_VAULT/runtime_state/security/stc_audit_chain.jsonl.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import os
import sys
import time
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from enum import Enum
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

REPO_ROOT = Path(__file__).resolve().parents[2]
RUNTIME_SECURITY_DIR = REPO_ROOT / "03_VAULT" / "runtime_state" / "security"
RUNTIME_SECURITY_DIR.mkdir(parents=True, exist_ok=True)
AUDIT_CHAIN_FILE = RUNTIME_SECURITY_DIR / "stc_audit_chain.jsonl"
STATE_FILE = RUNTIME_SECURITY_DIR / "stc_node_states.json"

LOG = logging.getLogger("STCCircuitBreaker")


class HeimdallNodeState(str, Enum):
    HEALTHY = "healthy"
    OBSERVED = "observed"
    SUSPECT = "suspect"
    QUARANTINE = "quarantine"
    RECOVERED = "recovered"


class BreakerState(str, Enum):
    CLOSED = "CLOSED"      # Normal route permitted
    OPEN = "OPEN"          # Route severed / tripped
    HALF_OPEN = "HALF_OPEN"  # Single recovery probe allowed


class ViolationType(str, Enum):
    FAILED_SIGNATURE = "FAILED_SIGNATURE"
    SCHEMA_VIOLATION = "SCHEMA_VIOLATION"
    GUARD_REJECTION = "GUARD_REJECTION"


@dataclass
class STCViolation:
    violation_type: ViolationType
    detail: str
    trace_id: str
    timestamp_utc: str


@dataclass
class STCNodeProfile:
    origin_id: str
    stc_budget: int = 3
    node_state: HeimdallNodeState = HeimdallNodeState.HEALTHY
    breaker_state: BreakerState = BreakerState.CLOSED
    violations: List[Dict[str, Any]] = field(default_factory=list)
    last_transition_utc: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    quarantine_at_utc: Optional[str] = None


class STCCircuitBreaker:
    """
    Deterministic STC=3 Circuit Breaker with HMAC-SHA256 Chained Auditing.
    """

    def __init__(
        self,
        hmac_key: Optional[bytes] = None,
        state_file: Optional[Path] = None,
        audit_file: Optional[Path] = None,
    ):
        self.state_file = state_file or STATE_FILE
        self.audit_file = audit_file or AUDIT_CHAIN_FILE
        raw_secret = os.environ.get("MEMPALACE_SECRET", "camelot_sovereign_stc_seed_v10001")
        self.hmac_key = hmac_key or raw_secret.encode("utf-8")
        self.nodes: Dict[str, STCNodeProfile] = {}
        self._last_audit_hash = self._read_latest_audit_hash()
        self._load_state()

    def _read_latest_audit_hash(self) -> str:
        """Reads the tip of the HMAC-SHA256 audit chain."""
        if not self.audit_file.exists():
            # Genesis hash
            return hashlib.sha256(b"CAMELOT_STC_GENESIS_ROOT").hexdigest()
        try:
            with open(self.audit_file, "r", encoding="utf-8") as f:
                lines = [line.strip() for line in f if line.strip()]
                if lines:
                    last_record = json.loads(lines[-1])
                    return last_record.get("chain_hash", hashlib.sha256(b"CAMELOT_STC_GENESIS_ROOT").hexdigest())
        except Exception:
            pass
        return hashlib.sha256(b"CAMELOT_STC_GENESIS_ROOT").hexdigest()

    def _load_state(self) -> None:
        if self.state_file.exists():
            try:
                with open(self.state_file, "r", encoding="utf-8") as f:
                    data = json.load(f)
                    for k, v in data.items():
                        self.nodes[k] = STCNodeProfile(
                            origin_id=k,
                            stc_budget=v.get("stc_budget", 3),
                            node_state=HeimdallNodeState(v.get("node_state", "healthy")),
                            breaker_state=BreakerState(v.get("breaker_state", "CLOSED")),
                            violations=v.get("violations", []),
                            last_transition_utc=v.get("last_transition_utc", ""),
                            quarantine_at_utc=v.get("quarantine_at_utc"),
                        )
            except Exception:
                self.nodes = {}

    def _save_state(self) -> None:
        try:
            data = {k: asdict(v) for k, v in self.nodes.items()}
            with open(self.state_file, "w", encoding="utf-8") as f:
                json.dump(data, f, indent=2)
        except Exception:
            pass

    def _append_chained_audit_entry(
        self, origin_id: str, event_type: str, details: Dict[str, Any]
    ) -> str:
        """Appends an immutable HMAC-SHA256 chained entry to the audit log."""
        timestamp = datetime.now(timezone.utc).isoformat()
        payload = {
            "timestamp_utc": timestamp,
            "origin_id": origin_id,
            "event_type": event_type,
            "details": details,
            "prev_hash": self._last_audit_hash,
        }
        serialized = json.dumps(payload, sort_keys=True)
        # Compute HMAC-SHA256
        chain_hash = hmac.new(self.hmac_key, serialized.encode("utf-8"), hashlib.sha256).hexdigest()
        payload["chain_hash"] = chain_hash

        try:
            with open(self.audit_file, "a", encoding="utf-8") as f:
                f.write(json.dumps(payload) + "\n")
            self._last_audit_hash = chain_hash
        except Exception:
            pass
        return chain_hash

    def get_or_create_node(self, origin_id: str) -> STCNodeProfile:
        if origin_id not in self.nodes:
            self.nodes[origin_id] = STCNodeProfile(origin_id=origin_id)
            self._save_state()
        return self.nodes[origin_id]

    def record_violation(
        self,
        origin_id: str,
        violation_type: ViolationType,
        detail: str,
        trace_id: Optional[str] = None,
    ) -> Tuple[HeimdallNodeState, BreakerState]:
        """
        Decrements STC budget (3 -> 2 -> 1 -> 0) and transitions node state:
        - 3 -> healthy
        - 2 -> observed
        - 1 -> suspect
        - 0 -> quarantine (Circuit breaker trips OPEN)
        """
        node = self.get_or_create_node(origin_id)
        now_utc = datetime.now(timezone.utc).isoformat()
        trace = trace_id or f"tr-{int(time.time())}-{origin_id[:8]}"

        # Decrement STC budget
        node.stc_budget = max(0, node.stc_budget - 1)
        violation_entry = {
            "violation_type": violation_type.value,
            "detail": detail,
            "trace_id": trace,
            "stc_remaining": node.stc_budget,
            "timestamp_utc": now_utc,
        }
        node.violations.append(violation_entry)

        # Transition state based on remaining STC budget
        prev_state = node.node_state
        if node.stc_budget == 3:
            node.node_state = HeimdallNodeState.HEALTHY
            node.breaker_state = BreakerState.CLOSED
        elif node.stc_budget == 2:
            node.node_state = HeimdallNodeState.OBSERVED
            node.breaker_state = BreakerState.CLOSED
        elif node.stc_budget == 1:
            node.node_state = HeimdallNodeState.SUSPECT
            node.breaker_state = BreakerState.CLOSED
        else:  # STC == 0
            node.node_state = HeimdallNodeState.QUARANTINE
            node.breaker_state = BreakerState.OPEN
            node.quarantine_at_utc = now_utc

        node.last_transition_utc = now_utc
        self._save_state()

        # Log chained audit entry
        event_name = "STC_DECREMENT" if node.stc_budget > 0 else "CIRCUIT_BREAKER_TRIPPED"
        self._append_chained_audit_entry(
            origin_id=origin_id,
            event_type=event_name,
            details={
                "prev_state": prev_state.value,
                "new_state": node.node_state.value,
                "stc_budget": node.stc_budget,
                "breaker_state": node.breaker_state.value,
                "violation": violation_entry,
            },
        )

        LOG.warning(
            f"⚠️ [STC] Origin '{origin_id}' violation ({violation_type.value}): "
            f"STC -> {node.stc_budget} | State: {node.node_state.value} | Breaker: {node.breaker_state.value}"
        )
        return node.node_state, node.breaker_state

    def is_route_allowed(self, origin_id: str) -> bool:
        """
        Determines whether requests from this origin are permitted.
        Returns False if breaker is OPEN or node is in QUARANTINE.
        """
        node = self.nodes.get(origin_id)
        if not node:
            return True
        if node.breaker_state == BreakerState.OPEN or node.node_state == HeimdallNodeState.QUARANTINE:
            return False
        return True

    def reset_origin(self, origin_id: str, operator_signature: str) -> bool:
        """
        Sovereign operator recovery resetting an origin back to HEALTHY with STC=3.
        """
        if origin_id not in self.nodes:
            return False
        node = self.nodes[origin_id]
        prev_state = node.node_state
        node.stc_budget = 3
        node.node_state = HeimdallNodeState.RECOVERED
        node.breaker_state = BreakerState.CLOSED
        now_utc = datetime.now(timezone.utc).isoformat()
        node.last_transition_utc = now_utc

        self._save_state()
        self._append_chained_audit_entry(
            origin_id=origin_id,
            event_type="CIRCUIT_BREAKER_RESET",
            details={
                "operator_signature": operator_signature,
                "prev_state": prev_state.value,
                "new_state": node.node_state.value,
                "stc_budget": node.stc_budget,
            },
        )
        return True

    def get_summary(self) -> Dict[str, Any]:
        """Returns fleet-wide STC and circuit breaker status summary."""
        total = len(self.nodes)
        quarantined = sum(1 for n in self.nodes.values() if n.node_state == HeimdallNodeState.QUARANTINE)
        suspect = sum(1 for n in self.nodes.values() if n.node_state == HeimdallNodeState.SUSPECT)
        observed = sum(1 for n in self.nodes.values() if n.node_state == HeimdallNodeState.OBSERVED)
        healthy = sum(1 for n in self.nodes.values() if n.node_state in (HeimdallNodeState.HEALTHY, HeimdallNodeState.RECOVERED))

        return {
            "total_nodes": total,
            "healthy": healthy,
            "observed": observed,
            "suspect": suspect,
            "quarantined": quarantined,
            "latest_chain_hash": self._last_audit_hash,
            "audit_file": str(self.audit_file),
        }


GLOBAL_STC_CIRCUIT_BREAKER = STCCircuitBreaker()
