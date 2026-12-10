# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""
Tests for Department 4 Newsletter Engine & Wave 4 Crucible WASM Proofs
======================================================================
Governance: ANCESTRAL_LOOP ⊕ SIR_SENTINEL ⊕ SIR_BORIS ⊕ SIR_CODEX ⊕ PALADIN_OCTEM
Lattice: CAMELOT_OS_v10001_CYBERTRONIA
Tenant: Lisa's Custom Keychains (LisaCustomKeychains.com)
"""

import time

import pytest

from control_plane.departments.dept4_newsletter_engine import (
    Department4NewsletterEngine,
    NewsletterDraft,
    ProductSpotlight,
    ResearchTopic,
)
from control_plane.runes.dag_wave_executor import DAGWaveExecutor
from control_plane.security.hitl_sms_gate import HitlSmsGate
from control_plane.security.wasm_crucible_verifier import (
    SandboxConstraints,
    WasmCrucibleVerifier,
)


@pytest.fixture
def sample_newsletter_draft():
    return NewsletterDraft(
        issue_number=4,
        issue_code="DISPATCH_04",
        title="THE ART OF INDESTRUCTIBLE EVERYDAY CARRY",
        subtitle="Aerospace Titanium, Hand-Braided Sinew, and Saltwater-Proof Marine Hardware",
        published_date_utc="2026-11-17",
        theme_heading="The Metallurgy of Daily Carry",
        theme_body=(
            "Most commercial keychains fail at the gate ring within six months. We craft our hardware from "
            "solid Ti-6Al-4V Grade 5 titanium, heat-treated to resist deflection under extreme shock loads."
        ),
        theme_principle="Zero-plastic, lifetime field durability, hand-tied in Michigan.",
        spotlight=ProductSpotlight(
            product_id="lisa_ti_brass_01",
            product_name="TITANIUM & BRASS // EDC KEYCHAIN",
            price="$48.00 USD",
            materials_highlight="Grade 5 Ti + 550 Mil-Spec Paracord + Marine Brass",
            drop_badge="LIMITED TO 50 UNITS",
            shop_url="https://lisascustomkeychains.com/products/ti-brass-edc",
        ),
        collector_quote="Unbreakable feel and the gold accents pop in person. Best EDC keychain.",
        collector_author="Marcus T. (Austin, TX)",
    )


class TestDepartment4NewsletterEngine:
    def test_research_topics_retrieval(self):
        topics = Department4NewsletterEngine.get_research_topics()
        assert len(topics) >= 3
        categories = {t.category for t in topics}
        assert "METALLURGY" in categories
        assert "PARACORD_CRAFT" in categories

    def test_render_issue_drafts_markdown_and_html(self, sample_newsletter_draft):
        res = Department4NewsletterEngine.render_issue(
            sample_newsletter_draft,
            request_hitl_approval=False,
        )
        assert res.issue_code == "DISPATCH_04"
        assert res.brand_integrity_verified is True
        assert len(res.brand_checksum) == 64
        # Markdown checks
        assert "# THE ART OF INDESTRUCTIBLE EVERYDAY CARRY" in res.markdown_content
        assert "TITANIUM & BRASS // EDC KEYCHAIN" in res.markdown_content
        assert "$48.00 USD" in res.markdown_content
        # HTML checks
        assert "#0B0B0E" in res.html_content
        assert "#D4AF37" in res.html_content
        assert "Cinzel" in res.html_content
        assert "Inter" in res.html_content

    def test_stage_3_hitl_approval_challenge_generated(self, sample_newsletter_draft):
        sms_gate = HitlSmsGate()
        res = Department4NewsletterEngine.render_issue(
            sample_newsletter_draft,
            sms_gate=sms_gate,
            request_hitl_approval=True,
        )
        assert res.hitl_approval is not None
        assert res.hitl_approval["nonce"].startswith("0x")
        assert res.hitl_approval["risk_score"] == 65
        assert res.hitl_approval["status"] == "PENDING"
        assert "DISPATCH_NEWSLETTER_BLAST" in res.hitl_approval["action"]

    def test_performance_and_memory_bounds(self, sample_newsletter_draft):
        res = Department4NewsletterEngine.render_issue(
            sample_newsletter_draft,
            request_hitl_approval=False,
        )
        assert res.execution_ms < 200.0
        assert res.memory_delta_mib <= 0.05


class TestWasmCrucibleVerifier:
    def test_ast_syntax_validation(self):
        verifier = WasmCrucibleVerifier()
        valid_code = "def add(a, b):\n    return a + b\n"
        is_ok, err = verifier.verify_ast_code(valid_code)
        assert is_ok is True
        assert err is None

        invalid_code = "def broken(\n    return"
        is_ok, err = verifier.verify_ast_code(invalid_code)
        assert is_ok is False
        assert "SyntaxError" in err

    def test_low_risk_small_diff_auto_passes(self):
        verifier = WasmCrucibleVerifier()
        diff = "+ x = 1\n+ y = 2\n"  # 2 lines <= 10 lines, risk 20 < 50
        res = verifier.verify_patch_and_crucible(
            patch_description="LOW_RISK_EDIT",
            code_diff=diff,
            risk_score=20,
        )
        assert res.sandbox_safe is True
        assert res.hitl_required is False
        assert res.z3_model_proven is True

    def test_high_risk_requires_hitl_and_blocks_without_nonce(self):
        verifier = WasmCrucibleVerifier()
        diff = "+ update_batch()\n"
        res = verifier.verify_patch_and_crucible(
            patch_description="HIGH_RISK_ACTION",
            code_diff=diff,
            risk_score=85,
        )
        assert res.hitl_required is True
        assert res.hitl_authorized is False
        assert res.sandbox_safe is False
        assert any("Iron Gate Block" in d for d in res.details)

    def test_large_diff_requires_hitl(self):
        verifier = WasmCrucibleVerifier()
        # 15 lines diff > 10 lines ceiling
        large_diff = "\n".join(f"+ line_{i} = {i}" for i in range(15))
        res = verifier.verify_patch_and_crucible(
            patch_description="LARGE_DIFF",
            code_diff=large_diff,
            risk_score=10,
        )
        assert res.hitl_required is True
        assert res.sandbox_safe is False

    def test_high_risk_passes_with_authorized_nonce(self):
        gate = HitlSmsGate()
        approval = gate.request_approval(
            action_description="APPROVED_HIGH_RISK",
            risk_score=75,
            dispatch_sms=False,
        )
        verifier = WasmCrucibleVerifier()
        verifier.sms_gate = gate

        res = verifier.verify_patch_and_crucible(
            patch_description="APPROVED_HIGH_RISK",
            code_diff="+ verified_mutation()\n",
            risk_score=75,
            approved_nonce=approval.nonce,
        )
        assert res.hitl_required is True
        assert res.hitl_authorized is True
        assert res.sandbox_safe is True
        assert res.z3_model_proven is True


class TestWave3AndWave4DAGIntegration:
    def test_wave_3_and_4_full_dag_execution(self):
        executor = DAGWaveExecutor()
        receipt = executor.execute_all_waves_1_to_5()
        assert receipt.all_waves_passed is True

        # Check Wave 3 Department 4 Telemetry
        w3 = receipt.wave_results[2]
        dept_4_telemetry = w3.telemetry["dept_4_newsletter"]
        assert dept_4_telemetry["lead"] == "Ancestral Loop"
        assert dept_4_telemetry["status"] == "LIVE_WAVE_3_DRAFTED_AND_HITL_GATED"
        assert dept_4_telemetry["issue_code"] == "DISPATCH_04"
        assert dept_4_telemetry["hitl_nonce"].startswith("0x")

        # Check Wave 4 Crucible Telemetry
        w4 = receipt.wave_results[3]
        assert w4.status == "W4_CRUCIBLE_GATED_AND_VERIFIED"
        crucible_telemetry = w4.telemetry["crucible_verification"]
        assert crucible_telemetry["wasm_memory_ceiling_mb"] == 256
        assert crucible_telemetry["microcubic_vm_ceiling_mb"] == 512
        assert crucible_telemetry["sandbox_safe"] is True
