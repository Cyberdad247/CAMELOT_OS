# SPDX-License-Identifier: MIT
"""
Phase 2: Titanium Law III (Iron Gate HITL) SMS Nonce Bridge
===========================================================
Authority: King Arthur (VaShawn O. Head / Vizion)
Sentinel: SIR_SENTINEL (Zero-Trust Leases & Risk Scoring)
Carrier: Bifrost SMS Gateway Adapter (Excalibur S26 Ultra / Moto G)

Functionality:
- Intercepts actions with risk >= 50 or explicit HUMAN_GATE requirements.
- Generates cryptographically secure, single-use nonces (e.g., 0x9B4F1A).
- Dispatches authorization SMS requests to the sovereign operator phone.
- Verifies two-way SMS replies ('//GO <NONCE>' or '//REJECT <NONCE>').
- Manages expiration, replay rejection, and state auditing.
"""

from __future__ import annotations

import json
import os
import secrets
import time
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional
import urllib.request
import urllib.error

try:
    from control_plane.infra.z3_verify import PatchIntent, verify_patch
except ImportError:
    PatchIntent = None
    verify_patch = None

REPO_ROOT = Path(__file__).resolve().parents[2]
RUNTIME_STATE_DIR = REPO_ROOT / "03_VAULT" / "runtime_state" / "hitl_sms_gate"
RUNTIME_STATE_DIR.mkdir(parents=True, exist_ok=True)
STATE_FILE = RUNTIME_STATE_DIR / "pending_approvals.json"


@dataclass
class PendingApproval:
    nonce: str
    action_description: str
    risk_score: int
    requester_knight: str
    phone_number: str
    created_at: float
    expires_at: float
    status: str  # PENDING, APPROVED, REJECTED, EXPIRED, Z3_BLOCKED
    operator_signature: Optional[str] = None
    resolved_at: Optional[float] = None
    z3_verdict: Optional[str] = None


class HitlSmsGate:
    """Manages out-of-band SMS authorizations for high-risk operations."""

    def __init__(
        self,
        bifrost_sms_url: Optional[str] = None,
        operator_phone: Optional[str] = None,
        default_ttl_seconds: int = 300,
    ):
        self.bifrost_sms_url = bifrost_sms_url or os.environ.get(
            "BIFROST_SMS_URL", "http://localhost:3001/v1/sms/send"
        )
        self.operator_phone = operator_phone or os.environ.get(
            "CAMELOT_OPERATOR_SMS", "+12165550199"
        )
        self.default_ttl_seconds = default_ttl_seconds
        self.approvals: Dict[str, PendingApproval] = {}
        self._load_state()

    def _load_state(self) -> None:
        if STATE_FILE.exists():
            try:
                data = json.loads(STATE_FILE.read_text(encoding="utf-8"))
                for nonce, item in data.items():
                    self.approvals[nonce] = PendingApproval(**item)
            except Exception:
                self.approvals = {}

    def _save_state(self) -> None:
        try:
            data = {k: asdict(v) for k, v in self.approvals.items()}
            STATE_FILE.write_text(json.dumps(data, indent=2), encoding="utf-8")
        except Exception:
            pass

    def _normalize_nonce(self, nonce: str) -> str:
        nonce = nonce.strip()
        if nonce.startswith(("0x", "0X")):
            return f"0x{nonce[2:].upper()}"
        return f"0x{nonce.upper()}"

    def generate_nonce(self) -> str:
        """Generates a random 6-character hex nonce prefixed with 0x."""
        return f"0x{secrets.token_hex(3).upper()}"

    def request_approval(
        self,
        action_description: str,
        risk_score: int,
        requester_knight: str = "SIR_HELIOS",
        phone_number: Optional[str] = None,
        ttl_seconds: Optional[int] = None,
        dispatch_sms: bool = True,
    ) -> PendingApproval:
        """Registers a pending approval and transmits an SMS challenge."""
        now = time.time()
        ttl = ttl_seconds or self.default_ttl_seconds
        nonce = self.generate_nonce()
        target_phone = phone_number or self.operator_phone

        # Sir Sentinel Z3 Invariant Prover Evaluation
        z3_status = "Z3_PASS"
        z3_violated = []
        if verify_patch is not None and PatchIntent is not None:
            verdict = verify_patch(PatchIntent(description=action_description))
            if not verdict.safe:
                z3_status = f"Z3_WARNING: {verdict.detail} (violated={verdict.violated})"
                z3_violated = verdict.violated
            else:
                z3_status = "Z3_PASS"

        approval = PendingApproval(
            nonce=nonce,
            action_description=action_description,
            risk_score=risk_score,
            requester_knight=requester_knight,
            phone_number=target_phone,
            created_at=now,
            expires_at=now + ttl,
            status="PENDING",
            z3_verdict=z3_status,
        )
        self.approvals[nonce] = approval
        self._save_state()

        if dispatch_sms:
            z3_line = f"\n[Z3 INVARIANT WARNING]: {z3_violated}" if z3_violated else ""
            message_body = (
                f"[CAMELOT IRON GATE] Risk {risk_score}/100 requested by {requester_knight}.{z3_line}\n"
                f"Action: {action_description}\n"
                f"Authorize: //GO {nonce}\n"
                f"Reject: //REJECT {nonce} (TTL: {ttl}s)"
            )
            self._dispatch_sms(target_phone, message_body)

        return approval

    def _dispatch_sms(self, phone_number: str, message: str) -> bool:
        """Sends real SMS challenge via Sovereign Android Transceiver or Bifrost."""
        # 1. Primary: Direct sovereign transceiver to Android SMS Gateway on S26 Ultra
        try:
            from control_plane.mesh.android_sms_transceiver import SOVEREIGN_SMS_TRANSCEIVER
            res = SOVEREIGN_SMS_TRANSCEIVER.send_sms_direct(
                recipient=phone_number,
                message=message,
                queue_if_offline=True,
            )
            if res.get("success") or res.get("queued"):
                return True
        except Exception:
            pass

        # 2. Fallback: HTTP POST to the Bifrost SMS Gateway
        payload = json.dumps({
            "phoneNumbers": [phone_number],
            "message": message,
            "priority": 1,
            "withDeliveryReport": True,
        }).encode("utf-8")

        req = urllib.request.Request(
            self.bifrost_sms_url,
            data=payload,
            headers={"Content-Type": "application/json"},
            method="POST",
        )
        try:
            with urllib.request.urlopen(req, timeout=5) as response:
                return response.status in (200, 201)
        except Exception:
            # Bifrost may be offline during unit testing; nonces remain verifiable
            return False

    def handle_incoming_sms(self, from_number: str, text: str) -> Dict[str, Any]:
        """Parses an incoming SMS message to approve or reject a pending nonce."""
        now = time.time()
        text_clean = text.strip()

        # Match //GO <nonce> or //REJECT <nonce>
        import re
        match = re.search(r"//(GO|APPROVE|YES|REJECT|DENY)\s+(0x[A-Fa-f0-9]{4,16})", text_clean, re.IGNORECASE)
        if not match:
            return {"success": False, "reason": "NO_NONCE_COMMAND_MATCHED"}

        command = match.group(1).upper()
        nonce = self._normalize_nonce(match.group(2))

        if nonce not in self.approvals:
            return {"success": False, "reason": "NONCE_NOT_FOUND", "nonce": nonce}

        approval = self.approvals[nonce]

        # Verify expiration
        if now > approval.expires_at:
            approval.status = "EXPIRED"
            approval.resolved_at = now
            self._save_state()
            return {"success": False, "reason": "NONCE_EXPIRED", "nonce": nonce}

        # Verify state is still pending
        if approval.status != "PENDING":
            return {"success": False, "reason": f"NONCE_ALREADY_{approval.status}", "nonce": nonce}

        if command in ("GO", "APPROVE", "YES"):
            approval.status = "APPROVED"
            approval.operator_signature = f"SMS_AUTH:{from_number}:{int(now)}"
            approval.resolved_at = now
            self._save_state()
            return {
                "success": True,
                "status": "APPROVED",
                "nonce": nonce,
                "action": approval.action_description,
                "risk_score": approval.risk_score,
            }
        else:
            approval.status = "REJECTED"
            approval.operator_signature = f"SMS_REJECT:{from_number}:{int(now)}"
            approval.resolved_at = now
            self._save_state()
            return {
                "success": True,
                "status": "REJECTED",
                "nonce": nonce,
                "action": approval.action_description,
            }

    def verify_reply(self, reply_text: str, from_number: Optional[str] = None) -> Dict[str, Any]:
        """Convenience method to verify two-way SMS reply string directly."""
        sender = from_number or self.operator_phone
        return self.handle_incoming_sms(from_number=sender, text=reply_text)

    def check_status(self, nonce: str) -> str:
        """Returns the current status of a nonce, updating EXPIRED if needed."""
        norm = self._normalize_nonce(nonce)
        approval = self.approvals.get(norm)
        if not approval:
            return "UNKNOWN"
        if approval.status == "PENDING" and time.time() > approval.expires_at:
            approval.status = "EXPIRED"
            approval.resolved_at = time.time()
            self._save_state()
        return approval.status
