#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""
Chameleon Handshake Protocol & Softmax Persona Router (Python Control Plane)
Part of Camelot-OS v10001-CYBERTRONIA // Multivoice-Router PWA Ecosystem

Implements the mathematical routing function:
    P(Agent_i | Q) = exp(v_hat · W_i / tau) / sum_j exp(v_hat · W_j / tau)

Binds the Acoustic Triple-QFT Renormalization pipeline directly to Knight Persona
selection and dynamic acoustic formant/pitch parameters under the 4GB edge compute envelope.

Architecture: docs/architecture/2026-11-12-multivoice-router-pwa-vertical-slice.md
"""

from __future__ import annotations

import argparse
import math
import sys
from dataclasses import dataclass, field
from typing import Any, Dict, List, Tuple

from control_plane.voice.acoustic_triple_qft import AcousticTripleQFTFilter, QFTResult


@dataclass(frozen=True)
class PersonaAcousticProfile:
    knight_id: str
    name: str
    domain: str
    base_pitch_hz: float
    pitch_offset_semitones: float
    formant_shift_multiplier: float
    speech_cadence_wpm: float
    vfs_path: str
    specialization_vector_24d: List[float]


@dataclass(frozen=True)
class SoftmaxRoutingDecision:
    selected_knight_id: str
    confidence: float
    probabilities: Dict[str, float]
    base_pitch_hz: float
    pitch_offset_semitones: float
    formant_shift_multiplier: float
    speech_cadence_wpm: float
    symbolect_glyph: str
    qft_result: QFTResult
    prompt_framework: Dict[str, Any] = field(default_factory=dict)
    speech_schema: Dict[str, Any] = field(default_factory=dict)


def load_knight_speech_schema(knight_id: str) -> Dict[str, Any]:
    """Load and parse speech.md for knight if available in world_tree or vfs."""
    import re
    from pathlib import Path

    slug = knight_id.lower().replace("≡", "").replace(" ", "_")
    candidates = [
        Path(f"world_tree/{slug}/speech.md"),
        Path(f"vfs/worldtree/knights/{slug}/speech.md"),
        Path(f"world_tree/generic/{slug}/speech.md"),
    ]
    for p in candidates:
        if p.exists():
            try:
                content = p.read_text(encoding="utf-8")
                match = re.search(r"^---\s*\n(.*?)\n---", content, re.DOTALL)
                if match:
                    frontmatter = match.group(1)
                    res: Dict[str, Any] = {}
                    for line in frontmatter.splitlines():
                        if ":" in line and not line.strip().startswith("-"):
                            k, v = line.split(":", 1)
                            val = v.strip()
                            if val:
                                try:
                                    res[k.strip()] = float(val) if "." in val else int(val)
                                except ValueError:
                                    res[k.strip()] = val
                    return res
            except Exception:
                pass
    return {}


def get_knight_prompt_framework(knight_id: str, intent_text: str) -> Dict[str, Any]:
    """Query APEE v6.1 compiler for optimal prompt framework bound to the selected knight."""
    try:
        import importlib
        compiler_mod = importlib.import_module("01_KERNEL.titan.memory.compiler")
        compiler_inst = compiler_mod.AnyaCompiler()
        return compiler_inst.framework_matching(intent_text, knight_id=knight_id)
    except Exception as e:
        return {
            "framework": "Scaffolding" if "OMEGA" in knight_id else "ReAct",
            "grade": 0.90,
            "description": "Fallback framework",
            "justification": f"Auto-selected for {knight_id} (fallback: {e})",
        }


KNIGHT_ACOUSTIC_PROFILES: Dict[str, PersonaAcousticProfile] = {
    "MERLIN_OMEGA": PersonaAcousticProfile(
        knight_id="MERLIN_OMEGA",
        name="Merlin_Ω",
        domain="Reasoning & System-2 DAG",
        base_pitch_hz=110.0,
        pitch_offset_semitones=-2.0,
        formant_shift_multiplier=0.92,
        speech_cadence_wpm=140.0,
        vfs_path="vfs://worldtree/knights/merlin_omega/",
        specialization_vector_24d=[
            1.0, 0.2, 0.2, 0.3, 0.1, 0.1, 0.2, 0.1, 0.1,
            0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05
        ],
    ),
    "ANYA_OMEGA": PersonaAcousticProfile(
        knight_id="ANYA_OMEGA",
        name="Anya_Ω",
        domain="Modality Hypervisor & Entropy Gate",
        base_pitch_hz=210.0,
        pitch_offset_semitones=1.5,
        formant_shift_multiplier=1.08,
        speech_cadence_wpm=175.0,
        vfs_path="vfs://worldtree/knights/anya_omega/",
        specialization_vector_24d=[
            0.2, 1.0, 0.3, 0.2, 0.1, 0.1, 0.1, 0.1, 0.1,
            0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05
        ],
    ),
    "SIR_HELIOS": PersonaAcousticProfile(
        knight_id="SIR_HELIOS",
        name="Sir Helios ≡ Helio",
        domain="Sovereign Spire Sentinel & CloudBrain",
        base_pitch_hz=135.0,
        pitch_offset_semitones=0.0,
        formant_shift_multiplier=1.0,
        speech_cadence_wpm=160.0,
        vfs_path="vfs://worldtree/knights/sir_helios/",
        specialization_vector_24d=[
            0.2, 0.3, 1.0, 0.2, 0.1, 0.1, 0.3, 0.1, 0.2,
            0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05
        ],
    ),
    "SIR_CODEX": PersonaAcousticProfile(
        knight_id="SIR_CODEX",
        name="Sir Codex",
        domain="Kinetic Implementer & Z3 Logic Prover",
        base_pitch_hz=125.0,
        pitch_offset_semitones=-1.0,
        formant_shift_multiplier=0.95,
        speech_cadence_wpm=165.0,
        vfs_path="vfs://worldtree/knights/sir_codex/",
        specialization_vector_24d=[
            0.3, 0.2, 0.2, 1.0, 0.1, 0.1, 0.1, 0.1, 0.1,
            0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05
        ],
    ),
    "SIR_BORIS": PersonaAcousticProfile(
        knight_id="SIR_BORIS",
        name="Sir Boris",
        domain="Lead Architect & Brutalist UI/UX Conductor",
        base_pitch_hz=140.0,
        pitch_offset_semitones=0.5,
        formant_shift_multiplier=1.02,
        speech_cadence_wpm=155.0,
        vfs_path="vfs://worldtree/knights/sir_boris/",
        specialization_vector_24d=[
            0.1, 0.1, 0.1, 0.1, 1.0, 0.1, 0.1, 0.4, 0.1,
            0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05
        ],
    ),
    "LADY_APIS": PersonaAcousticProfile(
        knight_id="LADY_APIS",
        name="Lady Apis",
        domain="Swarm & Bio-Kinetic Horde Forager",
        base_pitch_hz=195.0,
        pitch_offset_semitones=1.0,
        formant_shift_multiplier=1.05,
        speech_cadence_wpm=180.0,
        vfs_path="vfs://worldtree/knights/lady_apis/",
        specialization_vector_24d=[
            0.1, 0.1, 0.2, 0.1, 0.1, 1.0, 0.2, 0.1, 0.1,
            0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05
        ],
    ),
    "LADY_MNEMOSYNE": PersonaAcousticProfile(
        knight_id="LADY_MNEMOSYNE",
        name="Lady Mnemosyne",
        domain="WorldTree Memory & CRDT Synchronizer",
        base_pitch_hz=180.0,
        pitch_offset_semitones=0.8,
        formant_shift_multiplier=1.04,
        speech_cadence_wpm=150.0,
        vfs_path="vfs://worldtree/knights/lady_mnemosyne/",
        specialization_vector_24d=[
            0.2, 0.1, 0.3, 0.1, 0.1, 0.2, 1.0, 0.1, 0.1,
            0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05
        ],
    ),
    "SIR_VISAGE": PersonaAcousticProfile(
        knight_id="SIR_VISAGE",
        name="Sir Visage & Hydron",
        domain="Luxury Brutalism & WebGPU Shell",
        base_pitch_hz=130.0,
        pitch_offset_semitones=-0.5,
        formant_shift_multiplier=0.98,
        speech_cadence_wpm=150.0,
        vfs_path="vfs://worldtree/knights/sir_visage/",
        specialization_vector_24d=[
            0.1, 0.1, 0.1, 0.2, 0.4, 0.1, 0.1, 1.0, 0.1,
            0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05
        ],
    ),
    "SIR_SONUS": PersonaAcousticProfile(
        knight_id="SIR_SONUS",
        name="Sir Sonus",
        domain="Multivoice Audio Routing & Acoustic DSP",
        base_pitch_hz=150.0,
        pitch_offset_semitones=0.2,
        formant_shift_multiplier=1.01,
        speech_cadence_wpm=160.0,
        vfs_path="vfs://worldtree/knights/sir_sonus/",
        specialization_vector_24d=[
            0.1, 0.1, 0.2, 0.1, 0.1, 0.1, 0.1, 0.1, 1.0,
            0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05
        ],
    ),
}


def normalize_vector(v: List[float]) -> List[float]:
    """Normalize vector to unit L2 length."""
    norm = math.sqrt(sum(x * x for x in v))
    if norm < 1e-9:
        uniform = 1.0 / math.sqrt(len(v))
        return [uniform] * len(v)
    return [x / norm for x in v]


def dot_product(a: List[float], b: List[float]) -> float:
    """Compute dot product between two vectors."""
    return sum(x * y for x, y in zip(a, b))


class ChameleonRouter:
    """Softmax Persona Router and Voice Modulation Controller."""

    def __init__(self, temperature: float = 0.35) -> None:
        self.temperature = temperature
        self.qft_filter = AcousticTripleQFTFilter(vector_dim=24, temperature=temperature)

    def route_intent_vector(self, intent_vector_24d: List[float], qft_res: QFTResult) -> SoftmaxRoutingDecision:
        """Route 24D intent vector to winning Knight persona via softmax."""
        v_hat = normalize_vector(intent_vector_24d)
        logits: List[Tuple[PersonaAcousticProfile, float]] = []
        max_logit = -float("inf")

        for profile in KNIGHT_ACOUSTIC_PROFILES.values():
            w_norm = normalize_vector(profile.specialization_vector_24d)
            dot = dot_product(v_hat, w_norm)
            logit = dot / self.temperature
            logits.append((profile, logit))
            if logit > max_logit:
                max_logit = logit

        # Numerically stable softmax
        sum_exp = 0.0
        exp_entries: List[Tuple[PersonaAcousticProfile, float]] = []
        for profile, logit in logits:
            ev = math.exp(logit - max_logit)
            sum_exp += ev
            exp_entries.append((profile, ev))

        probabilities: Dict[str, float] = {}
        best_profile = list(KNIGHT_ACOUSTIC_PROFILES.values())[0]
        max_prob = -1.0

        for profile, ev in exp_entries:
            prob = ev / (sum_exp if sum_exp > 0 else 1.0)
            rounded = round(prob, 4)
            probabilities[profile.knight_id] = rounded
            if prob > max_prob:
                max_prob = prob
                best_profile = profile

        glyph = f"[⚙️ Persona={best_profile.knight_id} | P={(max_prob * 100):.1f}%]"

        speech_schema = load_knight_speech_schema(best_profile.knight_id)
        prompt_framework = get_knight_prompt_framework(best_profile.knight_id, qft_res.cleaned_transcript)
        base_pitch = float(speech_schema.get("base_pitch", best_profile.base_pitch_hz)) if speech_schema.get("base_pitch") else best_profile.base_pitch_hz

        return SoftmaxRoutingDecision(
            selected_knight_id=best_profile.knight_id,
            confidence=round(max_prob, 4),
            probabilities=probabilities,
            base_pitch_hz=base_pitch,
            pitch_offset_semitones=best_profile.pitch_offset_semitones,
            formant_shift_multiplier=best_profile.formant_shift_multiplier,
            speech_cadence_wpm=best_profile.speech_cadence_wpm,
            symbolect_glyph=glyph,
            qft_result=qft_res,
            prompt_framework=prompt_framework,
            speech_schema=speech_schema,
        )

    def route_voice_transcript(self, raw_transcript: str) -> SoftmaxRoutingDecision:
        """Process raw speech transcript through Acoustic Triple-QFT and route persona."""
        qft_res = self.qft_filter.process(raw_transcript)
        return self.route_intent_vector(qft_res.intent_vector_24d, qft_res)


def self_test() -> int:
    """Self-test verifying Chameleon Softmax convergence and persona switching."""
    print("[CHAMELEON_TEST] Initializing Chameleon Router self-test suite...")
    router = ChameleonRouter(temperature=0.35)

    # Test 1: Telemetry intent routes to Sir Helios
    query1 = "er please audit the cloudbrain telemetry and check sentinel status"
    decision1 = router.route_voice_transcript(query1)
    print(f"  Query 1: {query1}")
    print(f"  Clean:   {decision1.qft_result.cleaned_transcript}")
    print(f"  Winner:  {decision1.selected_knight_id} (Confidence: {decision1.confidence:.2%})")
    print(f"  Pitch:   {decision1.base_pitch_hz} Hz ({decision1.pitch_offset_semitones:+.1f} st)")
    print(f"  Formant: {decision1.formant_shift_multiplier:.2f}x")
    print(f"  Glyph:   {decision1.symbolect_glyph}")
    assert decision1.selected_knight_id == "SIR_HELIOS", f"Expected SIR_HELIOS, got {decision1.selected_knight_id}"
    assert decision1.confidence > 0.40, f"Expected confident routing, got {decision1.confidence}"
    assert decision1.prompt_framework.get("framework") == "COSTAR", f"Expected COSTAR framework, got {decision1.prompt_framework}"

    # Test 2: Code implementation intent routes to Sir Codex
    query2 = "uh we need to implement the rust wasm compile logic and verify with z3"
    decision2 = router.route_voice_transcript(query2)
    print(f"  Query 2: {query2}")
    print(f"  Winner:  {decision2.selected_knight_id} (Confidence: {decision2.confidence:.2%})")
    assert decision2.selected_knight_id == "SIR_CODEX", f"Expected SIR_CODEX, got {decision2.selected_knight_id}"
    assert decision2.prompt_framework.get("framework") == "PAL", f"Expected PAL framework, got {decision2.prompt_framework}"

    # Test 3: UI/UX Brutalism routes to Sir Boris
    query3 = "build a luxury minimalist brutalist bento design with gold highlights"
    decision3 = router.route_voice_transcript(query3)
    print(f"  Query 3: {query3}")
    print(f"  Winner:  {decision3.selected_knight_id} (Confidence: {decision3.confidence:.2%})")
    assert decision3.selected_knight_id in ("SIR_BORIS", "SIR_VISAGE"), f"Expected SIR_BORIS or VISAGE, got {decision3.selected_knight_id}"

    print("[CHAMELEON_TEST] ALL PASS: Chameleon Softmax routing verified with zero error.")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Chameleon Handshake Protocol & Softmax Persona Router")
    parser.add_argument("--test", action="store_true", help="Run self-tests")
    parser.add_argument("--transcript", type=str, help="Route a raw acoustic voice transcript")
    args = parser.parse_args()

    if args.test:
        sys.exit(self_test())
    elif args.transcript:
        r = ChameleonRouter()
        dec = r.route_voice_transcript(args.transcript)
        print(f"Selected Knight: {dec.selected_knight_id} (P={dec.confidence:.2%})")
        print(f"Formant Shift:   {dec.formant_shift_multiplier}x")
        print(f"Base Pitch:      {dec.base_pitch_hz} Hz ({dec.pitch_offset_semitones:+.1f} st)")
        print(f"Glyph:           {dec.symbolect_glyph}")
    else:
        parser.print_help()
