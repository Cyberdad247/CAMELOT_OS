"""Bare-metal SQLite WAL atomic job queue (zero external dependencies)."""

from __future__ import annotations

import json
import sqlite3
import threading
import time
from pathlib import Path
from typing import Any


class SQLiteJobQueue:
    """Persistent, crash-safe atomic job queue backed by SQLite WAL mode."""

    _SCHEMA_SQL = """
    CREATE TABLE IF NOT EXISTS jobs (
        id TEXT PRIMARY KEY,
        knight TEXT NOT NULL,
        directive TEXT NOT NULL,
        priority INTEGER NOT NULL DEFAULT 2,
        payload_json TEXT,
        status TEXT NOT NULL DEFAULT 'queued',
        attempts INTEGER NOT NULL DEFAULT 0,
        max_attempts INTEGER NOT NULL DEFAULT 3,
        lease_owner TEXT,
        lease_until REAL,
        last_error TEXT,
        created_at REAL NOT NULL,
        updated_at REAL NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_jobs_claim
        ON jobs (status, priority, created_at);
    CREATE INDEX IF NOT EXISTS idx_jobs_lease
        ON jobs (status, lease_until);
    """

    def __init__(self, db_path: str | Path) -> None:
        self.db_path = str(db_path)
        if self.db_path != ":memory:":
            Path(self.db_path).parent.mkdir(parents=True, exist_ok=True)

        self._lock = threading.RLock()
        self._conn: sqlite3.Connection | None = sqlite3.connect(
            self.db_path,
            timeout=5.0,
            isolation_level=None,
            check_same_thread=False,
        )
        self._conn.row_factory = sqlite3.Row
        self._configure_and_init()

    def _require_conn(self) -> sqlite3.Connection:
        if self._conn is None:
            raise RuntimeError("SQLiteJobQueue connection is closed")
        return self._conn

    def _configure_and_init(self) -> None:
        with self._lock:
            conn = self._require_conn()
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute("PRAGMA synchronous=NORMAL")
            conn.execute("PRAGMA busy_timeout=5000")
            conn.executescript(self._SCHEMA_SQL)

    def enqueue(
        self,
        task_id: str,
        knight: str,
        directive: str,
        priority: int = 2,
        payload: dict[str, Any] | None = None,
        max_attempts: int = 3,
    ) -> bool:
        """Idempotently enqueue a job. Returns True if inserted, False if duplicate."""
        now = time.time()
        payload_json = (
            json.dumps(payload, separators=(",", ":"))
            if payload is not None
            else None
        )
        with self._lock:
            conn = self._require_conn()
            conn.execute("BEGIN IMMEDIATE")
            try:
                cur = conn.execute(
                    """
                    INSERT OR IGNORE INTO jobs (
                        id, knight, directive, priority, payload_json,
                        status, attempts, max_attempts, created_at, updated_at
                    ) VALUES (?, ?, ?, ?, ?, 'queued', 0, ?, ?, ?)
                    """,
                    (
                        task_id,
                        knight,
                        directive,
                        int(priority),
                        payload_json,
                        int(max_attempts),
                        now,
                        now,
                    ),
                )
                conn.execute("COMMIT")
                return cur.rowcount == 1
            except Exception:
                conn.execute("ROLLBACK")
                raise

    def claim(self, worker_id: str, lease_s: float = 60.0) -> dict[str, Any] | None:
        """Atomically claim the highest-priority (lowest number), oldest eligible job."""
        now = time.time()
        lease_until = now + lease_s
        with self._lock:
            conn = self._require_conn()
            conn.execute("BEGIN IMMEDIATE")
            try:
                row = conn.execute(
                    """
                    SELECT *
                    FROM jobs
                    WHERE status = 'queued'
                       OR (status = 'leased' AND lease_until IS NOT NULL AND lease_until < ?)
                    ORDER BY priority ASC, created_at ASC, rowid ASC
                    LIMIT 1
                    """,
                    (now,),
                ).fetchone()

                if row is None:
                    conn.execute("COMMIT")
                    return None

                new_attempts = int(row["attempts"]) + 1
                conn.execute(
                    """
                    UPDATE jobs
                    SET status = 'leased',
                        attempts = ?,
                        lease_owner = ?,
                        lease_until = ?,
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (new_attempts, worker_id, lease_until, now, row["id"]),
                )
                conn.execute("COMMIT")

                job = dict(row)
                job["status"] = "leased"
                job["attempts"] = new_attempts
                job["lease_owner"] = worker_id
                job["lease_until"] = lease_until
                job["updated_at"] = now
                job["payload"] = (
                    json.loads(job["payload_json"])
                    if job["payload_json"] is not None
                    else None
                )
                return job
            except Exception:
                conn.execute("ROLLBACK")
                raise

    def complete(self, task_id: str) -> None:
        """Mark a job as done and release its lease."""
        now = time.time()
        with self._lock:
            conn = self._require_conn()
            conn.execute("BEGIN IMMEDIATE")
            try:
                conn.execute(
                    """
                    UPDATE jobs
                    SET status = 'done',
                        lease_owner = NULL,
                        lease_until = NULL,
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (now, task_id),
                )
                conn.execute("COMMIT")
            except Exception:
                conn.execute("ROLLBACK")
                raise

    def fail(self, task_id: str, error: str) -> str:
        """Record failure; move to dead_letter if attempts >= max_attempts, else requeue."""
        now = time.time()
        with self._lock:
            conn = self._require_conn()
            conn.execute("BEGIN IMMEDIATE")
            try:
                row = conn.execute(
                    "SELECT attempts, max_attempts FROM jobs WHERE id = ?",
                    (task_id,),
                ).fetchone()
                if row is None:
                    conn.execute("ROLLBACK")
                    raise KeyError(f"Job not found: {task_id}")

                new_status = (
                    "dead_letter"
                    if int(row["attempts"]) >= int(row["max_attempts"])
                    else "queued"
                )
                conn.execute(
                    """
                    UPDATE jobs
                    SET status = ?,
                        lease_owner = NULL,
                        lease_until = NULL,
                        last_error = ?,
                        updated_at = ?
                    WHERE id = ?
                    """,
                    (new_status, error, now, task_id),
                )
                conn.execute("COMMIT")
                return new_status
            except KeyError:
                raise
            except Exception:
                conn.execute("ROLLBACK")
                raise

    def stats(self) -> dict[str, int]:
        """Return job counts keyed by status."""
        counts: dict[str, int] = {
            "queued": 0,
            "leased": 0,
            "done": 0,
            "dead_letter": 0,
        }
        with self._lock:
            conn = self._require_conn()
            rows = conn.execute(
                "SELECT status, COUNT(*) AS cnt FROM jobs GROUP BY status"
            ).fetchall()
            for row in rows:
                counts[str(row["status"])] = int(row["cnt"])
        return counts

    def close(self) -> None:
        """Close the underlying SQLite connection."""
        with self._lock:
            if self._conn is not None:
                self._conn.close()
                self._conn = None

    def __enter__(self) -> SQLiteJobQueue:
        return self

    def __exit__(self, exc_type: Any, exc: Any, tb: Any) -> None:
        self.close()
