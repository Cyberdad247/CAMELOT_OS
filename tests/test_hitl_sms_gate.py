# SPDX-License-Identifier: MIT

from __future__ import annotations

import time
from pathlib import Path

import pytest

from control_plane.security.hitl_sms_gate import HitlSmsGate, PendingApproval


@pytest.fixture
def sms_gate(tmp_path, monkeypatch):
    state_file = tmp_path / "pending_approvals.json"
    monkeypatch.setattr("control_plane.security.hitl_sms_gate.STATE_FILE", state_file)
    gate = HitlSmsGate(
        bifrost_sms_url="http://mock-bifrost:3001/v1/sms/send",
        operator_phone="+12165550199",
        default_ttl_seconds=60,
    )
    return gate


def test_nonce_generation_format(sms_gate):
    nonce = sms_gate.generate_nonce()
    assert nonce.startswith("0x")
    assert len(nonce) == 8  # "0x" + 6 hex chars


def test_request_approval_lifecycle(sms_gate):
    approval = sms_gate.request_approval(
        action_description="DROP TABLE production_replicas",
        risk_score=95,
        requester_knight="SIR_CODEX",
        dispatch_sms=False,
    )

    assert approval.status == "PENDING"
    assert approval.risk_score == 95
    assert approval.requester_knight == "SIR_CODEX"
    assert sms_gate.check_status(approval.nonce) == "PENDING"

    # Operator sends affirmative SMS reply
    res = sms_gate.handle_incoming_sms(
        from_number="+12165550199",
        text=f"Confirmed authorization //GO {approval.nonce}",
    )

    assert res["success"] is True
    assert res["status"] == "APPROVED"
    assert sms_gate.check_status(approval.nonce) == "APPROVED"


def test_reject_action_lifecycle(sms_gate):
    approval = sms_gate.request_approval(
        action_description="FORCE PUSH TO MAIN",
        risk_score=80,
        requester_knight="SIR_BORIS",
        dispatch_sms=False,
    )

    res = sms_gate.handle_incoming_sms(
        from_number="+12165550199",
        text=f"Negative, aborting //REJECT {approval.nonce}",
    )

    assert res["success"] is True
    assert res["status"] == "REJECTED"
    assert sms_gate.check_status(approval.nonce) == "REJECTED"


def test_replay_attack_prevention(sms_gate):
    approval = sms_gate.request_approval(
        action_description="PURGE INFRASTRUCTURE",
        risk_score=90,
        dispatch_sms=False,
    )

    # First approval succeeds
    sms_gate.handle_incoming_sms(
        from_number="+12165550199",
        text=f"//GO {approval.nonce}",
    )

    # Second attempt must be rejected
    res = sms_gate.handle_incoming_sms(
        from_number="+12165550199",
        text=f"//GO {approval.nonce}",
    )
    assert res["success"] is False
    assert res["reason"] == "NONCE_ALREADY_APPROVED"


def test_expired_nonce_rejection(sms_gate):
    approval = sms_gate.request_approval(
        action_description="SENSITIVE ACCESS",
        risk_score=60,
        ttl_seconds=1,
        dispatch_sms=False,
    )

    # Sleep past expiration
    time.sleep(1.1)

    res = sms_gate.handle_incoming_sms(
        from_number="+12165550199",
        text=f"//GO {approval.nonce}",
    )
    assert res["success"] is False
    assert res["reason"] == "NONCE_EXPIRED"
    assert sms_gate.check_status(approval.nonce) == "EXPIRED"


def test_unknown_nonce(sms_gate):
    res = sms_gate.handle_incoming_sms(
        from_number="+12165550199",
        text="//GO 0xDEADBEEF",
    )
    assert res["success"] is False
    assert res["reason"] == "NONCE_NOT_FOUND"
