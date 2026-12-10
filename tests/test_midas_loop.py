from pathlib import Path

import pytest

from control_plane.dispatch.midas_loop import MidasLoopDispatcher


def test_midas_loop_qualification(tmp_path):
    leads_file = tmp_path / "invisioned_leads.jsonl"
    out_file = tmp_path / "midas_qualified_leads.jsonl"

    dispatcher = MidasLoopDispatcher(leads_path=leads_file, output_path=out_file)

    payload = {
        "leadId": "lead_test_001",
        "name": "Bruce Wayne",
        "email": "bruce@wayne-enterprises.corp",
        "company": "Wayne Enterprises",
        "monthlyAdSpend": "$50,000+",
        "goal": "Deploy AI Voice Concierge across global hotels",
    }

    record = dispatcher.qualify_lead(payload)

    assert record.lead_id == "lead_test_001"
    assert record.company == "Wayne Enterprises"
    assert record.qualification_score == 100
    assert record.selected_branch == "Aggressive"
    assert "SIR_SONUS" in record.assigned_knights
    assert "KNIGHT_STRATEGOS" in record.assigned_knights
    assert out_file.exists()

    # Verify JSON persistence
    lines = out_file.read_text(encoding="utf-8").strip().splitlines()
    assert len(lines) == 1
    assert "Wayne Enterprises" in lines[0]


def test_midas_loop_high_priority_dispatch(tmp_path):
    leads_file = tmp_path / "invisioned_leads.jsonl"
    out_file = tmp_path / "midas_qualified_leads.jsonl"
    dispatcher = MidasLoopDispatcher(leads_path=leads_file, output_path=out_file)

    payload = {
        "leadId": "lead_high_002",
        "name": "Tony Stark",
        "email": "tony@stark.io",
        "company": "Stark Industries",
        "monthlyAdSpend": "$50,000+",
        "goal": "Autonomous AI Agent Fleet for Global Outreach",
    }

    record = dispatcher.qualify_lead(payload)
    assert record.qualification_score >= 75

    dispatch_res = dispatcher.dispatch_high_priority_lead(record)
    assert dispatch_res["lead_id"] == "lead_high_002"
    assert dispatch_res["company"] == "Stark Industries"
    assert dispatch_res["status"] == "QUEUED_OUTBOUND"
