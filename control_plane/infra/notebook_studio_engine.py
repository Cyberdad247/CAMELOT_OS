# Copyright (c) 2026 Invisioned Marketing inc. All Rights Reserved.
"""Dual-Brain Notebook Studio engine: 1-5 speaker phasing, S2S barge-in, and SIR_GHOST gate."""

from __future__ import annotations

import re
from dataclasses import dataclass

_SECRET_PATTERN = re.compile(
    r"(api[_-]?key|secret|token|password|__Secure-1PSIDTS|BEGIN\s+PRIVATE\s+KEY)\s*[:=]",
    re.IGNORECASE,
)

DEFAULT_SPEAKERS: tuple[dict[str, str], ...] = (
    {"slot": "1", "name": "Sir Helios", "role": "Host", "voice_id": "aoede-host"},
    {"slot": "2", "name": "Lady Alexandria", "role": "Synthesis", "voice_id": "kittentts-alexandria"},
    {"slot": "3", "name": "Merlin Omega", "role": "Reasoning", "voice_id": "omnivoice-merlin"},
    {"slot": "4", "name": "Sir Gideon", "role": "Auditor", "voice_id": "kittentts-gideon"},
    {"slot": "5", "name": "Anya Omega", "role": "Gatekeeper", "voice_id": "aoede-anya"},
)


@dataclass(frozen=True)
class ChunkPromptSpec:
    """Prompt specification for one document chunk with sliding-window turn continuity."""

    chunk_index: int
    phase: str
    speaker_count: int
    carry_over_turns: tuple[str, ...]
    weave_tier: str


@dataclass(frozen=True)
class DualBrainRouteDecision:
    """Routing decision across Brain A (Sovereign VPS/Local) and Brain B (NotebookLM RPC)."""

    target_brain: str
    weave_tier: str
    blocked_by_ghost: bool
    reason: str


@dataclass(frozen=True)
class S2SBargeInSnapshot:
    """Playback state captured when the user interrupts the 5-speaker stream."""

    notebook_id: str
    turn_index: int
    timestamp_ms: int
    active_speaker: str
    sonus_endpoint: str


def build_podcast_chunk_plan(
    chunks: list[str],
    *,
    speaker_count: int = 5,
    continuity_window_turns: int = 3,
    recent_turns: list[str] | None = None,
    weave_tier: str = "bifrost_frontier",
) -> list[ChunkPromptSpec]:
    """Build first/middle/last phased chunk specs with sliding-window speaker continuity."""
    if not chunks:
        return []
    clamped_speakers = min(5, max(1, speaker_count))
    clamped_window = min(5, max(1, continuity_window_turns))
    history = tuple((recent_turns or [])[-clamped_window:])

    plan: list[ChunkPromptSpec] = []
    total = len(chunks)
    for idx in range(total):
        if idx == 0:
            phase = "first_intro"
        elif idx == total - 1:
            phase = "last_synthesis"
        else:
            phase = "middle_deep_dive"
        plan.append(
            ChunkPromptSpec(
                chunk_index=idx,
                phase=phase,
                speaker_count=clamped_speakers,
                carry_over_turns=history if idx == 0 else (),
                weave_tier=weave_tier,
            )
        )
    return plan


def route_dual_brain_query(
    query: str,
    *,
    content: str = "",
    prefer_notebooklm: bool = False,
    cookies_valid: bool = True,
) -> DualBrainRouteDecision:
    """Route between Brain A (Sovereign) and Brain B (NotebookLM) with SIR_GHOST scrubbing."""
    if _SECRET_PATTERN.search(query) or _SECRET_PATTERN.search(content):
        return DualBrainRouteDecision(
            target_brain="brain_a_airgap",
            weave_tier="local_fast",
            blocked_by_ghost=True,
            reason="SIR_GHOST blocked cloud egress: credential/secret pattern detected",
        )

    if prefer_notebooklm and cookies_valid:
        return DualBrainRouteDecision(
            target_brain="brain_b_notebooklm_rpc",
            weave_tier="bifrost_frontier",
            blocked_by_ghost=False,
            reason="Routed to Brain B (batchexecute RPC) for macroscopic synthesis",
        )

    if prefer_notebooklm and not cookies_valid:
        return DualBrainRouteDecision(
            target_brain="brain_a_sovereign_outbox",
            weave_tier="bifrost_frontier",
            blocked_by_ghost=False,
            reason="Brain B cookies expired; fail-open to Brain A + outbox queue",
        )

    tier = "local_fast" if len(query.split()) <= 12 else "bifrost_frontier"
    return DualBrainRouteDecision(
        target_brain="brain_a_sovereign",
        weave_tier=tier,
        blocked_by_ghost=False,
        reason="Low-latency sovereign Brain A execution",
    )


def build_s2s_barge_in_snapshot(
    notebook_id: str,
    turn_index: int,
    timestamp_ms: int,
    speaker_slot: int = 1,
) -> S2SBargeInSnapshot:
    """Capture playback coordinates for SIR_SONUS (:7680) Aoede S2S interruption."""
    clamped_slot = min(5, max(1, speaker_slot))
    speaker_name = DEFAULT_SPEAKERS[clamped_slot - 1]["name"]
    return S2SBargeInSnapshot(
        notebook_id=notebook_id,
        turn_index=max(0, turn_index),
        timestamp_ms=max(0, timestamp_ms),
        active_speaker=speaker_name,
        sonus_endpoint="ws://127.0.0.1:7680/s2s/barge-in",
    )
