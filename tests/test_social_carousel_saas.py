# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""
Tests for Department 3 — Social Mini-SaaS Product Carousel Engine
================================================================
Governance: ECHO ⊕ DAME AURORA // S3_Nano_Squire_26M
Tenant: Lisa's Custom Keychains (LisaCustomKeychains.com)
"""

import pytest

from control_plane.departments.dept3_social_saas import (
    CANONICAL_PALETTE,
    BrandViolationError,
    CustomerReview,
    Department3SocialEngine,
    LisaBrandGuard,
    ProductInput,
    ProductMaterial,
    SocialDropQueue,
)
from control_plane.runes.dag_wave_executor import DAGWaveExecutor


@pytest.fixture
def sample_product():
    return ProductInput(
        id="lisa_brass_01",
        title="TITANIUM & BRASS // EDC KEYCHAIN",
        subtitle="Solid Marine-Grade Brass with 550 Paracord",
        price="$42.00 USD",
        materials=[
            ProductMaterial(name="Solid Brass D-Ring", spec="Forged 3/4-inch marine brass", origin="USA"),
            ProductMaterial(name="550 Paracord", spec="Mil-spec 7-strand nylon core", origin="USA"),
            ProductMaterial(name="Titanium Split Ring", spec="Grade 5 Ti-6Al-4V heat treated", origin="USA"),
        ],
        durability_notes=[
            "550-lb tensile break strength",
            "Saltwater corrosion resistant",
            "Hand-finished in Michigan",
        ],
        drop_number="DROP // 03",
        scarcity_badge="LIMITED TO 35 PIECES",
        review=CustomerReview(
            author="David K.",
            rating=5,
            comment="The weight is perfect and the brass develops a gorgeous patina. Best EDC gear on my belt loop.",
            verified_purchase=True,
            location="Denver, CO",
        ),
        cta_text="CLAIM YOUR PIECE IN BIO",
        brand_handle="@lisascustomkeychains",
    )


class TestBrandGuard:
    def test_approved_colors_pass(self):
        for color in CANONICAL_PALETTE.values():
            assert LisaBrandGuard.validate_color(color) is True

    def test_unapproved_color_rejected(self):
        with pytest.raises(BrandViolationError) as exc_info:
            LisaBrandGuard.validate_color("#FF0055")
        assert "RULE_COLOR_PALETTE_INTEGRITY" in str(exc_info.value)
        assert "#FF0055" in str(exc_info.value)

    def test_approved_fonts_pass(self):
        assert LisaBrandGuard.validate_font("Cinzel, serif") is True
        assert LisaBrandGuard.validate_font("Inter, sans-serif") is True
        assert LisaBrandGuard.validate_font("'JetBrains Mono', monospace") is True

    def test_unapproved_font_rejected(self):
        with pytest.raises(BrandViolationError) as exc_info:
            LisaBrandGuard.validate_font("Comic Sans MS")
        assert "RULE_TYPOGRAPHY_BRUTALIST_LOCK" in str(exc_info.value)

    def test_brand_checksum_deterministic(self):
        chk1 = LisaBrandGuard.get_brand_checksum()
        chk2 = LisaBrandGuard.get_brand_checksum()
        assert chk1 == chk2
        assert len(chk1) == 64

    def test_xml_escaping(self):
        unsafe = '<script>alert("hack & steal")</script>'
        escaped = LisaBrandGuard.escape_xml(unsafe)
        assert "<script>" not in escaped
        assert "&lt;script&gt;" in escaped
        assert "&quot;hack &amp; steal&quot;" in escaped


class TestCarouselGeneratorEngine:
    def test_generates_five_slides(self, sample_product):
        res = Department3SocialEngine.generate_carousel(sample_product)
        assert res.product_id == "lisa_brass_01"
        assert len(res.slides) == 5
        assert res.brand_integrity_verified is True
        assert len(res.brand_checksum) == 64

    def test_slide_roles_and_dimensions(self, sample_product):
        res = Department3SocialEngine.generate_carousel(sample_product)
        expected_roles = [
            "HOOK_COVER",
            "SPECS_MATERIALS",
            "DURABILITY_CRAFT",
            "SOCIAL_PROOF",
            "CALL_TO_ACTION",
        ]
        for idx, slide in enumerate(res.slides):
            assert slide.slide_number == idx + 1
            assert slide.total_slides == 5
            assert slide.role == expected_roles[idx]
            assert slide.width == 1080
            assert slide.height == 1350
            assert 'viewBox="0 0 1080 1350"' in slide.svg_content
            assert len(slide.checksum) == 64

    def test_luxora_gold_and_dark_palette_present(self, sample_product):
        res = Department3SocialEngine.generate_carousel(sample_product)
        for slide in res.slides:
            assert "#D4AF37" in slide.svg_content
            assert "#0B0B0E" in slide.svg_content
            assert "LISA&apos;S CUSTOM KEYCHAINS" in slide.svg_content

    def test_memory_and_latency_bounds(self, sample_product):
        res = Department3SocialEngine.generate_carousel(sample_product)
        assert res.memory_delta_mib <= 0.12  # Strict 0.12 MiB limit
        assert res.execution_time_ms < 500.0  # Fast sub-second execution


class TestSocialDropQueue:
    def test_enqueue_immediate_drop(self):
        q = SocialDropQueue()
        job = q.enqueue_drop(
            product_id="prod_01",
            target_platforms=["INSTAGRAM", "TIKTOK"],
            product_title="Test Keychain",
            caption="Limited drop available now",
            tags=["#edc", "#keychain"],
            carousel_checksum="abcdef123456",
        )
        assert job.id.startswith("job_")
        assert job.status == "PENDING"
        assert len(q.list_jobs()) == 1

    def test_enqueue_scheduled_future_drop(self):
        q = SocialDropQueue()
        future_iso = "2099-01-01T12:00:00+00:00"
        job = q.enqueue_drop(
            product_id="prod_02",
            target_platforms=["PINTEREST"],
            product_title="Future Drop",
            caption="Coming in 2099",
            tags=["#future"],
            carousel_checksum="fedcba654321",
            scheduled_time_iso=future_iso,
        )
        assert job.status == "SCHEDULED"

    def test_process_due_jobs(self):
        q = SocialDropQueue()
        # Enqueue past due job
        past_iso = "2020-01-01T12:00:00+00:00"
        job = q.enqueue_drop(
            product_id="prod_past",
            target_platforms=["INSTAGRAM"],
            product_title="Past Drop",
            caption="Past drop",
            tags=["#past"],
            carousel_checksum="11223344",
            scheduled_time_iso=past_iso,
        )
        assert job.status == "SCHEDULED" or job.status == "PENDING"

        result = q.process_due_jobs()
        assert result["processed"] == 1
        assert job.id in result["dispatched"]

        telemetry = q.get_telemetry()
        assert telemetry["dispatched"] == 1
        assert telemetry["backend"] == "IN_MEMORY_SCARCITY_FALLBACK"


class TestWave3DAGIntegration:
    def test_wave_3_execution_with_dept_3_live_synthesis(self):
        executor = DAGWaveExecutor()
        res = executor.execute_wave_3()
        assert res.wave_number == 3
        assert res.status == "W3_ANTICHINA_FANOUT_COMPLETE"
        dept_3_telemetry = res.telemetry["dept_3_social"]
        assert dept_3_telemetry["lead"] == "Echo ⊕ Dame Aurora"
        assert dept_3_telemetry["squire"] == "S3_Nano_Squire_26M"
        assert dept_3_telemetry["synthesized_slides"] == 5
        assert dept_3_telemetry["brand_integrity_verified"] is True
        assert dept_3_telemetry["engine_status"] == "LIVE_WAVE_3_SYNTHESIZED"
