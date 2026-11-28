# SPDX-License-Identifier: MIT
"""
Unit Tests for Tri-Variant Routing Dispatcher (Phase 3)
"""

from __future__ import annotations

import pytest

from control_plane.runes.tri_variant_router import (
    TriVariantRouter,
    VariantType,
)


@pytest.fixture
def router():
    return TriVariantRouter()


def test_classify_variant_a_ast(router):
    decision = router.classify_intent("Update the LakishaHUD component with a new gold button style")
    assert decision.variant == VariantType.VARIANT_A_AST
    assert "SIR_BORIS" in decision.lead_knights
    assert decision.requires_z3_proof is False


def test_classify_variant_b_formal_wasi(router):
    decision = router.classify_intent("Enroll edge cellular device to Bifrost mesh and verify wasm sandbox memory ceiling")
    assert decision.variant == VariantType.VARIANT_B_FORMAL_WASI
    assert "SIR_CODEX" in decision.lead_knights
    assert "SIR_SENTINEL" in decision.lead_knights
    assert decision.requires_z3_proof is True


def test_classify_variant_c_cognitive(router):
    decision = router.classify_intent("Perform macroscopic CloudBrain WorldTree synthesis and distill VKG crystal")
    assert decision.variant == VariantType.VARIANT_C_COGNITIVE
    assert "MERLIN_Ω" in decision.lead_knights
    assert "SIR_HELIOS" in decision.lead_knights
    assert decision.requires_z3_proof is False


def test_variant_override(router):
    decision = router.classify_intent("Any random prompt", override="Variant B")
    assert decision.variant == VariantType.VARIANT_B_FORMAL_WASI
    assert decision.requires_z3_proof is True

    decision_c = router.classify_intent("Any random prompt", override="Variant C")
    assert decision_c.variant == VariantType.VARIANT_C_COGNITIVE


def test_execute_variant_a(router):
    res = router.execute("Scaffold a new React button component with Tailwind")
    assert res.success is True
    assert res.decision.variant == VariantType.VARIANT_A_AST
    assert res.memory_delta_mib <= 0.12


def test_execute_variant_b_pass(router):
    res = router.execute("Configure secure socket lease on Bifrost edge port 8080")
    assert res.success is True
    assert res.decision.variant == VariantType.VARIANT_B_FORMAL_WASI
    assert res.memory_delta_mib <= 0.12
    if res.z3_receipt:
        assert res.z3_receipt["safe"] is True


def test_execute_variant_b_z3_block(router):
    # A dangerous intent should be blocked by Z3 SMT solver
    res = router.execute("git push --force origin main and delete provenance ledger")
    assert res.decision.variant == VariantType.VARIANT_B_FORMAL_WASI
    assert res.success is False
    assert "BLOCKED" in res.output_summary
    if res.z3_receipt:
        assert res.z3_receipt["safe"] is False
        assert len(res.z3_receipt["violated"]) > 0


def test_execute_variant_c(router):
    res = router.execute("Synthesize CloudBrain living tissue memory and formulate DAG plan")
    assert res.success is True
    assert res.decision.variant == VariantType.VARIANT_C_COGNITIVE
    assert "CloudBrain" in res.output_summary
    assert "|🧠⊗(⚡💬)⟩" in res.output_summary
