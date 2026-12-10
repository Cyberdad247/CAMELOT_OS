# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
"""REYA Kinetic Handshake Protocol & Experience-Gated Autonomy.
=============================================================
Forged by: MERLIN_Ω (System 2 Orchestrator) & ANYA_Ω (Arch-Gatekeeper)
Domain: CAMELOT-OS REYA Kinetic Substrate

Axioms:
1. Sovereign Kinetic Gate: No Round Table Knight has ambient access to Reya's
   physical/desktop/mobile actuation. Access MUST be established via a cryptographically
   sealed ReyaKineticHandshake.
2. Experience-Gated Autonomy (RPG Codex):
   - Standard / Novice Knights (Level < 10) require explicit User Approval (HITL)
     for EVERY handshake session.
   - Knights or Tenants reaching "Alpha Omega" Mastery (Level >= 10, or canonical
     Omega entities: ANYA_Ω, MERLIN_Ω, ARTHUR_OMEGA) receive HITL-Guided Autonomy.
     (Normal actions inside Sentinel leases execute autonomously; red-zones/destructive
     actions escalate to Anya's Iron Gate).
3. Sovereign Memory Attribution:
   - All actions, memories, and transcripts generated during a handshake are
     attributed directly to the operating Knight in MemCastle, Graphiti, and the
     Glass Observatory RPG Codex, while designating REYA as the kinetic fabric runner.
"""

from __future__ import annotations

import hashlib
import hmac
import json
import logging
import os
import platform
import socket
import sys
import time
from dataclasses import asdict, dataclass, field
from datetime import datetime, timezone
from enum import Enum
from pathlib import Path
from typing import Any, Callable, Dict, List, Optional, Tuple

logging.basicConfig(
    level=logging.INFO,
    format="[%(asctime)s] [%(levelname)s] [REYA_HANDSHAKE] %(message)s",
    datefmt="%H:%M:%S",
)
logger = logging.getLogger("reya_handshake_gate")

CAMELOT_HOME = Path(__file__).resolve().parent.parent.parent.parent
RPG_CODEX_PATH = CAMELOT_HOME / "03_VAULT" / "runtime_state" / "observatory" / "rpg_codex.json"
HANDSHAKES_DIR = CAMELOT_HOME / "03_VAULT" / "runtime_state" / "handshakes"

ALPHA_OMEGA_LEVEL_THRESHOLD = 10
CANONICAL_OMEGA_KNIGHTS = {"anya_omega", "merlin_omega", "arthur_omega", "anya_ω", "merlin_ω", "arthur_ω"}


class AutonomyTier(str, Enum):
    MANUAL_APPROVAL_REQUIRED = "MANUAL_APPROVAL_REQUIRED"  # Level < 10: Must ask user every time
    HITL_GUIDED_ALPHA_OMEGA = "HITL_GUIDED_ALPHA_OMEGA"    # Level >= 10: Autonomous inside lease, HITL on red zone
    SOVEREIGN_ROOT = "SOVEREIGN_ROOT"                      # Arthur Ω / Supreme Sovereign King


class HandshakeStatus(str, Enum):
    PENDING_USER_APPROVAL = "PENDING_USER_APPROVAL"
    APPROVED = "APPROVED"
    DEGRADED = "DEGRADED"
    DENIED = "DENIED"
    REVOKED = "REVOKED"
    EXPIRED = "EXPIRED"


@dataclass
class HandshakeLease:
    """Cryptographically sealed lease granting a Knight access to REYA fabric."""

    handshake_id: str
    knight_id: str
    tenant_id: str
    autonomy_tier: AutonomyTier
    status: HandshakeStatus
    intent: str
    allowed_actions: List[str]
    allowed_rect: Optional[Tuple[float, float, float, float]] = None
    red_zones: List[Tuple[float, float, float, float]] = field(default_factory=list)
    max_actions: int = 500
    actions_executed: int = 0
    created_at: str = field(
        default_factory=lambda: datetime.now(timezone.utc).isoformat()
    )
    expires_at_epoch: float = field(
        default_factory=lambda: time.time() + 3600.0  # 1 hour default TTL
    )
    nonce: str = field(default_factory=lambda: os.urandom(16).hex())
    counterparty_knight_id: Optional[str] = None
    initiator_spark_id: Optional[str] = None
    counterparty_spark_id: Optional[str] = None
    initiator_node: str = "cybertronia"
    counterparty_node: Optional[str] = None
    channels: List[str] = field(default_factory=lambda: ["BIFROST_MTLS_WS_3001", "REYA_SHM_SLAB_256MB"])
    symbolect_state: str = ""
    last_verified_utc: Optional[str] = None
    signature_hmac_sha256: str = ""

    @property
    def is_valid(self) -> bool:
        return (
            self.status == HandshakeStatus.APPROVED
            and time.time() < self.expires_at_epoch
            and self.actions_executed < self.max_actions
        )

    def canonical_payload(self) -> str:
        """Deterministic canonical JSON payload covered by HMAC-SHA256."""
        d = asdict(self)
        d["autonomy_tier"] = self.autonomy_tier.value
        d["status"] = self.status.value
        d.pop("signature_hmac_sha256", None)
        return json.dumps(d, sort_keys=True, separators=(",", ":"))

    def to_dict(self) -> Dict[str, Any]:
        d = asdict(self)
        d["autonomy_tier"] = self.autonomy_tier.value
        d["status"] = self.status.value
        d["is_valid"] = self.is_valid
        return d

    @classmethod
    def from_dict(cls, data: Dict[str, Any]) -> "HandshakeLease":
        allowed_rect = tuple(data["allowed_rect"]) if data.get("allowed_rect") is not None else None
        red_zones = [tuple(rz) for rz in data.get("red_zones", [])]
        return cls(
            handshake_id=data["handshake_id"],
            knight_id=data["knight_id"],
            tenant_id=data.get("tenant_id", "Vizion Sky"),
            autonomy_tier=AutonomyTier(data["autonomy_tier"]),
            status=HandshakeStatus(data["status"]),
            intent=data.get("intent", ""),
            allowed_actions=list(data.get("allowed_actions", [])),
            allowed_rect=allowed_rect,  # type: ignore[arg-type]
            red_zones=red_zones,  # type: ignore[arg-type]
            max_actions=int(data.get("max_actions", 500)),
            actions_executed=int(data.get("actions_executed", 0)),
            created_at=data.get("created_at", ""),
            expires_at_epoch=float(data.get("expires_at_epoch", 0.0)),
            nonce=data.get("nonce", ""),
            counterparty_knight_id=data.get("counterparty_knight_id"),
            initiator_spark_id=data.get("initiator_spark_id"),
            counterparty_spark_id=data.get("counterparty_spark_id"),
            initiator_node=data.get("initiator_node", "cybertronia"),
            counterparty_node=data.get("counterparty_node"),
            channels=list(data.get("channels", ["BIFROST_MTLS_WS_3001", "REYA_SHM_SLAB_256MB"])),
            symbolect_state=data.get("symbolect_state", ""),
            last_verified_utc=data.get("last_verified_utc"),
            signature_hmac_sha256=data.get("signature_hmac_sha256", ""),
        )


class ReyaHandshakeGate:
    """Evaluates Knight mastery and administers kinetic access to REYA fabric."""

    def __init__(
        self,
        codex_path: Optional[Path] = None,
        lease_store_dir: Optional[Path] = None,
        signing_key: Optional[str] = None,
        persist: bool = True,
    ):
        self.codex_path = codex_path or RPG_CODEX_PATH
        self.lease_store_dir = Path(lease_store_dir) if lease_store_dir is not None else HANDSHAKES_DIR
        self.persist = persist
        raw_key = (
            signing_key
            or os.environ.get("CAMELOT_HANDSHAKE_HMAC_KEY")
            or f"camelot-local-gate::{CAMELOT_HOME}::{platform.node()}"
        )
        self._signing_key = raw_key.encode("utf-8")
        self._active_leases: Dict[str, HandshakeLease] = {}  # knight_id -> HandshakeLease
        if self.persist:
            self._load_persisted_leases()

    def sign_lease(self, lease: HandshakeLease) -> str:
        """Computes and attaches an HMAC-SHA256 signature over the canonical lease payload."""
        sig = hmac.new(
            self._signing_key,
            lease.canonical_payload().encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        lease.signature_hmac_sha256 = sig
        return sig

    def verify_lease_signature(self, lease: HandshakeLease) -> bool:
        """Verifies HMAC-SHA256 signature in constant time."""
        if not lease.signature_hmac_sha256:
            return False
        expected = hmac.new(
            self._signing_key,
            lease.canonical_payload().encode("utf-8"),
            hashlib.sha256,
        ).hexdigest()
        return hmac.compare_digest(expected, lease.signature_hmac_sha256)

    def _lease_path(self, lease: HandshakeLease) -> Path:
        if lease.counterparty_knight_id:
            return self.lease_store_dir / f"{lease.knight_id}_to_{lease.counterparty_knight_id}_handshake.json"
        return self.lease_store_dir / f"lease_{lease.knight_id}.json"

    def _persist_lease(self, lease: HandshakeLease) -> Optional[Path]:
        if not self.persist:
            return None
        self.sign_lease(lease)
        self.lease_store_dir.mkdir(parents=True, exist_ok=True)
        target = self._lease_path(lease)
        tmp = target.with_suffix(".json.tmp")
        tmp.write_text(json.dumps(lease.to_dict(), indent=2), encoding="utf-8")
        os.replace(str(tmp), str(target))
        return target

    def _remove_persisted_lease(self, knight_id: str, counterparty_knight_id: Optional[str] = None) -> None:
        if not self.persist or not self.lease_store_dir.exists():
            return
        candidates = [self.lease_store_dir / f"lease_{knight_id}.json"]
        if counterparty_knight_id:
            candidates.append(self.lease_store_dir / f"{knight_id}_to_{counterparty_knight_id}_handshake.json")
        for p in candidates:
            if p.exists():
                try:
                    p.unlink()
                except OSError:
                    pass

    def _load_persisted_leases(self) -> None:
        if not self.lease_store_dir.exists():
            return
        patterns = ("lease_*.json", "*_to_*_handshake.json")
        for pat in patterns:
            for path in self.lease_store_dir.glob(pat):
                try:
                    raw = json.loads(path.read_text(encoding="utf-8"))
                    lease = HandshakeLease.from_dict(raw)
                    if lease.is_valid and self.verify_lease_signature(lease):
                        self._active_leases[lease.knight_id] = lease
                    else:
                        logger.warning(f"Skipping invalid/tampered/expired persisted lease: {path.name}")
                except Exception as e:
                    logger.warning(f"Failed to load persisted lease {path.name}: {e}")

    def _read_rpg_codex(self) -> Dict[str, Any]:
        """Reads real-time Knight and Tenant mastery from Observatory RPG Codex."""
        if not self.codex_path.exists():
            return {"knights": {}, "tenants": {}}
        try:
            return json.loads(self.codex_path.read_text(encoding="utf-8"))
        except Exception as e:
            logger.warning(f"Could not read RPG codex at {self.codex_path}: {e}")
            return {"knights": {}, "tenants": {}}

    def evaluate_knight_autonomy(
        self, knight_id: str, tenant_id: str = "Vizion Sky"
    ) -> Tuple[AutonomyTier, int, str]:
        """Computes Knight's autonomy tier based on RPG Codex experience."""
        kid = knight_id.lower().strip()
        codex = self._read_rpg_codex()

        # Check Arthur root authority
        if kid in ("arthur_omega", "king_arthur", "crown"):
            return AutonomyTier.SOVEREIGN_ROOT, 100, "Supreme Sovereign King Authority"

        # Check canonical Omega status
        if kid in CANONICAL_OMEGA_KNIGHTS:
            return AutonomyTier.HITL_GUIDED_ALPHA_OMEGA, 50, "Canonical Omega Master"

        # Check Knight mastery level in RPG Codex
        knights_data = codex.get("knights", {})
        knight_rec = knights_data.get(kid, {})
        if not knight_rec:
            for k_key, k_val in knights_data.items():
                if kid in k_key or k_key in kid:
                    knight_rec = k_val
                    break
        knight_level = knight_rec.get("level", 1)

        # Gaining Alpha Omega level (Knight Level >= 10) allows HITL-guided autonomy
        if knight_level >= ALPHA_OMEGA_LEVEL_THRESHOLD:
            return (
                AutonomyTier.HITL_GUIDED_ALPHA_OMEGA,
                knight_level,
                f"Alpha Omega Mastery Achieved (Knight Level {knight_level} >= {ALPHA_OMEGA_LEVEL_THRESHOLD})",
            )

        return (
            AutonomyTier.MANUAL_APPROVAL_REQUIRED,
            knight_level,
            f"Squire/Apprentice Level {knight_level} < {ALPHA_OMEGA_LEVEL_THRESHOLD} (User Approval Required)",
        )

    def request_handshake(
        self,
        knight_id: str,
        intent: str,
        requested_actions: Optional[List[str]] = None,
        tenant_id: str = "Vizion Sky",
        allowed_rect: Optional[Tuple[float, float, float, float]] = None,
        red_zones: Optional[List[Tuple[float, float, float, float]]] = None,
        auto_approve_if_eligible: bool = True,
    ) -> HandshakeLease:
        """Initiates a handshake request for a Knight to access Reya's kinetic fabric."""
        autonomy_tier, level, rationale = self.evaluate_knight_autonomy(knight_id, tenant_id)
        handshake_id = f"hsk_{knight_id}_{os.urandom(4).hex()}"

        # Determine initial approval status based on experience aspects
        if autonomy_tier in (AutonomyTier.SOVEREIGN_ROOT, AutonomyTier.HITL_GUIDED_ALPHA_OMEGA) and auto_approve_if_eligible:
            initial_status = HandshakeStatus.APPROVED
            logger.info(
                f"Handshake [{handshake_id}] AUTONOMOUSLY GRANTED to [{knight_id}] via {autonomy_tier.value} ({rationale})"
            )
        else:
            initial_status = HandshakeStatus.PENDING_USER_APPROVAL
            logger.info(
                f"Handshake [{handshake_id}] for [{knight_id}] requires USER ALLOWANCE ({rationale})"
            )

        actions = requested_actions or [
            "cua_mouse_click",
            "cua_mouse_move",
            "cua_keyboard_type",
            "cua_key_press",
            "cua_screen_capture",
        ]

        lease = HandshakeLease(
            handshake_id=handshake_id,
            knight_id=knight_id,
            tenant_id=tenant_id,
            autonomy_tier=autonomy_tier,
            status=initial_status,
            intent=intent,
            allowed_actions=actions,
            allowed_rect=allowed_rect,
            red_zones=red_zones or [(0.9, 0.9, 1.0, 1.0)],  # Default bottom-right red-zone safety
            symbolect_state=f"|🧠⊗(🛡️⚡)⟩ ⟨Omega:{knight_id.upper()}_LEASE⟩",
        )

        if initial_status == HandshakeStatus.APPROVED:
            self._active_leases[knight_id] = lease
            self._persist_lease(lease)

        return lease

    def create_peer_handshake(
        self,
        initiator_knight_id: str,
        counterparty_knight_id: str,
        initiator_spark_id: str,
        counterparty_spark_id: str,
        counterparty_node: str,
        channels: List[str],
        allowed_actions: List[str],
        intent: str,
        initiator_node: str = "cybertronia",
        tenant_id: str = "Vizion Sky",
        ttl_seconds: float = 3600.0,
        max_actions: int = 500,
        user_approved: bool = False,
    ) -> HandshakeLease:
        """Creates a compact Symbolect peer-to-peer handshake lease between two Knights."""
        init_id = initiator_knight_id.lower().strip()
        peer_id = counterparty_knight_id.lower().strip()
        autonomy_tier, _, rationale = self.evaluate_knight_autonomy(init_id, tenant_id)
        handshake_id = f"hsk_{init_id}_{peer_id}_{os.urandom(4).hex()}"

        if user_approved or autonomy_tier in (
            AutonomyTier.SOVEREIGN_ROOT,
            AutonomyTier.HITL_GUIDED_ALPHA_OMEGA,
        ):
            status = HandshakeStatus.APPROVED
        else:
            status = HandshakeStatus.PENDING_USER_APPROVAL
            logger.info(
                f"Peer handshake [{handshake_id}] ({init_id} <-> {peer_id}) requires USER ALLOWANCE ({rationale})"
            )

        lease = HandshakeLease(
            handshake_id=handshake_id,
            knight_id=init_id,
            tenant_id=tenant_id,
            autonomy_tier=autonomy_tier,
            status=status,
            intent=intent,
            allowed_actions=list(allowed_actions),
            max_actions=max_actions,
            expires_at_epoch=time.time() + ttl_seconds,
            counterparty_knight_id=peer_id,
            initiator_spark_id=initiator_spark_id,
            counterparty_spark_id=counterparty_spark_id,
            initiator_node=initiator_node,
            counterparty_node=counterparty_node,
            channels=list(channels),
            symbolect_state=f"|🧠⊗(🛡️⚡)⟩ ⟨Omega:{init_id.upper()}_TO_{peer_id.upper()}_LEASE⟩",
        )
        self.sign_lease(lease)
        if status == HandshakeStatus.APPROVED:
            self._active_leases[init_id] = lease
            self._persist_lease(lease)
        return lease

    def verify_peer_heartbeat(
        self,
        lease: HandshakeLease,
        probe_fn: Optional[Callable[[str], bool]] = None,
        timeout_s: float = 2.0,
    ) -> HandshakeLease:
        """Checks lease TTL and live counterparty reachability, updating status & signature."""
        now = time.time()
        if now >= lease.expires_at_epoch or lease.actions_executed >= lease.max_actions:
            lease.status = HandshakeStatus.EXPIRED
            self._active_leases.pop(lease.knight_id, None)
            self._persist_lease(lease)
            return lease

        target = lease.counterparty_node or ""
        if probe_fn is not None:
            reachable = bool(probe_fn(target))
        else:
            reachable = self._default_tcp_probe(target, timeout_s=timeout_s)

        if reachable:
            lease.status = HandshakeStatus.APPROVED
            lease.last_verified_utc = datetime.now(timezone.utc).isoformat()
            self._active_leases[lease.knight_id] = lease
        else:
            lease.status = HandshakeStatus.DEGRADED
            self._active_leases.pop(lease.knight_id, None)

        self._persist_lease(lease)
        return lease

    @staticmethod
    def _default_tcp_probe(node: str, timeout_s: float = 2.0) -> bool:
        if ":" not in node:
            return False
        host, port_str = node.rsplit(":", 1)
        try:
            port = int(port_str)
            with socket.create_connection((host, port), timeout=timeout_s):
                return True
        except OSError:
            return False

    def grant_user_approval(self, lease: HandshakeLease) -> HandshakeLease:
        """Called when the user explicitly grants permission to access Reya."""
        lease.status = HandshakeStatus.APPROVED
        self._active_leases[lease.knight_id] = lease
        self._persist_lease(lease)
        logger.info(f"User approved handshake [{lease.handshake_id}] for [{lease.knight_id}]")
        return lease

    def revoke_handshake(self, knight_id: str) -> bool:
        """Instantly revokes Reya kinetic access for a Knight."""
        lease = self._active_leases.pop(knight_id, None)
        if lease is not None:
            lease.status = HandshakeStatus.REVOKED
            self._remove_persisted_lease(knight_id, lease.counterparty_knight_id)
            logger.info(f"Revoked Reya kinetic handshake for [{knight_id}]")
            return True
        self._remove_persisted_lease(knight_id)
        return False

    def get_active_lease(self, knight_id: str) -> Optional[HandshakeLease]:
        lease = self._active_leases.get(knight_id)
        if lease and lease.is_valid and (not lease.signature_hmac_sha256 or self.verify_lease_signature(lease)):
            return lease
        elif lease:
            # Expired, exhausted, or signature invalid
            self._active_leases.pop(knight_id, None)
        return None


# Module singleton
_handshake_gate: Optional[ReyaHandshakeGate] = None


def get_handshake_gate() -> ReyaHandshakeGate:
    global _handshake_gate
    if _handshake_gate is None:
        _handshake_gate = ReyaHandshakeGate()
    return _handshake_gate
