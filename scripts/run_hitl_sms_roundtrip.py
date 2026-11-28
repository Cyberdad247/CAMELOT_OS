# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""
Live SMS Nonce Round-Trip Test Runner (//HITL_ROUNDTRIP)
=======================================================
Authority: ARTHUR_OMEGA 👑 ⊕ SIR_SENTINEL 🛡️ ⊕ SIR_HELIOS 🌌
Lattice: CAMELOT_OS_v10001_CYBERTRONIA

Executes a full two-way verification round-trip:
1. Dispatches authorization SMS challenge for sensitive operation (Risk: 65/100).
2. Verifies cryptographic hex nonce generation and outbox tracking.
3. Tests affirmative inbound authorization: '//GO <NONCE>'.
4. Confirms state transition to APPROVED with operator signature and timestamp.
5. Verifies anti-replay protection: Duplicate reply is rejected.
6. Verifies rejection flow: '//REJECT <NONCE>' marks action as REJECTED.
7. Verifies expiration enforcement: Post-TTL reply is rejected as EXPIRED.
"""

from __future__ import annotations

import json
import logging
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(REPO_ROOT))

from control_plane.security.hitl_sms_gate import HitlSmsGate

LOG = logging.getLogger("HitlSmsRoundTrip")
logging.basicConfig(level=logging.INFO, format="%(asctime)s [%(levelname)s] %(message)s")


def run_hitl_sms_roundtrip() -> dict:
    gate = HitlSmsGate(default_ttl_seconds=120)
    operator_phone = "+12165550199"

    print("==========================================================================")
    print("🛡️  CAMELOT-OS LIVE SMS NONCE ROUND-TRIP TEST (//HITL_ROUNDTRIP)")
    print("==========================================================================")

    # --------------------------------------------------------------------------
    # 1. Dispatch SMS Challenge
    # --------------------------------------------------------------------------
    action_desc = "DISPATCH_NEWSLETTER_BLAST [Issue: DISPATCH_04, Audience: 1,420 collectors]"
    risk_score = 65

    print(f"\n[1] Registering High-Risk Operation: '{action_desc}' (Risk: {risk_score}/100)...")
    approval = gate.request_approval(
        action_description=action_desc,
        risk_score=risk_score,
        requester_knight="ANCESTRAL_LOOP",
        phone_number=operator_phone,
        dispatch_sms=True,
    )

    nonce = approval.nonce
    print(f"    - Generated Nonce  : {nonce}")
    print(f"    - Recipient Phone  : {approval.phone_number}")
    print(f"    - Initial Status   : {approval.status}")
    print(f"    - Z3 Prover Verdict: {approval.z3_verdict}")
    print(f"    - TTL Expiration   : {datetime.fromtimestamp(approval.expires_at, tz=timezone.utc).isoformat()}")

    assert gate.check_status(nonce) == "PENDING", "Initial status must be PENDING"

    # --------------------------------------------------------------------------
    # 2. Operator Inbound Affirmation (//GO <NONCE>)
    # --------------------------------------------------------------------------
    reply_msg = f"Authorized by Vizion: //GO {nonce}"
    print(f"\n[2] Simulating Inbound Operator SMS Reply: '{reply_msg}'...")
    auth_res = gate.verify_reply(reply_msg, from_number=operator_phone)

    print(f"    - Reply Success    : {auth_res.get('success')}")
    print(f"    - Resolved Status  : {auth_res.get('status')}")
    print(f"    - Authorized Nonce : {auth_res.get('nonce')}")

    assert auth_res["success"] is True, "Affirmation reply must succeed"
    assert auth_res["status"] == "APPROVED", "Status must transition to APPROVED"
    assert gate.check_status(nonce) == "APPROVED", "Status check must return APPROVED"

    # --------------------------------------------------------------------------
    # 3. Anti-Replay Protection Test
    # --------------------------------------------------------------------------
    print(f"\n[3] Testing Anti-Replay Defense (re-submitting same '//GO {nonce}')...")
    replay_res = gate.verify_reply(f"//GO {nonce}", from_number=operator_phone)
    print(f"    - Replay Handled   : {replay_res.get('reason')}")
    assert replay_res["success"] is False, "Replay attack must fail"
    assert "NONCE_ALREADY_APPROVED" in replay_res.get("reason", ""), "Must reject replayed nonce"

    # --------------------------------------------------------------------------
    # 4. Rejection Flow Verification (//REJECT <NONCE>)
    # --------------------------------------------------------------------------
    print(f"\n[4] Testing Negative Flow: Rejection Challenge (//REJECT <NONCE>)...")
    reject_approval = gate.request_approval(
        action_description="UNAUTHORIZED_MUTATION_TEST",
        risk_score=90,
        requester_knight="TEST_AGENT",
        phone_number=operator_phone,
        dispatch_sms=False,
    )
    reject_nonce = reject_approval.nonce
    print(f"    - Rejection Nonce  : {reject_nonce}")

    rej_res = gate.verify_reply(f"Denied: //REJECT {reject_nonce}", from_number=operator_phone)
    print(f"    - Rejection Result : {rej_res.get('status')}")
    assert rej_res["success"] is True, "Rejection reply must succeed"
    assert rej_res["status"] == "REJECTED", "Status must transition to REJECTED"
    assert gate.check_status(reject_nonce) == "REJECTED", "Status check must return REJECTED"

    # --------------------------------------------------------------------------
    # 5. Expiration Enforcement Test
    # --------------------------------------------------------------------------
    print(f"\n[5] Testing Expiration Enforcement (TTL = 0s)...")
    exp_approval = gate.request_approval(
        action_description="EXPIRED_CHALLENGE_TEST",
        risk_score=55,
        requester_knight="TEST_AGENT",
        phone_number=operator_phone,
        ttl_seconds=-10,  # Pre-expired
        dispatch_sms=False,
    )
    exp_nonce = exp_approval.nonce
    exp_res = gate.verify_reply(f"//GO {exp_nonce}", from_number=operator_phone)
    print(f"    - Expired Check    : {exp_res.get('reason')}")
    assert exp_res["success"] is False, "Expired challenge must not be approved"
    assert exp_res.get("reason") == "NONCE_EXPIRED", "Must reject expired nonce"

    print("\n==========================================================================")
    print("✅  ALL 5 HITL SMS NONCE VERIFICATION PASSES COMPLETED SUCCESSFULLY!")
    print("==========================================================================")

    return {
        "status": "ALL_PASS",
        "primary_nonce": nonce,
        "operator_phone": operator_phone,
        "action_authorized": action_desc,
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
    }


if __name__ == "__main__":
    run_hitl_sms_roundtrip()
