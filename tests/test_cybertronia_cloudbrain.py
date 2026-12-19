# SPDX-License-Identifier: MIT
# -*- coding: utf-8 -*-
"""Tests for the Cybertronia thin-node CloudBrain and Anya bridge."""

import json

from control_plane.infra import cybertronia_cloudbrain as cb
from control_plane.infra.thin_node_profile import (
    ANYA_NOTEBOOK_UUID,
    CLOUDBRAIN_TIERS,
    HUB_OUTBOX_INGEST_PATH,
    WORLDTREE_ROOT_UUID,
    profile_snapshot,
)


def test_cloudbrain_contract_ownership() -> None:
    contract = cb.cloudbrain_contract()
    owners = {tier["tier"]: tier["owner"] for tier in contract["tiers"]}
    assert owners["L1_flash_hot_cache"] == "hub"
    assert owners["L2_vector_semantic"] == "hub"
    assert owners["L2_local_knn"] == "edge"
    assert owners["L3_living_tissue"] == "edge"
    assert owners["L4_sovereign_cloudbrain"] == "hub"
    assert contract["write_path"]["mode"] == "hub_outbox"
    assert contract["write_path"]["direct_notebooklm_writes"] is False
    assert contract["write_path"]["ingest_path"] == HUB_OUTBOX_INGEST_PATH
    assert contract["worldtree_root_uuid"] == WORLDTREE_ROOT_UUID
    assert contract["anya_gate"]["notebook_uuid"] == ANYA_NOTEBOOK_UUID


def test_profile_snapshot_exposes_cloudbrain() -> None:
    snap = profile_snapshot()
    cloudbrain = snap["cloudbrain"]
    assert cloudbrain["tiers"] == [dict(tier) for tier in CLOUDBRAIN_TIERS]
    assert cloudbrain["direct_notebooklm_writes"] is False
    assert cloudbrain["anya_notebook_uuid"] == ANYA_NOTEBOOK_UUID


def test_submit_event_online_delivers_to_hub(monkeypatch, tmp_path) -> None:
    calls = []

    def fake_post(url, payload=None, timeout_s=2.0):
        calls.append((url, payload))
        return 200, b""

    monkeypatch.setattr(cb, "http_request", fake_post)
    res = cb.submit_cloudbrain_event("status", "edge online", home=tmp_path)
    assert res["delivered"] is True
    assert res["offline_outbox"] is False
    assert calls[0][0].endswith(HUB_OUTBOX_INGEST_PATH)
    assert calls[0][1]["node"] == "cybertronia"
    assert not (tmp_path / cb.OFFLINE_OUTBOX_REL).exists()


def test_submit_event_offline_buffers(monkeypatch, tmp_path) -> None:
    monkeypatch.setattr(cb, "http_request", lambda *a, **k: (0, b""))
    res = cb.submit_cloudbrain_event("status", "edge island", home=tmp_path)
    assert res["delivered"] is False
    assert res["offline_outbox"] is True
    assert res["pending"] == 1
    lines = (tmp_path / cb.OFFLINE_OUTBOX_REL).read_text(encoding="utf-8").splitlines()
    event = json.loads(lines[0])
    assert event["kind"] == "status"
    assert event["worldtree_root"] == WORLDTREE_ROOT_UUID


def test_sync_with_anya_records_snapshot(monkeypatch, tmp_path) -> None:
    monkeypatch.setattr(cb, "http_request", lambda *a, **k: (200, b""))
    record = cb.sync_with_anya("show system status", home=tmp_path)
    assert record["anya_notebook_uuid"] == ANYA_NOTEBOOK_UUID
    assert record["route_knight"]
    assert record["cloudbrain"]["delivered"] is True
    saved = json.loads((tmp_path / cb.ANYA_SNAPSHOT_REL).read_text(encoding="utf-8"))
    assert saved["intent"] == "show system status"
    assert saved["hitl_tier"] in ("AUTO", "PROMPT", "HUMAN_GATE")
