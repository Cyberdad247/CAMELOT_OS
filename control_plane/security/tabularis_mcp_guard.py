# Copyright (c) 2026 Invisioned Marketing inc. All Rights Reserved.
"""Read-only SQL guard for Tabularis MCP integration under ANYA_GATE."""

from __future__ import annotations

import re
from dataclasses import dataclass

_READ_ONLY_PREFIXES = frozenset({"SELECT", "EXPLAIN", "SHOW", "DESCRIBE", "DESC", "WITH"})
_MUTATING_KEYWORDS = re.compile(
    r"\b(INSERT|UPDATE|DELETE|DROP|ALTER|CREATE|TRUNCATE|REPLACE|MERGE|ATTACH|DETACH|GRANT|REVOKE|EXEC|CALL)\b",
    re.IGNORECASE,
)
_LINE_COMMENT = re.compile(r"--[^\n]*")
_BLOCK_COMMENT = re.compile(r"/\*.*?\*/", re.DOTALL)


@dataclass(frozen=True)
class SqlGateDecision:
    """Decision returned by the Tabularis MCP SQL guard."""

    allowed: bool
    requires_hitl: bool
    reason: str
    first_verb: str


def _strip_comments(sql: str) -> str:
    cleaned = _BLOCK_COMMENT.sub(" ", sql)
    return _LINE_COMMENT.sub(" ", cleaned).strip()


def evaluate_tabularis_sql(sql: str) -> SqlGateDecision:
    """Allow single read-only SQL statements; route mutations to HUMAN_GATE."""
    cleaned = _strip_comments(sql)
    if not cleaned:
        return SqlGateDecision(False, False, "Empty SQL statement", "")

    # Reject stacked/multi-statement SQL to prevent piggybacked mutations.
    body = cleaned.rstrip(";").strip()
    if ";" in body:
        return SqlGateDecision(False, True, "Multi-statement SQL requires HUMAN_GATE", "MULTI")

    first_verb = body.split(None, 1)[0].upper()
    if _MUTATING_KEYWORDS.search(body):
        return SqlGateDecision(
            False,
            True,
            f"Mutating SQL ({first_verb}) blocked in read-only mode; HUMAN_GATE required",
            first_verb,
        )

    if first_verb == "PRAGMA":
        if "=" in body:
            return SqlGateDecision(
                False, True, "PRAGMA assignment requires HUMAN_GATE", first_verb
            )
        return SqlGateDecision(True, False, "Read-only PRAGMA allowed", first_verb)

    if first_verb in _READ_ONLY_PREFIXES:
        return SqlGateDecision(True, False, f"Read-only {first_verb} allowed", first_verb)

    return SqlGateDecision(
        False, True, f"Unrecognized verb {first_verb} requires HUMAN_GATE", first_verb
    )
