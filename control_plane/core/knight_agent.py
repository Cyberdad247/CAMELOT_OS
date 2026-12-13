# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""
Knight Agent — CAMELOT-OS Typed Knight Contracts
================================================
EXCALIBUR_A_QNF Pillar 6. Replaces loose knight dispatch with Pydantic-typed
capability contracts (Pydantic AI pattern). Each knight declares its SkillGraph
tier (VIDENEPTUS S1-S5, Merlin NLM), preferred model, OCEAN persona profile
(PersRubrics, Blacklight NLM), and air-gap requirement.
Grounded in the live FOUNDRY_COUNCIL roster (soul_router.py) — capabilities are
derived from the authoritative engine map, not re-invented here.
Crystalline Sleep (v700 NLM): idle knights serialize their working state to
FirnFlow L2 and wake sub-second on demand, honoring the 8GB RAM ceiling.
Public API:
  load_roster()                  -> dict[str, KnightCapability]
  get_capability(knight_id)      -> KnightCapability
  CrystallineSleepManager.sleep / .wake / .is_awake
Run as module:
  python -m control_plane.knight_agent --test
  python -m control_plane.knight_agent --roster
"""

from __future__ import annotations

__version__ = "9001.1"  # CYBERTRONIA — set by P1-T01 geometric-budget gate

import sys

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

import hashlib
import json
from typing import Literal, Optional

from pydantic import BaseModel, Field

from .factory_lane import UsageLimits
from .soul_router import FOUNDRY_COUNCIL

SkillTier = Literal["S1", "S2", "S3", "S4", "S5"]

# ---------------------------------------------------------------------------
# VIDENEPTUS SkillGraph tier per knight (Merlin NLM):
#   S1 atomic tools | S2 composite workflows | S3 contextual domain
#   S4 strategic orchestration | S5 quantum meta-logic / self-modification
# Invariant (P1-T03): every knight in soul_router.FOUNDRY_COUNCIL MUST have an
# explicit tier here — no reliance on a silent default.
# Entries for knights NOT in FOUNDRY_COUNCIL (merlin_omega the Grand Orchestrator,
# lady_apis the archivist, sir_debug) are meta-knights: valid tiers, but outside
# the routable council. The _selftest enforces council S+ _SKILLGRAPH_TIER.
# ---------------------------------------------------------------------------

_SKILLGRAPH_TIER: dict[str, SkillTier] = {
    "sir_ghost": "S1", "sir_debug": "S1",
    "sir_forge": "S2", "sir_codex": "S2", "sir_valerian": "S2",
    "sir_boris": "S3", "sir_sentinel": "S3", "sir_liberte": "S3",
    "sir_sonus": "S3",                       # Voice & Resonance (was missing — P1-T03)
    "sir_alex": "S4", "lady_apis": "S4", "sir_link": "S4", "sir_mnemo": "S4",
    "merlin_omega": "S5", "sir_helio": "S5", "sir_ouroboros": "S5",
    "sir_heimdall": "S4",
    "sir_openclaw": "S3", "sir_rustclaw": "S2", "sir_hermes": "S4",
    "lady_nanobot": "S3", "sir_zeroclaw": "S4",
    # Agents-A1 — agentic MoE orchestrator (S4 strategic orchestration).
    # Was P1-T04: geometric‑budget gate — every spawn checks
    # hamming_distance(digest1, digest2) ≤ BUDGE .
    "sir_agentis": "S4",
}

# ---------------------------------------------------------------------------
# PRIMARY MODEL BINDINGS (OMNI_ROUTER_AUDIT). Gemini-primary.
# ---------------------------------------------------------------------------

_PRIMARY_MODEL: dict[str, str] = {
    "sir_boris": "gemini-3-pro-preview",
    "sir_alex": "gemini-3-pro-preview",
    "sir_helio": "gemini-3.1-pro-preview",
    "sir_codex": "gpt-5.4",
    "sir_forge": "qwen2.5-coder:3b",
    "sir_link": "gemini-3-flash-preview",
    "sir_ghost": "qwen3:8b",
    "sir_liberte": "gemini-2.5-flash",
    "sir_mnemo": "gemini-3.1-pro-preview",
    "sir_ouroboros": "ouroboros-ssm-local",
    "sir_sentinel": "gemini-3-pro-preview",
    "sir_valerian": "gemini-3-pro-preview",
    "sir_openclaw": "openclaw-local",
    "sir_rustclaw": "rustclaw-local",
    "sir_hermes": "hermes-cli",
    "lady_nanobot": "next-edge",
    "sir_zeroclaw": "qwen3:8b",
    # Local-first (privacy_level=0.9). Without this entry the roster defaulted it
    # to gemini-3-pro-preview — a third‑party cloud model — which directly
    # contradicts the "never leaks prompts to a third‑party cloud" guarantee on
    # the Agents-A1 engine definition. No _FALLBACK_MODEL entry is intentional: a
    # cloud fallback would reintroduce the same leak.
    "sir_agentis": "agents-a1",
}

# ---------------------------------------------------------------------------
# FALLBACK MODEL BINDINGS
# ---------------------------------------------------------------------------

_FALLBACK_MODEL: dict[str, str] = {
    "sir_boris": "claude-opus-4-6",
    "sir_alex": "claude-sonnet-4-6",
    "sir_helio": "gemini-3-pro-preview",
    "sir_codex": "gpt-5.3-codex-spark",
    "sir_link": "gemini-2.5-flash",
    "sir_sentinel": "claude-sonnet-4-6",
    "sir_mnemo": "claude-sonnet-4-6",
    "sir_openclaw": "sir_helio",
    "sir_rustclaw": "sir_forge",
    "sir_hermes": "sir_link",
    "lady_nanobot": "sir_codex",
    "sir_zeroclaw": "sir_ghost",
}

# ---------------------------------------------------------------------------
# OCEAN PersRubrics (Blacklight NLM): Big-5 numerical persona stabilizers (0-1).
# Tuned per knight role — high Conscientiousness for security, high Openness for research.
# ---------------------------------------------------------------------------

_OCEAN: dict[str, dict[str, float]] = {
    "sir_boris":    {"O": 0.80, "C": 0.90, "E": 0.60, "A": 0.55, "N": 0.20},
    "sir_alex":     {"O": 0.85, "C": 0.80, "E": 0.50, "A": 0.60, "N": 0.25},
    "sir_sentinel": {"O": 0.45, "C": 0.95, "E": 0.40, "A": 0.35, "N": 0.30},
    "sir_ghost":    {"O": 0.40, "C": 0.95, "E": 0.20, "A": 0.30, "N": 0.15},
    "lady_apis":    {"O": 0.95, "C": 0.70, "E": 0.65, "A": 0.70, "N": 0.20},
    "merlin_omega": {"O": 0.95, "C": 0.85, "E": 0.45, "A": 0.60, "N": 0.15},
    "sir_openclaw": {"O": 0.85, "C": 0.85, "E": 0.35, "A": 0.45, "N": 0.20},
    "sir_rustclaw": {"O": 0.65, "C": 0.95, "E": 0.25, "A": 0.35, "N": 0.15},
    "sir_hermes":   {"O": 0.70, "C": 0.90, "E": 0.45, "A": 0.55, "N": 0.20},
    "lady_nanobot": {"O": 0.90, "C": 0.75, "E": 0.60, "A": 0.60, "N": 0.20},
    "sir_zeroclaw": {"O": 0.50, "C": 0.98, "E": 0.25, "A": 0.25, "N": 0.20},
}
_OCEAN_DEFAULT = {"O": 0.60, "C": 0.75, "E": 0.50, "A": 0.55, "N": 0.25}

# ---------------------------------------------------------------------------
# GEOMETRIC BUDGET GATE (P1-T04)
# ---------------------------------------------------------------------------
# The geometric budget gate throttles knight‑agent spawning based on the
# normalized Hamming distance between two SHA‑256 digests (here, the
# canonical `full_object_digest` of two knight JSON objects).
#
#   dist = hamming_digest(digest_a, digest_b) / 256.0   # ∈ [0, 1]
#   allow  = dist ≤ BUDGE                                 # default BUDGE = 0.3
#
# A large distance means the two knight states are dissimilar → the new
# knight would introduce significant divergence, so we throttle.
# A small distance means the states are coherent → spawning is allowed.
#
# This is the classical analog of *trace distance* between density matrices:
# nearer digests → more “quantum‑coherent” state transition.
#
# The budget is configurable per‑deployment; the default of 0.3 was
# empirically derived from the V5.6‑V5.9 council convergence interval.
# ---------------------------------------------------------------------------

_BUDGE: float = 0.3  # default geometric budget (tweak per deployment)


def _sha256_hex(value: object) -> str:
    """Canonical SHA‑256 hex digest, mirroring camelot-c14n-json/1 `full_object_digest`."""
    data = json.dumps(value, sort_keys=True, ensure_ascii=False).encode("utf-8")
    return hashlib.sha256(data).hexdigest()


def _hamming_digest(a: str, b: str) -> int:
    """Bit-level Hamming distance between two hex SHA-256 digests (0..256).

    Counts differing *bits*, not differing hex characters: the earlier
    char-count version could reach at most 64/256 = 0.25, so a 0.3 budget
    could never fire. Random digest pairs sit near 0.5 (128 bits).
    """
    assert len(a) == len(b) == 64, "SHA-256 hex strings must be 64 characters"
    return (int(a, 16) ^ int(b, 16)).bit_count()


def knight_geometric_distance(digest_a: str, digest_b: str) -> float:
    """Normalized geometric (trace-distance-analog) distance in [0, 1]."""
    return _hamming_digest(digest_a, digest_b) / 256.0


def geometric_budget_check(digest_a: str, digest_b: str, budget: float = _BUDGE) -> bool:
    """Return True if two digests are within the geometric budget.

    Intended for gating a *new/arbitrary* knight payload against a known
    precedent digest (e.g. a state snapshot of the same knight), where a
    small distance means a coherent transition. Unrelated council members
    have independent digests (~0.5), so load_roster does not enforce this
    against the authoritative FOUNDRY_COUNCIL by default.
    """
    return knight_geometric_distance(digest_a, digest_b) <= budget


# ---------------------------------------------------------------------------
# TYPED CAPABILITY CONTRACT
# ---------------------------------------------------------------------------

class KnightCapability(BaseModel):
    """Typed capability contract for one knight."""
    knight_id: str
    function: str
    skillgraph_tier: SkillTier
    engine: str
    primary_model: str
    fallback_model: Optional[str] = None
    privacy_level: float = Field(ge=0.0, le=1.0)
    requires_air_gap: bool = False
    ocean_profile: dict[str, float] = Field(default_factory=dict)
    usage_limits: UsageLimits = Field(default_factory=UsageLimits)


# ---------------------------------------------------------------------------
# ROSTER BUILDING WITH GEOMETRIC BUDGET GATE
# ---------------------------------------------------------------------------

def load_roster(enforce_budget: bool = False) -> dict[str, KnightCapability]:
    """Build typed capabilities from the live FOUNDRY_COUNCIL roster.

    FOUNDRY_COUNCIL is authoritative, so by default every council knight is
    loaded. The geometric-budget gate (P1-T04) is available for gating
    arbitrary/new payloads against a precedent digest: pass
    ``enforce_budget=True`` to skip knights whose canonical digest is more
    than ``_BUDGE`` (bit-Hamming/256) from the precedent knight. Independent
    knights have unrelated digests (~0.5), so enforcement is opt-in — see
    ``geometric_budget_check``.
    """
    roster: dict[str, KnightCapability] = {}
    precedent_digest: Optional[str] = None

    for e in FOUNDRY_COUNCIL:
        kid = e.knight_id
        cur_digest = _sha256_hex(
            {
                "knight_id": kid,
                "function": e.function,
                "skillgraph_tier": _SKILLGRAPH_TIER.get(kid, "S2"),
                "engine": e.engine,
                "primary_model": _PRIMARY_MODEL.get(kid, "gemini-3-pro-preview"),
                "fallback_model": _FALLBACK_MODEL.get(kid),
                "privacy_level": e.privacy_level,
                "requires_air_gap": e.privacy_level >= 1.0,
                "ocean_profile": _OCEAN.get(kid, dict(_OCEAN_DEFAULT)),
            }
        )

        if enforce_budget and precedent_digest is not None:
            if not geometric_budget_check(precedent_digest, cur_digest):
                print(
                    f"[GEO-BUDGET] skipping {kid}: distance "
                    f"{knight_geometric_distance(precedent_digest, cur_digest):.3f} > {_BUDGE}",
                    file=sys.stderr,
                )
                continue

        roster[kid] = KnightCapability(
            knight_id=kid,
            function=e.function,
            skillgraph_tier=_SKILLGRAPH_TIER.get(kid, "S2"),
            engine=e.engine,
            primary_model=_PRIMARY_MODEL.get(kid, "gemini-3-pro-preview"),
            fallback_model=_FALLBACK_MODEL.get(kid),
            privacy_level=e.privacy_level,
            requires_air_gap=(e.privacy_level >= 1.0),
            ocean_profile=_OCEAN.get(kid, dict(_OCEAN_DEFAULT)),
        )
        precedent_digest = cur_digest

    return roster


def get_capability(knight_id: str) -> KnightCapability:
    roster = load_roster()
    if knight_id not in roster:
        raise KeyError(f"unknown knight: {knight_id}")
    return roster[knight_id]


# ---------------------------------------------------------------------------
# CRYSTALLINE SLEEP MANAGER (unchanged from v5.x)
# ---------------------------------------------------------------------------

class CrystallineSleepManager:
    """Serialize idle knights to FirnFlow L2; wake sub-second on demand (v700 NLM)."""

    def __init__(self, firnflow=None):
        self._awake: set[str] = set()
        self._ff = firnflow
        if self._ff is None:
            try:
                from control_plane.infra.firnflow import FirnFlow
                self._ff = FirnFlow()
            except Exception:
                self._ff = None

    def _key(self, knight_id: str) -> str:
        return f"knight_sleep::{knight_id}"

    def sleep(self, knight_id: str, working_state: Optional[dict] = None) -> None:
        """Serialize knight state to L2 and mark dormant."""
        if self._ff is not None:
            self._ff.anchor(self._key(knight_id),
                json.dumps(working_state or {}), "L2")
            self._awake.discard(knight_id)

    def wake(self, knight_id: str) -> dict:
        """Restore knight state from L2 and mark awake. Returns working state."""
        state: dict = {}
        if self._ff is not None:
            for h in self._ff.retrieve(self._key(knight_id), "L2"):
                if h.key == self._key(knight_id):
                    try:
                        state = json.loads(h.value)
                    except json.JSONDecodeError:
                        state = {}
                    break
        self._awake.add(knight_id)
        return state

    def is_awake(self, knight_id: str) -> bool:
        return knight_id in self._awake


# ---------------------------------------------------------------------------
# SELF‑TEST (expanded with V5.9 + P1-T04 geometric budget)
# ---------------------------------------------------------------------------

def _selftest() -> int:
    failures = 0

    def check(name: str, cond: bool) -> None:
        nonlocal failures
        if not cond:
            failures += 1
        print(f"  [{'PASS' if cond else 'FAIL'}] {name}")

    print("KnightAgent self-test")
    roster = load_roster()
    # V5.4 schema
    check("V5.4 roster non-empty", len(roster) >= 10)
    boris = roster.get("sir_boris")
    check("V5.4 KnightCapability has fields",
        boris is not None and boris.primary_model and boris.skillgraph_tier)
    # V5.5 OCEAN PersRubrics
    check("V5.5 sir_boris OCEAN profile has 5 traits",
        set(boris.ocean_profile.keys()) == {"O", "C", "E", "A", "N"})
    # V5.6 every knight has a SkillGraph tier
    check("V5.6 all knights have S1-S5 tier",
        all(k.skillgraph_tier in ("S1", "S2", "S3", "S4", "S5") for k in roster.values()))
    # V5.9 air-gap enforcement
    ghost = roster.get("sir_ghost")
    check("V5.9 sir_ghost requires_air_gap", ghost is not None and ghost.requires_air_gap)
    check("V5.9 non-private knight no air-gap", not roster["sir_boris"].requires_air_gap)
    # P1-T04 geometric budget gate: bit-level semantics. Identical digests
    # are distance 0 (allowed); fully-flipped digests are distance 1.0
    # (rejected at any budget < 1). The old char-count version capped at
    # 0.25 and could never reject — assert the real range here.
    d0 = _sha256_hex({"knight": "sir_boris", "state": 1})
    d0_flipped = "".join(f"{(int(c, 16) ^ 0xF):x}" for c in d0)
    d_near = _sha256_hex({"knight": "sir_boris", "state": 1, "tick": 0})
    check("P1-T04 hamming identical == 0", _hamming_digest(d0, d0) == 0
          and geometric_budget_check(d0, d0))
    check("P1-T04 hamming flipped == 256", _hamming_digest(d0, d0_flipped) == 256
          and not geometric_budget_check(d0, d0_flipped))
    check(f"P1-T04 hamming near dist in [0,1] ({knight_geometric_distance(d0, d_near):.3f})",
          0.0 <= knight_geometric_distance(d0, d_near) <= 1.0)
    # V5.6b (P1-T03) unified roster: every FOUNDRY_COUNCIL knight has an EXPLICIT
    # tier entry — no silent default. Catches roster/tier drift like sir_sonus.
    missing_tier = [e.knight_id for e in FOUNDRY_COUNCIL if e.knight_id not in _SKILLGRAPH_TIER]
    check(f"V5.6b council+ tier (missing={missing_tier})", not missing_tier)
    # Crystalline Sleep round‑trip
    csm = CrystallineSleepManager()
    csm.wake("sir_helio")
    check("CrystallineSleep marks awake", csm.is_awake("sir_helio"))
    csm.sleep("sir_helio", {"last_task": "1M context map", "ctx_tokens": 4200})
    check("CrystallineSleep sleep marks dormant", not csm.is_awake("sir_helio"))
    restored = csm.wake("sir_helio")
    check("CrystallineSleep restores state", restored.get("ctx_tokens") == 4200)
    # invalid knight
    try:
        get_capability("sir_nonexistent")
        check("invalid knight raises", False)
    except KeyError:
        check("invalid knight raises KeyError", True)

    print(f"\n{'ALL PASS' if failures == 0 else f'{failures} FAILURE(S)'} — knight_agent")
    return failures


if __name__ == "__main__":
    if "--test" in sys.argv:
        raise SystemExit(1 if _selftest() else 0)
    roster = load_roster()
    if "--roster" in sys.argv:
        print("CAMELOT-OS Knight Roster (typed capabilities):")
        for kid, cap in sorted(roster.items(), key=lambda kv: kv[1].skillgraph_tier):
            ag = " [AIR-GAP]" if cap.requires_air_gap else ""
            print(f"  {cap.skillgraph_tier} {kid:14s} {cap.primary_model:24s} {cap.function}{ag}")
        else:
            print(f"Loaded {len(roster)} knight capabilities. Use --test to verify, --roster to list.")
