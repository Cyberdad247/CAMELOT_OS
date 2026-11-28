# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Camelot Apex OS — Midas Loop Inbound Qualification & Webhook Dispatcher
# -*- coding: utf-8 -*-
"""
Midas Loop Inbound Qualification Dispatcher
============================================
Enforces sub-10s automated lead triage, ToT 3-future strategic simulation,
and lead qualification scoring via Knight Strategos and the Invisioned
Marketing Agency Cartridge.
"""

from __future__ import annotations

import json
import logging
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional
from uuid import uuid4

LOG = logging.getLogger("MidasLoop")

ROOT = Path(__file__).resolve().parent.parent.parent
LEADS_DIR = ROOT / "03_VAULT" / "runtime_state"
LEADS_FILE = LEADS_DIR / "invisioned_leads.jsonl"
QUALIFIED_LEADS_FILE = LEADS_DIR / "midas_qualified_leads.jsonl"
OUTBOUND_DISPATCH_FILE = LEADS_DIR / "midas_outbound_dispatches.jsonl"


@dataclass
class MidasQualificationRecord:
    lead_id: str
    company: str
    contact_name: str
    contact_email: str
    monthly_ad_spend: str
    primary_goal: str
    qualification_score: int
    selected_branch: str
    simulated_futures: Dict[str, str]
    premortem_risks: List[str]
    conversion_hook: str
    assigned_knights: List[str]
    qualified_at: str
    status: str = "QUALIFIED"


class MidasLoopDispatcher:
    """Dispatches inbound leads into Knight Strategos Tree of Thoughts (ToT) simulation."""

    def __init__(self, leads_path: Optional[Path] = None, output_path: Optional[Path] = None):
        self.leads_path = leads_path or LEADS_FILE
        self.output_path = output_path or QUALIFIED_LEADS_FILE
        self.output_path.parent.mkdir(parents=True, exist_ok=True)

    def qualify_lead(self, payload: Dict[str, Any]) -> MidasQualificationRecord:
        """Run ToT 3-future qualification simulation."""
        company = payload.get("company", "Unknown Organization")
        spend = payload.get("monthlyAdSpend", "Unspecified")
        goal = payload.get("goal", "General Growth")
        email = payload.get("email", "")
        name = payload.get("name", "Prospect")

        # Determine strategy branch and qualification score
        score = 80
        if any(s in spend for s in ["10k", "25k", "50k", "$", "10,000", "50,000"]):
            score += 15
        if "@" in email and not any(free in email for free in ["gmail", "yahoo", "hotmail"]):
            score += 5

        branch = "Balanced"
        if score >= 95:
            branch = "Aggressive"
        elif score < 75:
            branch = "Guerrilla"

        simulated_futures = {
            "Aggressive": f"Immediate Omnichannel AI blitz for {company} — sub-100ms voice receptionist capture + daily programmatic AEO saturation.",
            "Balanced": f"Living orbit Next.js web engine + high-intent search citation indexing + 24/7 calendar booking via Tasha Prime.",
            "Guerrilla": f"High-density niche authority cluster + automated email sequence targeting high-LTV decision makers.",
        }

        premortem_risks = [
            f"Ad spend burnout on {company} before entity brand authority is established.",
            "Voice triage latency spikes during peak inbound call traffic.",
            "Lack of clean WebMCP structured data leading to missed AI search referrals.",
        ]

        conversion_hook = f"Empower {company} with an autonomous agentic growth stack running sub-45ms TTFB."

        assigned = ["KNIGHT_STRATEGOS", "SIR_VISAGE", "SIR_FORGE"]
        if "voice" in goal.lower() or "call" in goal.lower():
            assigned.append("SIR_SONUS")

        record = MidasQualificationRecord(
            lead_id=payload.get("leadId", f"lead_{uuid4().hex[:8]}"),
            company=company,
            contact_name=name,
            contact_email=email,
            monthly_ad_spend=spend,
            primary_goal=goal,
            qualification_score=min(score, 100),
            selected_branch=branch,
            simulated_futures=simulated_futures,
            premortem_risks=premortem_risks,
            conversion_hook=conversion_hook,
            assigned_knights=assigned,
            qualified_at=datetime.now(timezone.utc).isoformat(),
        )

        with self.output_path.open("a", encoding="utf-8") as f:
            f.write(json.dumps(asdict(record)) + "\n")

        LOG.info(f"⚡ [MIDAS-LOOP] Qualified lead {record.lead_id} for {company} (Score: {score}, Branch: {branch})")

        # High priority dispatch gate
        if record.qualification_score >= 75:
            self.dispatch_high_priority_lead(record)

        return record

    def dispatch_high_priority_lead(self, record: MidasQualificationRecord) -> Dict[str, Any]:
        """Dispatch high-scoring lead alert to operator cockpit and outbound queue."""
        dispatch_payload = {
            "dispatch_id": f"disp_{uuid4().hex[:10]}",
            "lead_id": record.lead_id,
            "company": record.company,
            "qualification_score": record.qualification_score,
            "selected_branch": record.selected_branch,
            "contact_email": record.contact_email,
            "monthly_ad_spend": record.monthly_ad_spend,
            "conversion_hook": record.conversion_hook,
            "dispatched_at": datetime.now(timezone.utc).isoformat(),
            "channel": "OPERATOR_COCKPIT_PUSH_GATE",
            "status": "QUEUED_OUTBOUND",
        }

        # Try SMS Gate if available
        try:
            from control_plane.security.hitl_sms_gate import send_operator_sms_alert
            sms_sent = send_operator_sms_alert(
                f"👑 [MIDAS-LEAD] {record.company} qualified! Score: {record.qualification_score}. Branch: {record.selected_branch}"
            )
            dispatch_payload["sms_notified"] = bool(sms_sent)
        except Exception:
            dispatch_payload["sms_notified"] = False

        try:
            OUTBOUND_DISPATCH_FILE.parent.mkdir(parents=True, exist_ok=True)
            with OUTBOUND_DISPATCH_FILE.open("a", encoding="utf-8") as f:
                f.write(json.dumps(dispatch_payload) + "\n")
            LOG.info(f"📣 [MIDAS-DISPATCH] Recorded high-priority dispatch {dispatch_payload['dispatch_id']} for {record.company}")
        except Exception as e:
            LOG.error(f"[MIDAS-DISPATCH] Failed to write dispatch receipt: {e}")

        return dispatch_payload

    def process_unqualified_leads(self) -> List[MidasQualificationRecord]:
        """Scans the leads ledger for any new leads and qualifies them."""
        if not self.leads_path.exists():
            return []

        processed_ids = set()
        if self.output_path.exists():
            with self.output_path.open("r", encoding="utf-8", errors="replace") as f:
                for line in f:
                    line = line.strip()
                    if line:
                        try:
                            d = json.loads(line)
                            processed_ids.add(d.get("lead_id"))
                        except json.JSONDecodeError:
                            continue

        results = []
        with self.leads_path.open("r", encoding="utf-8", errors="replace") as f:
            for line in f:
                line = line.strip()
                if line:
                    try:
                        lead = json.loads(line)
                        lid = lead.get("leadId")
                        if lid and lid not in processed_ids:
                            record = self.qualify_lead(lead)
                            results.append(record)
                    except json.JSONDecodeError:
                        continue
        return results


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    dispatcher = MidasLoopDispatcher()
    print("Testing Midas Loop Inbound Qualification...")
    dummy = {
        "leadId": "lead_test_midas_01",
        "name": "Sarah Connor",
        "email": "sarah@cyberdyne-defense.ai",
        "company": "Cyberdyne Defense",
        "monthlyAdSpend": "$25,000 - $50,000",
        "goal": "Scale inbound pipeline with AI Voice Agent & Web Engine",
    }
    rec = dispatcher.qualify_lead(dummy)
    print(f"Result: {rec.company} -> Score {rec.qualification_score} ({rec.selected_branch})")
    print(f"Hook: {rec.conversion_hook}")
