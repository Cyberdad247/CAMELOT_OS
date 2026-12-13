# SPDX-License-Identifier: MIT
"""P1-T04: geometric-budget gate semantics for knight_agent."""

from control_plane.knight_agent import (
    _hamming_digest,
    _sha256_hex,
    geometric_budget_check,
    knight_geometric_distance,
    load_roster,
)


def test_hamming_identical_is_zero_and_allowed():
    d = _sha256_hex({"knight": "sir_boris", "state": 1})
    assert _hamming_digest(d, d) == 0
    assert knight_geometric_distance(d, d) == 0.0
    assert geometric_budget_check(d, d)


def test_hamming_fully_flipped_is_256_and_rejected():
    d = _sha256_hex({"knight": "sir_boris", "state": 1})
    flipped = "".join(f"{(int(c, 16) ^ 0xF):x}" for c in d)
    assert _hamming_digest(d, flipped) == 256
    assert knight_geometric_distance(d, flipped) == 1.0
    assert not geometric_budget_check(d, flipped)


def test_hamming_range_is_bit_level_not_char_level():
    # Regression: the old char-count version capped at 64/256 = 0.25, so a
    # 0.3 budget could never fire. Bit-level distance must be able to
    # exceed the default budget for unrelated digests.
    a = _sha256_hex({"a": 1})
    b = _sha256_hex({"b": 2})
    assert 0.0 <= knight_geometric_distance(a, b) <= 1.0
    assert _hamming_digest(a, b) > 64  # impossible under char counting


def test_load_roster_default_loads_full_council():
    roster = load_roster()
    assert len(roster) >= 10
    assert "sir_boris" in roster
