"""Runtime spools preserve existing data and enforce bounded intake."""

import json
from pathlib import Path

import pytest

from scripts import finalize_open_notebook_crystal as crystal
from vfs import cloudbrain_outbox as outbox_module


def test_default_outbox_imports_legacy_once_without_modifying_it(tmp_path, monkeypatch):
    legacy = tmp_path / "cloudbrain_outbox.jsonl"
    original = json.dumps({"id": "pending-1", "title": "preserve me"}) + "\n"
    legacy.write_text(original, encoding="utf-8")
    live = tmp_path / "volatile" / legacy.name
    monkeypatch.setattr(outbox_module, "LEGACY_OUTBOX_FILE", legacy, raising=False)
    monkeypatch.setattr(outbox_module, "OUTBOX_FILE", live)
    monkeypatch.setattr(outbox_module, "OUTBOX_DLQ", live.with_name("dlq.jsonl"))
    queue = outbox_module.CloudBrainOutbox()
    assert queue.read_all_pending()[0]["id"] == "pending-1"
    live.write_text("", encoding="utf-8")
    assert outbox_module.CloudBrainOutbox().pending_count() == 0
    assert legacy.read_text(encoding="utf-8") == original


def test_outbox_capacity_rejects_intake_without_dropping_pending(tmp_path, monkeypatch):
    queue = outbox_module.CloudBrainOutbox(tmp_path / "queue.jsonl", tmp_path / "dlq.jsonl")
    pending = '{"id":"keep"}\n'
    queue.path.write_text(pending, encoding="utf-8")
    monkeypatch.setattr(outbox_module, "MAX_OUTBOX_BYTES", len(pending), raising=False)
    with pytest.raises(BufferError, match="capacity"):
        queue.enqueue("NOTE", "anya", "new", "must not overwrite")
    assert queue.path.read_text(encoding="utf-8") == pending


def test_graph_spool_rotates_without_removing_existing_segments(tmp_path):
    path = tmp_path / "graph_deltas.crystal.jsonl"
    record = {"id": "one"}
    size = len((json.dumps(record) + "\n").encode())
    crystal._append_graph_delta(path, record, max_bytes=size, segments=2)
    crystal._append_graph_delta(path, record, max_bytes=size, segments=2)
    before = {p.name: p.read_bytes() for p in tmp_path.iterdir()}
    with pytest.raises(BufferError, match="capacity"):
        crystal._append_graph_delta(path, record, max_bytes=size, segments=2)
    assert {p.name: p.read_bytes() for p in tmp_path.iterdir()} == before


def test_default_runtime_outputs_are_in_volatile_directory():
    for path in (crystal.GRAPH_DELTAS_PATH, outbox_module.OUTBOX_FILE,
                 outbox_module.OUTBOX_DLQ, outbox_module.OUTBOX_DRAIN_STATUS):
        assert "volatile" in Path(path).parts
