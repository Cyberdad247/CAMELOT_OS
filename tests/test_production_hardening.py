# SPDX-License-Identifier: MIT
"""Unit tests for Production Hardening: Budget Circuit Breaker, Mnemosyne SyncWorker, TinyMonitor HMAC."""

from __future__ import annotations

import hashlib
import hmac
import json
from pathlib import Path

import pytest

from control_plane.dispatch.vps_mobile_mesh_bridge import verify_tinymonitor_hmac
from control_plane.infra import tinyfish_adapter as tfa
from control_plane.infra.mnemosyne_sorting_engine import MnemosyneSortingEngine, NotebookTarget
from squires.mnemosyne_squires import MnemosyneSquireGuild


def test_tinyfish_budget_circuit_breaker_blocks_over_daily_cap(tmp_path: Path) -> None:
    qpath = tmp_path / "tinyfish_quota.json"
    ok1, s1 = tfa.check_and_reserve_agent_budget(6, max_daily_steps=10, quota_path=qpath)
    assert ok1 is True
    assert s1["agent_steps_reserved"] == 6

    ok2, s2 = tfa.check_and_reserve_agent_budget(6, max_daily_steps=10, quota_path=qpath)
    assert ok2 is False
    assert s2["agent_steps_reserved"] == 6
    assert s2["max_daily_agent_steps"] == 10


def test_tinyfish_error_classifier_handles_429_and_402() -> None:
    e429 = tfa.classify_api_error(RuntimeError("HTTP 429 Too Many Requests: rate limit exceeded"))
    assert e429["http_status"] == 429
    assert e429["retryable"] is True
    assert e429["circuit_state"] == "RATE_LIMITED"

    e402 = tfa.classify_api_error(RuntimeError("HTTP 402 Payment Required: insufficient wallet balance"))
    assert e402["http_status"] == 402
    assert e402["retryable"] is False
    assert e402["circuit_state"] == "WALLET_DEPLETED"


def test_mnemosyne_sync_worker_drains_and_dead_letters(tmp_path: Path) -> None:
    targets = [
        NotebookTarget(
            target_id="LADY_APIS",
            notebook_id="nb-apis",
            target_kind="knight",
            vfs_path="vfs://lady_apis/",
            domain_tags=["research", "foraging"],
        ),
        NotebookTarget(
            target_id="SIR_CODEX",
            notebook_id="nb-codex",
            target_kind="knight",
            vfs_path="vfs://sir_codex/",
            domain_tags=["rust", "wasm"],
        ),
    ]
    guild = MnemosyneSquireGuild(
        engine=MnemosyneSortingEngine(targets=targets),
        routed_dir=tmp_path / "routed",
        ledger_path=tmp_path / "ledger.json",
    )
    guild.ingest_and_route(
        title="Rust WASM Research Foraging",
        content="Rust wasm research foraging findings.",
        push_live=False,
    )

    # First drain: LADY_APIS succeeds, SIR_CODEX fails -> retry_count=1
    def fake_push(target_id: str, mode: str, payload: str, title: str) -> bool:
        if target_id == "LADY_APIS":
            return True
        raise RuntimeError("transient network error")

    r1 = guild.drain_outbox(batch_size=10, max_retries=2, push_fn=fake_push)
    assert r1["pushed"] == 1
    assert r1["dead_lettered"] == 0

    # Second drain: SIR_CODEX fails again -> reaches max_retries=2 -> dead_letter=True
    r2 = guild.drain_outbox(batch_size=10, max_retries=2, push_fn=fake_push)
    assert r2["attempted"] == 1
    assert r2["dead_lettered"] == 1

    ledger = json.loads((tmp_path / "ledger.json").read_text(encoding="utf-8"))
    codex_row = next(d for d in ledger["deliveries"] if d["target_id"] == "SIR_CODEX")
    assert codex_row["dead_letter"] is True


def test_tinymonitor_webhook_hmac_verification(monkeypatch: pytest.MonkeyPatch) -> None:
    body = b'{"title":"CVE Alert","summary":"New Rust advisory"}'

    # Unconfigured -> 503 fail-closed
    monkeypatch.delenv("TINYFISH_WEBHOOK_SECRET", raising=False)
    monkeypatch.delenv("CAMELOT_DASHBOARD_OPERATOR_TOKEN", raising=False)
    ok_unconf, code_unconf, _ = verify_tinymonitor_hmac(body, "sha256=abc")
    assert ok_unconf is False
    assert code_unconf == 503

    # Configured -> bad sig 401, valid sig 200
    monkeypatch.setenv("TINYFISH_WEBHOOK_SECRET", "unit-test-webhook-secret")
    ok_bad, code_bad, _ = verify_tinymonitor_hmac(body, "sha256=deadbeef")
    assert ok_bad is False
    assert code_bad == 401

    good_sig = "sha256=" + hmac.new(b"unit-test-webhook-secret", body, hashlib.sha256).hexdigest()
    ok_good, code_good, _ = verify_tinymonitor_hmac(body, good_sig)
    assert ok_good is True
    assert code_good == 200


def test_hermes_edge_mcp_server_guards_and_jsonrpc() -> None:
    from control_plane.mcp import hermes_edge_mcp_server as hem

    init = hem.handle_jsonrpc({"jsonrpc": "2.0", "id": 1, "method": "initialize"})
    assert init is not None
    assert init["result"]["serverInfo"]["name"] == "camelot-edge"

    tools = hem.handle_jsonrpc({"jsonrpc": "2.0", "id": 2, "method": "tools/list"})
    assert tools is not None
    names = {t["name"] for t in tools["result"]["tools"]}
    assert {"edge_fleet_status", "edge_probe_device", "edge_s26_status", "edge_dispatch_action"} <= names

    # Rejects non-Tailscale IP (SSRF guard)
    blocked_ip = hem.tool_edge_dispatch_action("8.8.8.8", "ping")
    assert blocked_ip["ok"] is False
    assert blocked_ip["blocked_by"] == "TAILNET_GUARD"

    # Rejects non-allowlisted action
    blocked_act = hem.tool_edge_dispatch_action("100.118.224.52", "rm_rf")
    assert blocked_act["ok"] is False
    assert blocked_act["blocked_by"] == "ALLOWLIST_GUARD"

    # Rejects secret material via SIR_GHOST
    blocked_sec = hem.tool_edge_dispatch_action(
        "100.118.224.52", "ping", note="sk-tinyfish-1234567890abcdef1234567890"
    )
    assert blocked_sec["ok"] is False
    assert blocked_sec["blocked_by"] == "SIR_GHOST"

