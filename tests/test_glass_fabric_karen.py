# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Camelot Apex OS — Tests for Glass Fabric KAREN (Capture-Ingest-Audit)
"""Resolver, fold shim idempotence, boot gating, watchtower surfacing."""

from __future__ import annotations

import json
import os
import threading
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

import pytest

from control_plane.infra import boot_sequence
from control_plane.infra import glass_fabric_karen as karen_mod
from control_plane.infra.delta_paths import (
    graph_deltas_path,
    karen_artifact_path,
    karen_audit_dir,
    karen_fold_state_path,
)


def _write_journal_record(home: Path, seq: int, payload: dict, kind: str = "karen_batch") -> None:
    records = karen_audit_dir(home) / "records"
    records.mkdir(parents=True, exist_ok=True)
    record = {
        "seq": seq,
        "ts_utc": "2026-12-10T05:00:00Z",
        "kind": kind,
        "payload": json.dumps(payload),
    }
    (records / f"{seq:020d}.json").write_text(json.dumps(record) + "\n", encoding="utf-8")


def _payload(seq_range=(1, 3)) -> dict:
    return {
        "title": "Glass Fabric KAREN delta batch: 3 events",
        "actor": "KAREN_GLASS_FABRIC",
        "scope": ["vfs://worldtree/tissue/x.txt"],
        "verification": ["deltas seq 0->3"],
        "tag": "glass-fabric-karen",
        "seq_range": list(seq_range),
        "types": {"MODIFY": 3},
        "distinct_paths": 1,
    }


# ---------------------------------------------------------------------------
# delta_paths resolver
# ---------------------------------------------------------------------------


def test_resolver_env_override_wins(tmp_path, monkeypatch):
    monkeypatch.setenv("CAMELOT_GRAPH_DELTAS_PATH", "C:/tmp/custom_deltas.jsonl")
    assert graph_deltas_path(tmp_path) == Path("C:/tmp/custom_deltas.jsonl")


def test_resolver_prefers_telemetry_then_legacy_fallback(tmp_path, monkeypatch):
    monkeypatch.delenv("CAMELOT_GRAPH_DELTAS_PATH", raising=False)
    current = graph_deltas_path(tmp_path)
    assert current == tmp_path / "03_VAULT" / "runtime_state" / "telemetry" / "graph_deltas.jsonl"
    legacy = tmp_path / "03_VAULT" / "runtime_state" / "open_notebook" / "graph_deltas.jsonl"
    legacy.parent.mkdir(parents=True, exist_ok=True)
    legacy.write_text("{}\n", encoding="utf-8")
    assert graph_deltas_path(tmp_path) == legacy
    current.parent.mkdir(parents=True, exist_ok=True)
    current.write_text("{}\n", encoding="utf-8")
    assert graph_deltas_path(tmp_path) == current


# ---------------------------------------------------------------------------
# artifact loading
# ---------------------------------------------------------------------------


def test_artifact_defaults_when_missing(tmp_path):
    data = karen_mod.load_karen_artifact(tmp_path)
    assert data["status"] == "STANDBY"
    assert data["mode"] == "CIA_CAPTURE_INGEST_AUDIT"
    assert "watcher_alive" in data["watchdog"]
    assert data["fold"]["pending"] == 0


def test_artifact_merges_and_reports_fold_pending(tmp_path):
    karen_artifact_path(tmp_path).parent.mkdir(parents=True, exist_ok=True)
    karen_artifact_path(tmp_path).write_text(
        json.dumps({"status": "SYNCED", "audit_last_seq": 5, "total_events": 42}),
        encoding="utf-8",
    )
    karen_fold_state_path(tmp_path).write_text(
        json.dumps({"folded_seq": 2, "folded_delta_seq": 9, "total_folded": 2}),
        encoding="utf-8",
    )
    data = karen_mod.load_karen_artifact(tmp_path)
    assert data["status"] == "SYNCED"
    assert data["total_events"] == 42
    assert data["fold"]["pending"] == 3
    assert data["fold"]["folded_delta_seq"] == 9


# ---------------------------------------------------------------------------
# fold shim: append, idempotence, replay dedup, dry-run
# ---------------------------------------------------------------------------


@pytest.fixture
def fake_ledger(monkeypatch):
    calls: dict[str, list] = {"append": [], "reconcile": []}

    def _append(**kwargs):
        calls["append"].append(kwargs)
        return {"status": "UPDATED"}

    def _reconcile():
        calls["reconcile"].append(True)
        return {"status": "ALL_LEDGERS_RECONCILED"}

    monkeypatch.setattr(karen_mod, "append_provenance_entry", _append)
    monkeypatch.setattr(karen_mod, "reconcile_all_ledgers", _reconcile)
    return calls


def test_fold_appends_once_and_advances(tmp_path, fake_ledger):
    _write_journal_record(tmp_path, 1, _payload())
    result = karen_mod.fold_audit_records(tmp_path)
    assert result["status"] == "FOLDED"
    assert result["folded"] == 1
    assert len(fake_ledger["append"]) == 1
    assert fake_ledger["append"][0]["actor"] == "KAREN_GLASS_FABRIC"
    assert len(fake_ledger["reconcile"]) == 1
    state = json.loads(karen_fold_state_path(tmp_path).read_text(encoding="utf-8"))
    assert state["folded_seq"] == 1
    assert state["folded_delta_seq"] == 3

    again = karen_mod.fold_audit_records(tmp_path)
    assert again["status"] == "IDLE"
    assert len(fake_ledger["append"]) == 1


def test_fold_dry_run_writes_nothing(tmp_path, fake_ledger):
    _write_journal_record(tmp_path, 1, _payload())
    result = karen_mod.fold_audit_records(tmp_path, dry_run=True)
    assert result["folded"] == 1
    assert fake_ledger["append"] == []
    assert not karen_fold_state_path(tmp_path).exists()


def test_fold_skips_crash_replay_duplicates(tmp_path, fake_ledger):
    _write_journal_record(tmp_path, 1, _payload((1, 3)))
    karen_mod.fold_audit_records(tmp_path)
    # Same delta range re-audited under a new journal seq (crash between
    # journal append and cursor save): must not mint a second ledger row.
    _write_journal_record(tmp_path, 2, _payload((1, 3)))
    result = karen_mod.fold_audit_records(tmp_path)
    assert result["skipped_replay"] == 1
    assert len(fake_ledger["append"]) == 1


def test_fold_ignores_non_karen_records(tmp_path, fake_ledger):
    _write_journal_record(tmp_path, 1, {"note": "x"}, kind="diagnostic")
    result = karen_mod.fold_audit_records(tmp_path)
    assert result["status"] == "IDLE"
    assert fake_ledger["append"] == []


# ---------------------------------------------------------------------------
# boot gating
# ---------------------------------------------------------------------------


class _FakeProc:
    def __init__(self, pid: int):
        self.pid = pid

    def poll(self):
        return None


def test_boot_karen_env_kill_switch(tmp_path, monkeypatch):
    monkeypatch.setenv("CAMELOT_GLASS_KAREN", "0")
    ok, msg = boot_sequence.boot_glass_fabric_karen(tmp_path)
    assert ok is True
    assert "disabled" in msg


def test_boot_karen_missing_binary(tmp_path, monkeypatch):
    monkeypatch.delenv("CAMELOT_GLASS_KAREN", raising=False)
    ok, msg = boot_sequence.boot_glass_fabric_karen(tmp_path)
    assert ok is False
    assert "not compiled" in msg


def test_boot_karen_already_running_pidfile(tmp_path, monkeypatch):
    monkeypatch.delenv("CAMELOT_GLASS_KAREN", raising=False)
    exe = tmp_path / "crates" / "camelot-karen" / "camelot-karen.exe"
    exe.parent.mkdir(parents=True, exist_ok=True)
    exe.write_bytes(b"MZ")
    log_dir = tmp_path / "logs"
    log_dir.mkdir(parents=True, exist_ok=True)
    (log_dir / "glass_karen.pid").write_text(str(os.getpid()), encoding="ascii")

    def _boom(*a, **k):  # pragma: no cover - must never be called
        raise AssertionError("spawn must not run when already alive")

    monkeypatch.setattr(boot_sequence, "_spawn_persistent_daemon", _boom)
    ok, msg = boot_sequence.boot_glass_fabric_karen(tmp_path)
    assert ok is True
    assert "already running" in msg


def test_boot_karen_spawns_when_binary_present(tmp_path, monkeypatch):
    monkeypatch.delenv("CAMELOT_GLASS_KAREN", raising=False)
    exe = tmp_path / "crates" / "camelot-karen" / "camelot-karen.exe"
    exe.parent.mkdir(parents=True, exist_ok=True)
    exe.write_bytes(b"MZ")
    spawned: dict = {}

    def _fake_spawn(cmd, **kwargs):
        spawned["cmd"] = cmd
        return _FakeProc(4242)

    monkeypatch.setattr(boot_sequence, "_spawn_persistent_daemon", _fake_spawn)
    ok, msg = boot_sequence.boot_glass_fabric_karen(tmp_path)
    assert ok is True
    assert "PID=4242" in msg
    assert "--watch" in spawned["cmd"]
    assert (tmp_path / "logs" / "glass_karen.pid").read_text() == "4242"


# ---------------------------------------------------------------------------
# watchtower surfacing + HUD + render
# ---------------------------------------------------------------------------


def test_watchtower_hud_sample_all_shape():
    from control_plane.infra.watchtower import WatchtowerHUD

    snap = WatchtowerHUD().sample_all()
    assert isinstance(snap.process_ws_mb, float)
    assert isinstance(snap.cpu_percent, float)
    assert snap.alert_level.value in ("GREEN", "WARN", "CRITICAL", "UNKNOWN")


def test_glass_fabric_probe_reads_artifact(tmp_path):
    from control_plane.infra.watchtower import glass_fabric_probe

    karen_artifact_path(tmp_path).parent.mkdir(parents=True, exist_ok=True)
    karen_artifact_path(tmp_path).write_text(
        json.dumps(
            {
                "status": "SYNCED",
                "events_in_batch": 7,
                "total_events": 99,
                "seq_cursor": 12,
                "lag": 0,
                "last_sync_utc": "2026-12-10T05:00:00Z",
                "watchdog": {"watcher_alive": True, "watcher_pid": 123},
            }
        ),
        encoding="utf-8",
    )
    probe = glass_fabric_probe(tmp_path)
    assert probe["status"] == "SYNCED"
    assert probe["watcher_alive"] is True
    assert probe["total_events"] == 99


def test_render_includes_karen_section():
    from control_plane.infra.watchtower import render_watchtower_visual

    telemetry = {
        "level": "GREEN",
        "cycle": 1,
        "timestamp": "2026-12-10T05:00:00+00:00",
        "commit_pct": 10.0,
        "cpu_pct": 5.0,
        "physical_available_bytes": 8 * 1024**3,
        "process_working_set_mb": 50.0,
        "node_ceiling_ok": True,
        "glass_fabric": {
            "status": "SYNCED",
            "events_in_batch": 3,
            "total_events": 42,
            "watcher_alive": True,
            "lag": 0,
            "fold_pending": 0,
            "last_sync_utc": "2026-12-10T05:00:00Z",
            "seq_cursor": 9,
        },
    }
    rendered = render_watchtower_visual(telemetry)
    assert "[6] GLASS FABRIC KAREN" in rendered
    assert "SYNCED" in rendered


def test_glass_fabric_cockpit_route_serves_karen_card(monkeypatch):
    from control_plane.infra.htmx_server import CanonicalHTMXHandler

    monkeypatch.setattr(karen_mod, "fold_audit_records", lambda *a, **k: {"folded": 0})

    class DummyHandler:
        def __init__(self):
            self.path = "/docs/glass-fabric"
            self.response = ""
            self.status = 0

        def _send_html(self, html_content: str, status: int = 200) -> None:
            self.response = html_content
            self.status = status

        def _send_json(self, data, status: int = 200) -> None:
            self.response = json.dumps(data)
            self.status = status

    handler = DummyHandler()
    CanonicalHTMXHandler.do_GET(handler)
    assert handler.status == 200
    assert "KAREN Audit Bridge" in handler.response


# ---------------------------------------------------------------------------
# watchdog probe (live localhost HTTP)
# ---------------------------------------------------------------------------


def test_health_probe_and_reachability_http_kind(tmp_path):
    from control_plane.dispatch.vps_fabric_toggle import (
        DynamicTopologyManager,
        _health_probe,
    )

    class _Handler(BaseHTTPRequestHandler):
        def do_GET(self):  # noqa: N802 - http.server API name
            if self.path == "/health":
                self.send_response(200)
                self.end_headers()
                self.wfile.write(b'{"status":"ok"}')
            else:
                self.send_response(404)
                self.end_headers()

        def log_message(self, *args):  # silence test output
            pass

    server = ThreadingHTTPServer(("127.0.0.1", 0), _Handler)
    port = server.server_address[1]
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        assert _health_probe("127.0.0.1", port, 2.0, "") is not None
        manager = DynamicTopologyManager(state_file=tmp_path / "state.json")
        result = manager.check_vps_reachability(
            tailscale_ip="127.0.0.1", public_ip="127.0.0.1", ports=[port], timeout_sec=2.0
        )
        assert result["reachable"] is True
        assert result["probe_kind"] == "http"
        assert result["connected_endpoint"] == f"127.0.0.1:{port}"
    finally:
        server.shutdown()
        server.server_close()
