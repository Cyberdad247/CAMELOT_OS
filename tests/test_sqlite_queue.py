"""Tests for bare-metal SQLite WAL atomic job queue."""

from __future__ import annotations

import concurrent.futures
import time
from pathlib import Path

import pytest

from control_plane.infra.sqlite_queue import SQLiteJobQueue


def test_wal_mode_enabled(tmp_path: Path) -> None:
    db_path = tmp_path / "queue.db"
    q = SQLiteJobQueue(db_path)
    try:
        mode = q._require_conn().execute("PRAGMA journal_mode").fetchone()[0]
        assert str(mode).lower() == "wal"
    finally:
        q.close()


def test_idempotent_enqueue(tmp_path: Path) -> None:
    db_path = tmp_path / "queue.db"
    q = SQLiteJobQueue(db_path)
    try:
        first = q.enqueue(
            task_id="job-1",
            knight="sir_codex",
            directive="//FORGE build",
            priority=1,
            payload={"target": "alpha"},
        )
        duplicate = q.enqueue(
            task_id="job-1",
            knight="sir_codex",
            directive="//FORGE overwrite-attempt",
            priority=0,
            payload={"target": "beta"},
        )
        assert first is True
        assert duplicate is False

        claimed = q.claim("worker-a")
        assert claimed is not None
        assert claimed["id"] == "job-1"
        assert claimed["directive"] == "//FORGE build"
        assert claimed["priority"] == 1
        assert claimed["payload"] == {"target": "alpha"}
        assert q.claim("worker-b") is None
    finally:
        q.close()


def test_priority_and_fifo_ordering(tmp_path: Path) -> None:
    db_path = tmp_path / "queue.db"
    q = SQLiteJobQueue(db_path)
    try:
        q.enqueue("low-1", "k", "d", priority=3)
        q.enqueue("high-1", "k", "d", priority=1)
        q.enqueue("mid-1", "k", "d", priority=2)
        q.enqueue("high-2", "k", "d", priority=1)
        q.enqueue("urgent-1", "k", "d", priority=0)

        order = []
        while True:
            job = q.claim("worker-1")
            if job is None:
                break
            order.append(job["id"])

        assert order == ["urgent-1", "high-1", "high-2", "mid-1", "low-1"]
    finally:
        q.close()


def test_atomic_claim_prevents_double_claim(tmp_path: Path) -> None:
    db_path = tmp_path / "queue.db"
    seed = SQLiteJobQueue(db_path)
    try:
        job_count = 20
        for i in range(job_count):
            assert seed.enqueue(f"job-{i}", "sir_boris", f"task {i}", priority=i % 3)
    finally:
        seed.close()

    def worker(worker_idx: int) -> list[str]:
        q = SQLiteJobQueue(db_path)
        claimed_ids: list[str] = []
        try:
            while True:
                job = q.claim(f"worker-{worker_idx}", lease_s=60.0)
                if job is None:
                    break
                claimed_ids.append(job["id"])
        finally:
            q.close()
        return claimed_ids

    with concurrent.futures.ThreadPoolExecutor(max_workers=8) as pool:
        results = list(pool.map(worker, range(8)))

    all_claimed = [jid for batch in results for jid in batch]
    assert len(all_claimed) == job_count
    assert len(set(all_claimed)) == job_count


def test_lease_expiration_reclaim(tmp_path: Path) -> None:
    db_path = tmp_path / "queue.db"
    q = SQLiteJobQueue(db_path)
    try:
        q.enqueue("exp-1", "sir_sentinel", "scan")

        first = q.claim("worker-a", lease_s=0.05)
        assert first is not None
        assert first["attempts"] == 1
        assert first["lease_owner"] == "worker-a"

        # Still within lease (or wait just past lease to reclaim).
        time.sleep(0.08)

        reclaimed = q.claim("worker-b", lease_s=60.0)
        assert reclaimed is not None
        assert reclaimed["id"] == "exp-1"
        assert reclaimed["attempts"] == 2
        assert reclaimed["lease_owner"] == "worker-b"
        assert reclaimed["status"] == "leased"

        # Active lease must not be double-claimed.
        assert q.claim("worker-c", lease_s=60.0) is None
    finally:
        q.close()


def test_retry_to_dead_letter_transition(tmp_path: Path) -> None:
    db_path = tmp_path / "queue.db"
    q = SQLiteJobQueue(db_path)
    try:
        q.enqueue("retry-1", "sir_codex", "compile", max_attempts=3)

        # Attempt 1 -> fail -> queued
        j1 = q.claim("w1")
        assert j1 is not None and j1["attempts"] == 1
        assert q.fail("retry-1", "err-1") == "queued"

        # Attempt 2 -> fail -> queued
        j2 = q.claim("w2")
        assert j2 is not None and j2["attempts"] == 2
        assert j2["last_error"] == "err-1"
        assert q.fail("retry-1", "err-2") == "queued"

        # Attempt 3 -> fail -> dead_letter
        j3 = q.claim("w3")
        assert j3 is not None and j3["attempts"] == 3
        assert j3["last_error"] == "err-2"
        assert q.fail("retry-1", "err-3") == "dead_letter"

        # Dead-lettered job is not reclaimable
        assert q.claim("w4") is None
        assert q.stats() == {"queued": 0, "leased": 0, "done": 0, "dead_letter": 1}

        with pytest.raises(KeyError):
            q.fail("missing-id", "boom")
    finally:
        q.close()


def test_stats_and_complete(tmp_path: Path) -> None:
    db_path = tmp_path / "queue.db"
    q = SQLiteJobQueue(db_path)
    try:
        assert q.stats() == {"queued": 0, "leased": 0, "done": 0, "dead_letter": 0}

        q.enqueue("j1", "k", "d1", priority=1, max_attempts=1)
        q.enqueue("j2", "k", "d2", priority=2)
        q.enqueue("j3", "k", "d3", priority=3)
        assert q.stats() == {"queued": 3, "leased": 0, "done": 0, "dead_letter": 0}

        c1 = q.claim("w1")
        c2 = q.claim("w2")
        assert c1 is not None and c2 is not None
        assert q.stats() == {"queued": 1, "leased": 2, "done": 0, "dead_letter": 0}

        assert q.fail(c1["id"], "fatal") == "dead_letter"
        q.complete(c2["id"])
        assert q.stats() == {"queued": 1, "leased": 0, "done": 1, "dead_letter": 1}
    finally:
        q.close()


def test_worker_run_once_sqlite_processes_and_completes(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    import control_plane.worker as worker

    db = tmp_path / "worker_queue.db"
    seed = SQLiteJobQueue(db)
    try:
        assert seed.enqueue("w-job-1", "sir_forge", "//FORGE alpha", priority=1)
        assert seed.enqueue("w-job-2", "sir_boris", "//PLAN beta", priority=1)
    finally:
        seed.close()

    monkeypatch.setattr(worker, "_dispatch", lambda task, dry_run, auto_approve: "ok")

    processed = worker.run_once_sqlite(
        dry_run=True,
        auto_approve=True,
        db_path=db,
    )
    assert processed == 2

    check = SQLiteJobQueue(db)
    try:
        assert check.stats()["done"] == 2
    finally:
        check.close()
