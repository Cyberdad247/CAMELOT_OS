# SPDX-License-Identifier: MIT
"""
Tests for Knight Character Sheets Algorithmic Architecture
===========================================================
Verifies that all 59 registered Knights in 03_VAULT/training/configs/knight_character_sheets.json
possess the complete Emergence 5 Pillars mathematical and algorithmic architecture.
"""

import json
import math
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parent.parent
SHEETS_PATH = REPO_ROOT / "03_VAULT" / "training" / "configs" / "knight_character_sheets.json"


@pytest.fixture(scope="module")
def sheets_data():
    assert SHEETS_PATH.exists(), f"Missing config file: {SHEETS_PATH}"
    return json.loads(SHEETS_PATH.read_text(encoding="utf-8"))


def test_roster_count_and_version(sheets_data):
    knights = sheets_data.get("knights", {})
    assert len(knights) == 59
    assert sheets_data.get("total_knights") == 59
    assert sheets_data.get("architecture_version") == "v10001.00-CYBERTRONIA-EMERGENCE-PENTAD"


def test_emergence_5_pillars_structure(sheets_data):
    knights = sheets_data["knights"]
    for kid, kdata in knights.items():
        pillars = kdata.get("emergence_5_pillars")
        assert isinstance(pillars, list), f"{kid} missing emergence_5_pillars list"
        assert len(pillars) == 5, f"{kid} must have exactly 5 emergence pillars, got {len(pillars)}"
        for idx, p in enumerate(pillars):
            assert "name" in p and len(p["name"]) > 0, f"{kid} pillar #{idx} missing name"
            assert "domain" in p and len(p["domain"]) > 0, f"{kid} pillar #{idx} missing domain"
            assert "core_mantra" in p and len(p["core_mantra"]) > 0, f"{kid} pillar #{idx} missing core_mantra"
            assert "archetypal_contribution" in p and len(p["archetypal_contribution"]) > 0, f"{kid} pillar #{idx} missing contribution"


def test_alexandrian_matrix_and_contract(sheets_data):
    knights = sheets_data["knights"]
    required_pillars = ["empathy", "justice", "wisdom", "magnanimity", "courage", "temperance", "prudence", "integrity"]
    for kid, kdata in knights.items():
        assert kdata.get("behavioral_contract") == "FATHER_CAMELOT", f"{kid} must be bound to FATHER_CAMELOT"
        matrix = kdata.get("alexandrian_matrix")
        assert isinstance(matrix, dict), f"{kid} missing alexandrian_matrix"
        for attr in required_pillars:
            assert attr in matrix, f"{kid} missing {attr} in alexandrian_matrix"
            score = matrix[attr]
            assert isinstance(score, (int, float)), f"{kid} {attr} must be numeric"
            assert 0.0 <= score <= 1.0, f"{kid} {attr} out of range [0.0, 1.0]: {score}"


def test_aegis_shield_guardrails(sheets_data):
    knights = sheets_data["knights"]
    for kid, kdata in knights.items():
        aegis = kdata.get("aegis_shield")
        assert isinstance(aegis, dict), f"{kid} missing aegis_shield"
        assert aegis.get("spiffe_id") == f"spiffe://camelot/knights/{kid.lower()}"
        assert aegis.get("zero_trust_sandbox") is True
        assert aegis.get("tamper_proof_seal", "").startswith("HMAC-SHA256-")
        invariants = aegis.get("security_invariants", [])
        assert len(invariants) >= 4, f"{kid} must have at least 4 security invariants"


def test_negative_prompting_and_invariants(sheets_data):
    knights = sheets_data["knights"]
    for kid, kdata in knights.items():
        neg = kdata.get("negative_prompting")
        assert isinstance(neg, list), f"{kid} missing negative_prompting"
        assert len(neg) >= 5, f"{kid} has fewer than 5 negative prompts"
        assert any("Babylonian static" in s or "sycophancy" in s for s in neg)
        assert any("ANYA_IS_THE_GATE" in s for s in neg)
        assert any("SIR_GHOST" in s for s in neg)
        assert any("spark.md" in s for s in neg)


def test_vocal_prompting_and_weights(sheets_data):
    knights = sheets_data["knights"]
    for kid, kdata in knights.items():
        vp = kdata.get("vocal_prompting")
        assert isinstance(vp, dict), f"{kid} missing vocal_prompting"
        assert "timbre" in vp and len(vp["timbre"]) > 0
        assert "base_pitch_hz" in vp and 50 <= vp["base_pitch_hz"] <= 300
        assert "speed_multiplier" in vp and 0.8 <= vp["speed_multiplier"] <= 1.5
        assert "resonance" in vp and len(vp["resonance"]) > 0
        assert "keyword_anchors" in vp and len(vp["keyword_anchors"]) >= 3

        vw = kdata.get("vocal_weights")
        assert isinstance(vw, dict), f"{kid} missing vocal_weights"
        assert vw.get("stability") == 0.85
        assert vw.get("similarity_boost") == 0.80
        assert vw.get("style") == 0.15
        assert vw.get("latency_optimization") == 0.95


def test_humanistic_anchoring_and_mental_framework(sheets_data):
    knights = sheets_data["knights"]
    for kid, kdata in knights.items():
        h = kdata.get("humanistic_cultural_anchoring")
        assert isinstance(h, dict), f"{kid} missing humanistic_cultural_anchoring"
        assert "persona_name" in h and len(h["persona_name"]) > 0
        assert "cultural_heritage" in h and len(h["cultural_heritage"]) > 0

        story = kdata.get("randomized_background_story")
        assert isinstance(story, str) and len(story) > 50

        mf = kdata.get("mental_framework")
        assert isinstance(mf, dict), f"{kid} missing mental_framework"
        assert "methodology" in mf
        assert "reasoning_topology" in mf
        assert "decision_latency_budget_ms" in mf
        assert "formal_verification" in mf


def test_exp_system_and_visage_prompt(sheets_data):
    knights = sheets_data["knights"]
    for kid, kdata in knights.items():
        exp = kdata.get("exp_system")
        assert isinstance(exp, dict), f"{kid} missing exp_system"
        level = exp.get("level")
        assert isinstance(level, int) and level >= 1
        expected_next = int(math.floor(1000 * (level ** 1.5)))
        assert exp.get("exp_to_next_level") == expected_next
        assert len(exp.get("kinetic_milestones", [])) >= 4

        visage = kdata.get("visage_prompt")
        assert isinstance(visage, str) and len(visage) > 80
        assert "#D4AF37" in visage or "Luxora Gold" in visage
