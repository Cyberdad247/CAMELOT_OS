"""Dependency gate distinguishes vulnerable reports from failed scans."""

import importlib.util
from datetime import date
from pathlib import Path

import pytest


def gate():
    path = Path(__file__).resolve().parents[1] / "scripts" / "check_supply_chain.py"
    spec = importlib.util.spec_from_file_location("supply_chain_gate", path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


def test_python_scan_blocks_findings_and_skipped_dependencies():
    module = gate()
    report = {"dependencies": [{"name": "demo", "version": "1", "vulns": [{"id": "PYSEC-1"}]}]}
    assert module.evaluate("python", report, 1, []) == ["PYSEC-1"]
    with pytest.raises(ValueError, match="skipped"):
        module.evaluate("python", {"dependencies": [{"name": "demo", "skip_reason": "unknown"}]}, 0, [])


def test_npm_only_high_or_critical_block():
    report = {"auditReportVersion": 2, "vulnerabilities": {
        "severe": {"severity": "high"}, "minor": {"severity": "low"}}}
    assert gate().evaluate("npm", report, 1, []) == ["npm:severe"]


def test_scanner_failure_never_becomes_a_clean_scan():
    module = gate()
    with pytest.raises(ValueError, match="scanner"):
        module.evaluate("python", {"dependencies": []}, 1, [])
    with pytest.raises(ValueError, match="scanner"):
        module.evaluate("npm", {"error": {"code": "ENETWORK"}}, 1, [])


def test_exceptions_require_owner_reason_and_future_expiry():
    module = gate()
    today = date(2026, 12, 9)
    accepted = {"id": "PYSEC-1", "owner": "maintainer", "reason": "reviewed upstream fix", "expires": "2026-12-10"}
    assert module.accepted_ids([accepted], today=today) == {"PYSEC-1"}
    with pytest.raises(ValueError, match="expired"):
        module.accepted_ids([{**accepted, "expires": "2026-12-09"}], today=today)
    with pytest.raises(ValueError, match="owner"):
        module.accepted_ids([{**accepted, "owner": ""}], today=today)
