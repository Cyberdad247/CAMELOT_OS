# Copyright (c) 2026 Invisioned Marketing inc. All Rights Reserved.
"""Unit tests for Dual-Brain Notebook Studio engine."""

from control_plane.infra.notebook_studio_engine import (
    build_podcast_chunk_plan,
    build_s2s_barge_in_snapshot,
    route_dual_brain_query,
)


def test_chunk_plan_phasing_and_continuity_clamping() -> None:
    plan = build_podcast_chunk_plan(
        ["c1", "c2", "c3"],
        speaker_count=9,
        continuity_window_turns=3,
        recent_turns=["t1", "t2", "t3", "t4"],
    )
    assert [step.phase for step in plan] == ["first_intro", "middle_deep_dive", "last_synthesis"]
    assert all(step.speaker_count == 5 for step in plan)
    assert plan[0].carry_over_turns == ("t2", "t3", "t4")


def test_sir_ghost_blocks_secret_from_brain_b() -> None:
    decision = route_dual_brain_query(
        "summarize this",
        content="api_key=sk-live-123456",
        prefer_notebooklm=True,
        cookies_valid=True,
    )
    assert decision.blocked_by_ghost is True
    assert decision.target_brain == "brain_a_airgap"


def test_fail_open_outbox_when_cookies_expired() -> None:
    decision = route_dual_brain_query(
        "cross-reference architecture",
        prefer_notebooklm=True,
        cookies_valid=False,
    )
    assert decision.blocked_by_ghost is False
    assert decision.target_brain == "brain_a_sovereign_outbox"


def test_s2s_barge_in_snapshot_clamps_speaker() -> None:
    snap = build_s2s_barge_in_snapshot("nb-1", turn_index=7, timestamp_ms=42150, speaker_slot=2)
    assert snap.active_speaker == "Lady Alexandria"
    assert snap.turn_index == 7
    assert snap.sonus_endpoint.endswith("/s2s/barge-in")
