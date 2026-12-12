# Copyright (c) 2026 Invisioned Marketing inc. All Rights Reserved.
"""Unit tests for Tabularis MCP read-only SQL guard."""

from control_plane.security.tabularis_mcp_guard import evaluate_tabularis_sql


def test_allows_select_and_explain() -> None:
    assert evaluate_tabularis_sql("SELECT id, title FROM notebooks LIMIT 10;").allowed is True
    assert evaluate_tabularis_sql("EXPLAIN SELECT * FROM sources").allowed is True
    assert evaluate_tabularis_sql("SHOW DATABASES;").allowed is True


def test_allows_read_only_cte_and_pragma() -> None:
    cte = "WITH recent AS (SELECT * FROM notes) SELECT * FROM recent"
    assert evaluate_tabularis_sql(cte).allowed is True
    assert evaluate_tabularis_sql("PRAGMA table_info(notebooks);").allowed is True


def test_blocks_mutations_with_hitl_gate() -> None:
    for stmt in [
        "DELETE FROM notebooks WHERE id = 1",
        "UPDATE sources SET title = 'x'",
        "INSERT INTO notes VALUES (1, 'a')",
        "DROP TABLE notebooks",
        "/* sneaky */ ALTER TABLE notes ADD COLUMN x TEXT",
        "PRAGMA journal_mode = WAL",
    ]:
        decision = evaluate_tabularis_sql(stmt)
        assert decision.allowed is False
        assert decision.requires_hitl is True


def test_blocks_multi_statement_injection() -> None:
    decision = evaluate_tabularis_sql("SELECT 1; DROP TABLE notebooks;")
    assert decision.allowed is False
    assert decision.requires_hitl is True
