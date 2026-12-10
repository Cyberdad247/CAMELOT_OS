# SPDX-License-Identifier: MIT
"""
Pytest suite for Acoustic Triple-QFT Renormalization & Chameleon Softmax Router.
"""

import math

from control_plane.voice.acoustic_triple_qft import AcousticTripleQFTFilter
from control_plane.voice.chameleon_router import KNIGHT_ACOUSTIC_PROFILES, ChameleonRouter


def test_acoustic_triple_qft_hesitation_stripping():
    qft = AcousticTripleQFTFilter()
    raw = "uh um we need to like analyze the code er please"
    res = qft.process(raw)

    cleaned_words = res.cleaned_transcript.lower().split()
    for marker in ("uh", "um", "like", "er"):
        assert marker not in cleaned_words, f"Marker '{marker}' not stripped"
    assert "analyze the code please" in res.cleaned_transcript


def test_acoustic_triple_qft_stutter_deduplication():
    qft = AcousticTripleQFTFilter()
    raw = "deploy deploy the the service to the mesh"
    res = qft.process(raw)
    assert "deploy deploy" not in res.cleaned_transcript
    assert "the the" not in res.cleaned_transcript
    assert "deploy the service to the mesh" == res.cleaned_transcript


def test_acoustic_triple_qft_vector_normalization():
    qft = AcousticTripleQFTFilter()
    res = qft.process("run telemetry audit on sentinel nodes")
    assert len(res.intent_vector_24d) == 24
    norm = math.sqrt(sum(x * x for x in res.intent_vector_24d))
    assert abs(norm - 1.0) < 1e-4


def test_chameleon_router_telemetry_routing():
    router = ChameleonRouter(temperature=0.35)
    decision = router.route_voice_transcript("telemetry and cloudbrain status of sir helios")
    assert decision.selected_knight_id == "SIR_HELIOS"
    assert decision.confidence > 0.40
    assert "SIR_HELIOS" in decision.symbolect_glyph


def test_chameleon_router_kinetic_routing():
    router = ChameleonRouter(temperature=0.35)
    decision = router.route_voice_transcript("implement the rust wasm logic and test with z3")
    assert decision.selected_knight_id == "SIR_CODEX"
    assert decision.confidence > 0.40


def test_chameleon_router_profiles_complete():
    for knight_id, profile in KNIGHT_ACOUSTIC_PROFILES.items():
        assert len(profile.specialization_vector_24d) == 24
        assert profile.base_pitch_hz > 50
        assert profile.speech_cadence_wpm > 80
        assert profile.formant_shift_multiplier > 0.5


def test_chameleon_router_prompt_framework_binding():
    router = ChameleonRouter(temperature=0.35)
    decision = router.route_voice_transcript("implement the rust wasm logic and test with z3")
    assert decision.selected_knight_id == "SIR_CODEX"
    assert "prompt_framework" in dir(decision)
    assert decision.prompt_framework.get("framework") == "PAL"
    assert decision.prompt_framework.get("grade") == 0.95

