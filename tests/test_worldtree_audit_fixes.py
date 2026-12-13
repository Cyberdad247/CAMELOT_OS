# SPDX-License-Identifier: MIT
"""Audit fixes: tissue tmp sweep, UKG reconcile backfill, chat retry."""

import asyncio
import importlib.util
import json
import os
import sys
import time
from contextlib import asynccontextmanager
from pathlib import Path
from types import SimpleNamespace

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(REPO_ROOT))
sys.path.insert(0, str(REPO_ROOT / "01_KERNEL"))
sys.path.insert(0, str(REPO_ROOT / "vfs"))


def _load_script(name: str):
    spec = importlib.util.spec_from_file_location(
        name, REPO_ROOT / "scripts" / f"{name}.py"
    )
    mod = importlib.util.module_from_spec(spec)
    sys.modules[name] = mod
    spec.loader.exec_module(mod)  # type: ignore[union-attr]
    return mod


# --- Finding 4: stale tissue tmp sweep -------------------------------------

def test_sweep_deletes_only_stale_tmp_files(tmp_path):
    from memory.hybrid_worldtree_architecture import _sweep_stale_tissue_tmp

    stale = tmp_path / ".anya_omega_tissue_old.tmp"
    fresh = tmp_path / ".anya_omega_tissue_new.tmp"
    keep = tmp_path / "lady_mnemosyne_tissue.json"
    for f in (stale, fresh, keep):
        f.write_text("x", encoding="utf-8")
    old = time.time() - 7200
    os.utime(stale, (old, old))

    assert _sweep_stale_tissue_tmp(tmp_path, max_age_seconds=3600) == 1
    assert not stale.exists()
    assert fresh.exists()  # live-writer temp files are never touched
    assert keep.exists()


# --- Finding 5: UKG reconcile ----------------------------------------------

def _write_crystal(d: Path, cid: str) -> None:
    d.mkdir(parents=True, exist_ok=True)
    (d / f"{cid}.json").write_text(
        json.dumps({"crystal_id": cid.upper(), "title": "T", "knight": "SIR_TEST"}),
        encoding="utf-8",
    )


def test_reconcile_backfills_hex_only(tmp_path):
    mod = _load_script("reconcile_ukg_nodes")
    vkg, ukg = tmp_path / "vkg", tmp_path / "ukg"
    _write_crystal(vkg, "vkg_0123456789abcdef")  # hex, missing UKG -> backfill
    _write_crystal(vkg, "vkg_named_crystal")     # named, missing UKG -> report only
    _write_crystal(vkg, "vkg_fedcba9876543210")  # shared
    _write_crystal(ukg, "vkg_fedcba9876543210")

    gaps = mod.find_gaps(vkg, ukg)
    assert gaps["hex_only"] == ["vkg_0123456789abcdef"]
    assert gaps["named_only"] == ["vkg_named_crystal"]

    written = mod.backfill_hex(vkg, ukg, gaps)
    assert written == ["VKG_0123456789ABCDEF"]
    assert (ukg / "VKG_0123456789ABCDEF.json").exists()
    assert (ukg / "VKG_0123456789ABCDEF.toon").exists()
    assert not (ukg / "VKG_NAMED_CRYSTAL.json").exists()


# --- Finding 1: chat fresh-client retry ------------------------------------

class _FakeChat:
    def __init__(self, outcomes):
        self._outcomes = list(outcomes)
        self.calls = 0

    async def ask(self, notebook_id, question):
        self.calls += 1
        outcome = self._outcomes.pop(0)
        if isinstance(outcome, Exception):
            raise outcome
        return outcome


class _FakeNotebooks:
    async def get(self, notebook_id):
        return SimpleNamespace(id=notebook_id)


def _fake_open_client(chat):
    @asynccontextmanager
    async def _open():
        yield SimpleNamespace(notebooks=_FakeNotebooks(), chat=chat)

    return _open


def test_chat_query_retries_with_fresh_client(monkeypatch):
    import vfs.notebooklm_client as nbc

    chat = _FakeChat([RuntimeError(""), "recovered answer"])
    monkeypatch.setattr(nbc, "_open_client", _fake_open_client(chat))
    assert nbc.query_notebook("WORLD_TREE", "q?") == "recovered answer"
    assert chat.calls == 2


def test_chat_query_gives_up_after_attempts(monkeypatch):
    import vfs.notebooklm_client as nbc

    chat = _FakeChat([RuntimeError("boom")] * 3)
    monkeypatch.setattr(nbc, "_open_client", _fake_open_client(chat))
    result = asyncio.run(nbc.query_notebook_async("WORLD_TREE", "q?", attempts=3))
    assert result is None
    assert chat.calls == 3
