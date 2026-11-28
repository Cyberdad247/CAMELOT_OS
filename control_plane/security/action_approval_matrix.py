"""
Action Approval Matrix (Assimilated from Rakazo & UKG Nano Comms Cartridge)
==========================================================================
Enforces fine-grained governance over agent tool execution in Camelot-OS.
Binds tool approvals to RFC 8785 JCS canonical effect digests and prevents
arbitrary or unattended execution of high-risk actions.

Key Capabilities:
1. Three-tier tool classification: EXEMPT, AUDIT_ONLY, EXPLICIT_APPROVAL_REQUIRED.
2. Canonical digest verification: Human approval binds to exact argument hash.
3. Integration with HitlSmsGate and SoulOversight for out-of-band authorizations.
4. One-shot execution token issuance and consumption.
"""

from __future__ import annotations

from dataclasses import dataclass, field
from datetime import datetime, timezone
from enum import Enum
from typing import Any, Dict, List, Optional, Set, Tuple

from control_plane.security.effect_idempotency_governor import (
    compute_effect_digest,
    stable_json_value,
)


class ApprovalTier(str, Enum):
    EXEMPT = "EXEMPT"
    AUDIT_ONLY = "AUDIT_ONLY"
    EXPLICIT_APPROVAL_REQUIRED = "EXPLICIT_APPROVAL_REQUIRED"


class ActionApprovalStatus(str, Enum):
    AUTO_APPROVED = "AUTO_APPROVED"
    PENDING_APPROVAL = "PENDING_APPROVAL"
    APPROVED = "APPROVED"
    DENIED = "DENIED"
    DIGEST_MISMATCH = "DIGEST_MISMATCH"
    EXPIRED = "EXPIRED"


# Tools that only read or observe; exempt from human-in-the-loop gating
EXEMPT_TOOLS: Set[str] = {
    "read_file",
    "list_files",
    "search_history",
    "read_history",
    "browser_snapshot",
    "computer_observe",
    "list_fleet",
    "get_status",
    "query_memory",
    "graphiti_query",
    "memcastle_search",
}

# Tools that write bounded state and are audit-logged
AUDIT_LOGGED_TOOLS: Set[str] = {
    "write_file",
    "remember",
    "graphiti_add_fact",
    "memcastle_store",
    "update_tissue",
    "finalize_crystal",
    "spawn_squire",
}

# Consequential tools strictly requiring explicit human authorization
EXPLICIT_APPROVAL_TOOLS: Set[str] = {
    "live_telephony_dispatch",
    "audiosocket_bridge",
    "cellular_sms_dispatch",
    "delete_file",
    "archive_bot",
    "delete_bot",
    "request_secret",
    "forget_secret",
    "user_computer_act",
    "user_computer_shell",
    "git_force_push",
    "infra_purge",
    "human_gate",
}


@dataclass
class ActionApprovalGrant:
    grant_id: str
    run_id: str
    tool_name: str
    manifest_digest: str
    status: ActionApprovalStatus
    granted_by: str
    created_at: str
    expires_at: Optional[str] = None
    consumed: bool = False


class ActionApprovalMatrix:
    """
    Central evaluator and lease authority for tool actions.
    """

    def __init__(self) -> None:
        self._grants: Dict[str, ActionApprovalGrant] = {}

    def classify_tool(self, tool_name: str) -> ApprovalTier:
        """Determines the approval tier for a given tool."""
        if tool_name in EXPLICIT_APPROVAL_TOOLS:
            return ApprovalTier.EXPLICIT_APPROVAL_REQUIRED
        if tool_name in AUDIT_LOGGED_TOOLS:
            return ApprovalTier.AUDIT_ONLY
        if tool_name in EXEMPT_TOOLS:
            return ApprovalTier.EXEMPT
        # Default policy: fail closed to explicit approval required for unknown tools
        return ApprovalTier.EXPLICIT_APPROVAL_REQUIRED

    def evaluate_action_intent(
        self, run_id: str, tool_name: str, args: Dict[str, Any]
    ) -> Tuple[ActionApprovalStatus, str, str]:
        """
        Evaluates whether a tool execution can proceed immediately or requires approval.
        Returns (status, manifest_digest, message).
        """
        tier = self.classify_tool(tool_name)
        manifest_digest = compute_effect_digest(run_id, tool_name, args)

        if tier == ApprovalTier.EXEMPT:
            return ActionApprovalStatus.AUTO_APPROVED, manifest_digest, f"Tool '{tool_name}' is read-exempt"

        if tier == ApprovalTier.AUDIT_ONLY:
            return ActionApprovalStatus.AUTO_APPROVED, manifest_digest, f"Tool '{tool_name}' is bounded; audit logged"

        # Tier is EXPLICIT_APPROVAL_REQUIRED: check if an unconsumed grant exists
        grant_key = f"{run_id}:{tool_name}:{manifest_digest}"
        grant = self._grants.get(grant_key)

        if grant is not None:
            if grant.consumed:
                return ActionApprovalStatus.DENIED, manifest_digest, "Approval grant has already been consumed (one-shot lease)"
            if grant.status == ActionApprovalStatus.APPROVED:
                # Consume lease
                grant.consumed = True
                return ActionApprovalStatus.APPROVED, manifest_digest, "Action approved by operator lease"

        return ActionApprovalStatus.PENDING_APPROVAL, manifest_digest, f"High-impact tool '{tool_name}' requires human approval"

    def issue_grant(
        self, run_id: str, tool_name: str, manifest_digest: str, granted_by: str = "OPERATOR"
    ) -> ActionApprovalGrant:
        """Issues an explicit human approval grant binding to the exact manifest digest."""
        grant_key = f"{run_id}:{tool_name}:{manifest_digest}"
        grant = ActionApprovalGrant(
            grant_id=grant_key,
            run_id=run_id,
            tool_name=tool_name,
            manifest_digest=manifest_digest,
            status=ActionApprovalStatus.APPROVED,
            granted_by=granted_by,
            created_at=datetime.now(timezone.utc).isoformat(),
            consumed=False,
        )
        self._grants[grant_key] = grant
        return grant

    def revoke_grant(self, run_id: str, tool_name: str, manifest_digest: str) -> bool:
        """Revokes an outstanding approval grant."""
        grant_key = f"{run_id}:{tool_name}:{manifest_digest}"
        grant = self._grants.get(grant_key)
        if grant:
            grant.status = ActionApprovalStatus.DENIED
            return True
        return False


# Global singleton matrix
APPROVAL_MATRIX = ActionApprovalMatrix()
