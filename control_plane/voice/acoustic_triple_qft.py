#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""
Acoustic Triple-QFT Pipeline (Renormalization Group & Babylonian Static Scythe)
Part of Camelot-OS v10001-CYBERTRONIA // Multivoice-Router PWA Ecosystem

Renormalizes inbound acoustic voice transcripts by stripping hesitations, disfluencies,
and stutters, calculates ambiguity entropy, and quantizes intent into a 24-dimensional
vector and a canonical 5-Phase Symbolect prompt.

Architecture: docs/architecture/2026-11-12-multivoice-router-pwa-vertical-slice.md
"""

from __future__ import annotations

import argparse
import math
import re
import sys
from dataclasses import dataclass, field
from typing import Any, Dict, List, Tuple

# Acoustic hesitation markers & Babylonian static tokens
HESITATION_REGEX = re.compile(
    r"\b(uh|um|er|ah|like|you know|hmm|erm|huh|sort of|kind of)\b",
    re.IGNORECASE,
)

# Immediate stutter / repetition regex (e.g. "the the", "build build")
STUTTER_REGEX = re.compile(r"\b(\w+)\s+\1\b", re.IGNORECASE)

# Multiple whitespace collapsing
WHITESPACE_REGEX = re.compile(r"\s+")

# Keyword-to-Dimension Mapping across the 24-dimensional Leech Lattice representation
DIMENSION_KEYWORD_MAP: Dict[int, Tuple[str, List[str]]] = {
    0: ("MERLIN_OMEGA", ["reason", "dag", "architecture", "simulate", "plan", "complex", "logic"]),
    1: ("ANYA_OMEGA", ["verify", "gate", "entropy", "scythe", "security", "inspect", "guard", "clean"]),
    2: ("SIR_HELIOS", ["telemetry", "cloudbrain", "sentinel", "monitor", "audit", "status", "vfs"]),
    3: ("SIR_CODEX", ["code", "implement", "rust", "python", "compile", "z3", "execute", "bugfix"]),
    4: ("SIR_BORIS", ["ui", "ux", "brutalist", "design", "layout", "bento", "styling", "frontend", "color"]),
    5: ("LADY_APIS", ["swarm", "forage", "research", "scrape", "search", "horde", "hunt"]),
    6: ("LADY_MNEMOSYNE", ["memory", "crdt", "crystal", "vkg", "persist", "sqlite", "sync"]),
    7: ("SIR_VISAGE", ["webgpu", "3d", "spatial", "canvas", "r3f", "avatar", "mesh", "blendshape"]),
    8: ("SIR_SONUS", ["voice", "audio", "acoustic", "multivoice", "speech", "tts", "vad", "duplex"]),
}


@dataclass(frozen=True)
class QFTResult:
    """Immutable result of an Acoustic Triple-QFT Renormalization pass."""
    raw_transcript: str
    cleaned_transcript: str
    hesitations_stripped: int
    stutters_collapsed: int
    ambiguity_delta: float
    intent_vector_24d: List[float]
    recommended_knight: str
    symbolect_prompt: str


class AcousticTripleQFTFilter:
    """Renormalization Group (RG) Acoustic Filter for Voice Intent Transcripts."""

    def __init__(self, vector_dim: int = 24, temperature: float = 0.35) -> None:
        self.vector_dim = vector_dim
        self.temperature = temperature

    def clean_transcript(self, raw: str) -> Tuple[str, int, int]:
        """Strip acoustic hesitations and collapse stutters via Renormalization Group flow."""
        hesitations_found = len(HESITATION_REGEX.findall(raw))
        cleaned = HESITATION_REGEX.sub("", raw)

        stutters_found = 0
        while True:
            subbed, count = STUTTER_REGEX.subn(r"\1", cleaned)
            stutters_found += count
            if count == 0:
                break
            cleaned = subbed

        cleaned = WHITESPACE_REGEX.sub(" ", cleaned).strip()
        # Clean punctuation spacing
        cleaned = re.sub(r"\s+([,.:;!?])", r"\1", cleaned)
        return cleaned, hesitations_found, stutters_found

    def compute_ambiguity_delta(self, raw: str, cleaned: str, hesitations: int, stutters: int) -> float:
        """Calculate intent entropy / ambiguity delta in [0.0, 1.0]."""
        raw_words = len(raw.split()) if raw.strip() else 1
        cleaned_words = len(cleaned.split()) if cleaned.strip() else 0
        if raw_words == 0:
            return 1.0

        noise_ratio = (hesitations * 1.5 + stutters * 2.0) / max(raw_words, 1)
        length_penalty = 1.0 - min(cleaned_words / 15.0, 1.0) * 0.5
        raw_delta = (noise_ratio * 0.6) + (length_penalty * 0.4)
        return round(max(0.01, min(0.99, raw_delta)), 4)

    def quantize_intent_vector(self, cleaned: str) -> Tuple[List[float], str]:
        """Map cleaned tokens to a normalized 24-dimensional Leech Lattice intent vector."""
        vec = [0.05] * self.vector_dim  # Base epsilon noise floor
        words = set(re.findall(r"\w+", cleaned.lower()))

        best_score = -1.0
        best_knight = "MERLIN_OMEGA"

        for dim, (knight, keywords) in DIMENSION_KEYWORD_MAP.items():
            matches = sum(1 for kw in keywords if kw in words)
            score = 0.1 + (matches * 1.8)
            vec[dim] = score
            if score > best_score:
                best_score = score
                best_knight = knight

        # If no specific keyword matched, default to general reasoning (Merlin)
        if best_score <= 0.1:
            vec[0] = 1.0
            best_knight = "MERLIN_OMEGA"

        # L2 Normalization
        norm = math.sqrt(sum(x * x for x in vec))
        if norm > 1e-9:
            vec = [round(x / norm, 6) for x in vec]

        return vec, best_knight

    def compile_symbolect_prompt(self, cleaned: str, target_knight: str, ambiguity: float) -> str:
        """Emit the canonical 5-Phase Vertical Voice-to-D.A.G. Symbolect prompt string."""
        return (
            f'[🗣️ Input: "{cleaned}"] ➔ '
            f'{{💎🔍 Deconstruct(Δ_A={ambiguity:.4f})}} ➔ '
            f'{{⚙️ Persona={target_knight}}} ➔ '
            f'{{📐 Architect_DAG}} ➔ '
            f'{{⚡ Kinetic_Execute}} ➔ '
            f'{{🤝✔️ Verify}} ➔ '
            f'<🏆 Final_Artifact>'
        )

    def process(self, raw_transcript: str) -> QFTResult:
        """Execute full Acoustic Triple-QFT pass on raw voice transcript."""
        cleaned, hesitations, stutters = self.clean_transcript(raw_transcript)
        ambiguity = self.compute_ambiguity_delta(raw_transcript, cleaned, hesitations, stutters)
        vec, recommended_knight = self.quantize_intent_vector(cleaned)
        prompt = self.compile_symbolect_prompt(cleaned, recommended_knight, ambiguity)

        return QFTResult(
            raw_transcript=raw_transcript,
            cleaned_transcript=cleaned,
            hesitations_stripped=hesitations,
            stutters_collapsed=stutters,
            ambiguity_delta=ambiguity,
            intent_vector_24d=vec,
            recommended_knight=recommended_knight,
            symbolect_prompt=prompt,
        )


def self_test() -> int:
    """Self-test verifying renormalization, stutter collapsing, and vector norms."""
    print("[QFT_TEST] Initializing Acoustic Triple-QFT self-test suite...")
    qft = AcousticTripleQFTFilter()

    # Case 1: Acoustic hesitation & stutter scrubbing
    raw1 = "uh um we need to like build build a new bento layout for the the dashboard"
    res1 = qft.process(raw1)
    print(f"  Input:  {raw1}")
    print(f"  Clean:  {res1.cleaned_transcript}")
    print(f"  Knight: {res1.recommended_knight}")
    print(f"  Prompt: {res1.symbolect_prompt}")

    assert "uh" not in res1.cleaned_transcript.lower().split(), "Failed to strip 'uh'"
    assert "um" not in res1.cleaned_transcript.lower().split(), "Failed to strip 'um'"
    assert "build build" not in res1.cleaned_transcript, "Failed to collapse 'build build'"
    assert "the the" not in res1.cleaned_transcript, "Failed to collapse 'the the'"
    assert res1.recommended_knight in ("SIR_BORIS", "SIR_VISAGE"), f"Expected design knight, got {res1.recommended_knight}"

    # Verify L2 norm of 24D vector
    norm = math.sqrt(sum(x * x for x in res1.intent_vector_24d))
    assert abs(norm - 1.0) < 1e-4, f"L2 norm not unit: {norm}"

    # Case 2: Pure telemetry/cloudbrain intent
    raw2 = "er check the telemetry status on the sovereign cloudbrain mesh"
    res2 = qft.process(raw2)
    assert res2.recommended_knight == "SIR_HELIOS", f"Expected SIR_HELIOS, got {res2.recommended_knight}"

    print("[QFT_TEST] ALL PASS: Acoustic Triple-QFT verified with zero drift.")
    return 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="Acoustic Triple-QFT Renormalization Filter")
    parser.add_argument("--test", action="store_true", help="Run self-tests")
    parser.add_argument("--transcript", type=str, help="Process a raw voice transcript string")
    args = parser.parse_args()

    if args.test:
        sys.exit(self_test())
    elif args.transcript:
        filt = AcousticTripleQFTFilter()
        result = filt.process(args.transcript)
        print(f"Cleaned:    {result.cleaned_transcript}")
        print(f"Knight:     {result.recommended_knight}")
        print(f"Ambiguity:  {result.ambiguity_delta}")
        print(f"Symbolect:  {result.symbolect_prompt}")
    else:
        parser.print_help()
