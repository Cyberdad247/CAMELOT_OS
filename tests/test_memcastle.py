# SPDX-License-Identifier: MIT

"""Tests for MemCastle — the sqlite-vec local vector store."""
import importlib.util
import sys
from pathlib import Path

import pytest

_MC_PATH = Path(__file__).resolve().parent.parent / "control_plane" / "memcastle.py"
_spec = importlib.util.spec_from_file_location("memcastle", _MC_PATH)
memcastle = importlib.util.module_from_spec(_spec)
sys.modules["memcastle"] = memcastle
_spec.loader.exec_module(memcastle)


@pytest.fixture()
def castle(tmp_path):
    mc = memcastle.MemCastle(db_path=tmp_path / "mc.db", dim=128)
    yield mc
    mc.close()


def test_store_and_count(castle):
    castle.store("forge the cybertronia server", source="phase2", knight="codex")
    castle.store("wire runes to rust engines", source="phase3", knight="codex")
    assert castle.count() == 2


def test_knn_returns_nearest_first(castle):
    castle.store("deploy the go router via tailscale funnel", source="net")
    castle.store("strip context noise with the rust rtk engine", source="kinetic")
    castle.store("bananas and fruit smoothies", source="noise")
    hits = castle.search("rust engine for stripping noise", k=3)
    assert len(hits) == 3
    # The kinetic/rtk doc should rank above the unrelated smoothie doc.
    ranks = {h["text"]: i for i, h in enumerate(hits)}
    assert ranks["strip context noise with the rust rtk engine"] < ranks["bananas and fruit smoothies"]
    # distances are sorted ascending (nearest first)
    dists = [h["distance"] for h in hits]
    assert dists == sorted(dists)


def test_persists_across_reopen(tmp_path):
    p = tmp_path / "persist.db"
    mc1 = memcastle.MemCastle(db_path=p, dim=64)
    mc1.store("persistent knowledge crystal", source="vault")
    mc1.close()
    mc2 = memcastle.MemCastle(db_path=p, dim=64)
    assert mc2.count() == 1
    assert mc2.search("knowledge", k=1)[0]["text"] == "persistent knowledge crystal"
    mc2.close()


def test_dim_mismatch_rejected(castle):
    with pytest.raises(ValueError):
        castle.store("bad", embedding=[0.0] * 999)


def test_hybrid_search_fuses_lexical_and_semantic_matches(tmp_path):
    mc = memcastle.MemCastle(db_path=tmp_path / "hybrid.db", dim=4)
    try:
        # Doc 1: exact lexical match for "excalibur", orthogonal vector to query
        id_lex = mc.store("excalibur tether calibration guide", embedding=[0.0, 1.0, 0.0, 0.0], source="ops", knight="helios")
        # Doc 2: exact semantic vector match, zero lexical overlap
        id_sem = mc.store("quantum lattice resonance notes", embedding=[1.0, 0.0, 0.0, 0.0], source="lab", knight="merlin")
        # Doc 3: matches BOTH lexically and semantically -> highest RRF score
        id_both = mc.store("excalibur quantum gateway protocol", embedding=[0.95, 0.31, 0.0, 0.0], source="core", knight="anya")
        # Doc 4: unrelated noise
        mc.store("bananas and mango smoothies", embedding=[0.0, 0.0, 1.0, 0.0], source="noise", knight="none")

        hits = mc.hybrid_search("excalibur", k=4, embedding=[1.0, 0.0, 0.0, 0.0])
        assert len(hits) == 4
        assert all(set(h.keys()) == {"id", "score", "text", "source", "knight", "ts"} for h in hits)
        scores = [h["score"] for h in hits]
        assert scores == sorted(scores, reverse=True)
        # Doc matching both lexical + semantic ranks first via RRF fusion
        assert hits[0]["id"] == id_both
        top3_ids = {h["id"] for h in hits[:3]}
        assert {id_lex, id_sem, id_both} == top3_ids
    finally:
        mc.close()


@pytest.mark.parametrize(
    "special_query,expected_doc",
    [
        ("C++", "C++ memory management and RAII patterns"),
        ("foo:bar", "service endpoint config foo:bar enabled"),
        ("//SCAN", "runic command //SCAN sweeps the perimeter"),
    ],
)
def test_hybrid_search_handles_fts5_special_punctuation(castle, special_query, expected_doc):
    castle.store("C++ memory management and RAII patterns", source="lang", knight="codex")
    castle.store("service endpoint config foo:bar enabled", source="cfg", knight="sentinel")
    castle.store("runic command //SCAN sweeps the perimeter", source="runes", knight="merlin")
    castle.store("bananas and fruit smoothies", source="noise", knight="none")

    hits = castle.hybrid_search(special_query, k=3)
    assert len(hits) >= 1
    assert hits[0]["text"] == expected_doc

    # Pure punctuation / unbalanced quotes / boolean operators must never raise
    for tricky in ['+++', '///', '""unclosed', 'AND OR NOT', '   ']:
        res = castle.hybrid_search(tricky, k=2)
        assert isinstance(res, list)


def test_hybrid_search_persists_and_backfills_on_reopen(tmp_path):
    p = tmp_path / "reopen_hybrid.db"
    mc1 = memcastle.MemCastle(db_path=p, dim=64)
    mc1.store("warp gate keypass attestation", source="sec", knight="sentinel")
    mc1.store("bananas and fruit smoothies", source="noise", knight="none")
    # Simulate a legacy DB created before mc_fts existed by dropping mc_fts
    mc1.db.execute("drop table mc_fts")
    mc1.db.commit()
    mc1.close()

    mc2 = memcastle.MemCastle(db_path=p, dim=64)
    try:
        assert mc2.count() == 2
        hits = mc2.hybrid_search("keypass attestation", k=2)
        assert len(hits) == 2
        assert hits[0]["text"] == "warp gate keypass attestation"
        assert hits[0]["source"] == "sec"
        assert hits[0]["knight"] == "sentinel"
    finally:
        mc2.close()
