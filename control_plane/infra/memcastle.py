#!/usr/bin/env python3
# SPDX-License-Identifier: MIT

"""MemCastle — local vector fortress for Camelot-OS (the edge brain, Tier 2).

A real, dependency-light vector store backed by SQLite + sqlite-vec (vec0).
Stores text + embeddings + metadata locally so the Empire still has a queryable
knowledge graph when the cloud (NotebookLM) is unreachable.

Storage:  03_VAULT/memory/memcastle.db (override via MEMCASTLE_DB).
Vectors:  vec0 virtual table (sqlite-vec KNN); payload in a companion table.

The embedder here is a deterministic, dependency-free hashing embedder — good
enough to exercise KNN end-to-end. Swap `hash_embed` for a real model (ONNX
MiniLM, sentence-transformers, or the NotebookLM embedding API) by passing your
own vectors to `store`/`search`; the storage layer is unchanged.
"""
from __future__ import annotations

import argparse
import hashlib
import math
import os
import sqlite3
import struct
import time
from pathlib import Path
from typing import Optional

try:
    import sqlite_vec
except ImportError as e:  # pragma: no cover
    raise SystemExit("MemCastle requires sqlite-vec: pip install sqlite-vec") from e

DEFAULT_DIM = 256
DEFAULT_DB = Path(
    os.environ.get(
        "MEMCASTLE_DB",
        str(Path(__file__).resolve().parent.parent.parent / "03_VAULT" / "memory" / "memcastle.db"),
    )
)


def hash_embed(text: str, dim: int = DEFAULT_DIM) -> list[float]:
    """Deterministic char-3gram hashing embedder (placeholder, no deps).

    Real semantic search should replace this with a learned model; the vector
    contract (a list[float] of length `dim`, L2-normalized) stays the same.
    """
    vec = [0.0] * dim
    t = f"  {text.lower().strip()}  "
    for i in range(len(t) - 2):
        gram = t[i : i + 3]
        h = int.from_bytes(hashlib.blake2b(gram.encode(), digest_size=8).digest(), "little")
        bucket = h % dim
        sign = 1.0 if (h >> 63) & 1 else -1.0
        vec[bucket] += sign
    norm = math.sqrt(sum(x * x for x in vec)) or 1.0
    return [x / norm for x in vec]


def _serialize(vec: list[float]) -> bytes:
    return struct.pack(f"{len(vec)}f", *vec)


def _sanitize_fts5_query(query: str) -> str:
    """Convert raw query text into a safe FTS5 MATCH expression.

    Quotes each token containing at least one alphanumeric character so FTS5
    operators/punctuation (e.g. ``+``, ``:``, ``/``, ``*``, ``AND``, ``OR``,
    ``NOT``) are treated as literals and never raise FTS5 syntax errors.
    """
    tokens: list[str] = []
    for raw in query.split():
        if not any(ch.isalnum() for ch in raw):
            continue
        escaped = raw.replace('"', '""')
        tokens.append(f'"{escaped}"')
    return " OR ".join(tokens)


class MemCastle:
    def __init__(self, db_path: Path = DEFAULT_DB, dim: int = DEFAULT_DIM):
        self.dim = dim
        self.db_path = Path(db_path)
        self.db_path.parent.mkdir(parents=True, exist_ok=True)
        # check_same_thread=False lets the connection back the threaded HTTP
        # service (cognitive_service); callers serialize writes via _LOCK while
        # WAL + busy_timeout prevent SQLITE_BUSY under concurrent access.
        self.db = sqlite3.connect(str(self.db_path), timeout=5.0, check_same_thread=False)
        self.db.execute("PRAGMA journal_mode=WAL")
        self.db.execute("PRAGMA synchronous=NORMAL")
        self.db.execute("PRAGMA busy_timeout=5000")
        self.db.execute("PRAGMA temp_store=MEMORY")
        self.db.enable_load_extension(True)
        sqlite_vec.load(self.db)
        self.db.enable_load_extension(False)
        self._init_schema()

    def _init_schema(self) -> None:
        self.db.execute(
            f"create virtual table if not exists mc_vectors using vec0(embedding float[{self.dim}])"
        )
        self.db.execute(
            """create table if not exists mc_items(
                   id integer primary key,
                   text text not null,
                   source text,
                   knight text,
                   ts text not null
               )"""
        )
        self.db.execute(
            "create virtual table if not exists mc_fts using fts5(text, source, knight, content='mc_items', content_rowid='id')"
        )
        items_count = self.db.execute("select count(*) from mc_items").fetchone()[0]
        fts_count = self.db.execute("select count(*) from mc_fts_docsize").fetchone()[0]
        if items_count != fts_count:
            self.db.execute("insert into mc_fts(mc_fts) values('rebuild')")
        self.db.commit()

    def store(
        self,
        text: str,
        embedding: Optional[list[float]] = None,
        source: Optional[str] = None,
        knight: Optional[str] = None,
    ) -> int:
        if embedding is None:
            embedding = hash_embed(text, self.dim)
        if len(embedding) != self.dim:
            raise ValueError(f"embedding dim {len(embedding)} != {self.dim}")
        cur = self.db.execute(
            "insert into mc_items(text, source, knight, ts) values (?,?,?,?)",
            (text, source, knight, time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())),
        )
        rowid = cur.lastrowid
        self.db.execute(
            "insert into mc_vectors(rowid, embedding) values (?, ?)",
            (rowid, _serialize(embedding)),
        )
        self.db.execute(
            "insert into mc_fts(rowid, text, source, knight) values (?, ?, ?, ?)",
            (rowid, text, source, knight),
        )
        self.db.commit()
        return rowid

    def search(self, query: str, k: int = 5, embedding: Optional[list[float]] = None) -> list[dict]:
        if embedding is None:
            embedding = hash_embed(query, self.dim)
        rows = self.db.execute(
            """select v.rowid, v.distance, i.text, i.source, i.knight, i.ts
                 from mc_vectors v join mc_items i on i.id = v.rowid
                where v.embedding match ? and k = ?
                order by v.distance""",
            (_serialize(embedding), k),
        ).fetchall()
        return [
            {"id": r[0], "distance": r[1], "text": r[2], "source": r[3], "knight": r[4], "ts": r[5]}
            for r in rows
        ]

    def hybrid_search(
        self,
        query: str,
        k: int = 5,
        embedding: Optional[list[float]] = None,
        rrf_k: int = 60,
    ) -> list[dict]:
        """Hybrid vector KNN + FTS5 BM25 recall fused via Reciprocal Rank Fusion."""
        if k <= 0:
            return []

        fetch_k = max(k * 3, 15)
        vec_hits = self.search(query, k=fetch_k, embedding=embedding)

        fts_rows: list[tuple] = []
        fts_expr = _sanitize_fts5_query(query)
        if fts_expr:
            try:
                fts_rows = self.db.execute(
                    """select f.rowid, i.text, i.source, i.knight, i.ts
                         from mc_fts f join mc_items i on i.id = f.rowid
                        where mc_fts match ?
                        order by bm25(mc_fts)
                        limit ?""",
                    (fts_expr, fetch_k),
                ).fetchall()
            except sqlite3.OperationalError:
                fts_rows = []

        scores: dict[int, float] = {}
        items: dict[int, dict] = {}

        for rank, hit in enumerate(vec_hits, start=1):
            doc_id = hit["id"]
            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (rrf_k + rank)
            if doc_id not in items:
                items[doc_id] = {
                    "id": doc_id,
                    "text": hit["text"],
                    "source": hit["source"],
                    "knight": hit["knight"],
                    "ts": hit["ts"],
                }

        for rank, r in enumerate(fts_rows, start=1):
            doc_id = r[0]
            scores[doc_id] = scores.get(doc_id, 0.0) + 1.0 / (rrf_k + rank)
            if doc_id not in items:
                items[doc_id] = {
                    "id": doc_id,
                    "text": r[1],
                    "source": r[2],
                    "knight": r[3],
                    "ts": r[4],
                }

        ranked_ids = sorted(scores.keys(), key=lambda doc_id: (-scores[doc_id], doc_id))[:k]
        return [
            {
                "id": doc_id,
                "score": scores[doc_id],
                "text": items[doc_id]["text"],
                "source": items[doc_id]["source"],
                "knight": items[doc_id]["knight"],
                "ts": items[doc_id]["ts"],
            }
            for doc_id in ranked_ids
        ]

    def count(self) -> int:
        return self.db.execute("select count(*) from mc_items").fetchone()[0]

    def recent(self, limit: int = 200) -> list[dict]:
        """Most-recent items, newest first — used to build the NotebookLM push snapshot."""
        rows = self.db.execute(
            "select id, text, source, knight, ts from mc_items order by id desc limit ?",
            (limit,),
        ).fetchall()
        return [
            {"id": r[0], "text": r[1], "source": r[2], "knight": r[3], "ts": r[4]} for r in rows
        ]

    def close(self) -> None:
        self.db.close()


def _cli() -> None:
    p = argparse.ArgumentParser(description="MemCastle — local sqlite-vec vector store")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("store", help="store text")
    s.add_argument("text")
    s.add_argument("--source")
    s.add_argument("--knight")
    q = sub.add_parser("search", help="KNN search")
    q.add_argument("query")
    q.add_argument("-k", type=int, default=5)
    sub.add_parser("stats", help="row count + db path")
    args = p.parse_args()

    mc = MemCastle()
    if args.cmd == "store":
        rid = mc.store(args.text, source=args.source, knight=args.knight)
        print(f"stored id={rid} (total={mc.count()})")
    elif args.cmd == "search":
        for r in mc.search(args.query, k=args.k):
            print(f"  [{r['distance']:.4f}] #{r['id']} {r['text'][:80]}  ({r['source'] or '-'})")
    elif args.cmd == "stats":
        print(f"db={mc.db_path}  items={mc.count()}  dim={mc.dim}")
    mc.close()


if __name__ == "__main__":
    _cli()
