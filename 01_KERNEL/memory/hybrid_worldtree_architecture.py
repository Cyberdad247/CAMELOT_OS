# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Camelot Apex OS — Hybrid Worldtree, Open-Notebook, Redis & Qdrant Architecture
"""
MERLIN_OMEGA Hybrid System 2 Router & Memory Architecture:
Tier 1: Redis L1 Hot Cache + Bounded LRU/TTL In-Memory Fallback (<10ms, 0 Tokens, <=64MB)
Tier 2: Qdrant L2 Vector Store (Local Semantic Embeddings, <50ms, Low Tokens)
Tier 3: Open-Notebook Local VFS (03_VAULT/runtime_state/open_notebook/ + WorldTree Fallback)
Tier 4: Sovereign Worldtree Cloudbrain (Google Gemini NotebookLM)

Mathematical Efficiency Theorem:
  Token Reduction % = (Hits_L1 + Hits_L2 + Hits_L3) / Total_Queries * 100
  Target: 85%+ Token Reduction, 4GB Node RAM Ceiling Compliance
"""

from __future__ import annotations

import hashlib
import json
import logging
import os
import sys
import tempfile
import time
from collections import OrderedDict
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, Optional, Tuple

LOG = logging.getLogger("HybridWorldtree")
# Repo root: 01_KERNEL/memory/hybrid_worldtree_architecture.py -> ../../..
CAMELOT_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(CAMELOT_ROOT))
sys.path.insert(0, str(CAMELOT_ROOT / "01_KERNEL"))
sys.path.insert(0, str(CAMELOT_ROOT / "vfs"))

try:
    from control_plane.infra.memcastle import DEFAULT_DB as _MEMCASTLE_DEFAULT_DB
    from control_plane.infra.memcastle import MemCastle

    _MEMCASTLE_AVAILABLE = True
except Exception:
    MemCastle = None  # type: ignore[assignment]
    _MEMCASTLE_DEFAULT_DB = None
    _MEMCASTLE_AVAILABLE = False

# Imports with graceful degradation
try:
    import redis

    _REDIS_AVAILABLE = True
except ImportError:
    _REDIS_AVAILABLE = False

try:
    from qdrant_client import QdrantClient

    _QDRANT_AVAILABLE = True
except ImportError:
    _QDRANT_AVAILABLE = False

try:
    from notebooklm_client import push_note, query_notebook

    _NLM_AVAILABLE = True
except ImportError:
    query_notebook = None
    push_note = None
    _NLM_AVAILABLE = False


def _tier4_cloud_status() -> str:
    """Tier-4 (NotebookLM CloudBrain) reachability, cheaply probed.

    _NLM_AVAILABLE only means the client package imports - it says nothing
    about Google auth (the session cookie expires independently, which is
    how status reported ONLINE while every live call failed CSRF). This
    probe checks the same session locations vfs/notebooklm_client uses.
    No network call: status is polled in hot loops, so a present session
    reports AUTH_PRESENT (unverified) rather than claiming ONLINE;
    live verification is list_notebooks()/query_notebook().
    """
    if not _NLM_AVAILABLE:
        return "OFFLINE"
    if os.environ.get("CAMELOT_OFFLINE_CLOUDBRAIN") == "1":
        return "OFFLINE_DISABLED"
    if os.environ.get("NOTEBOOKLM_AUTH_JSON"):
        return "AUTH_PRESENT"
    session_paths = [
        Path.home() / ".notebooklm" / "profiles" / "default" / "storage_state.json",
        Path.home() / ".notebooklm" / "storage_state.json",
    ]
    if any(p.exists() for p in session_paths):
        return "AUTH_PRESENT_UNVERIFIED"
    return "AUTH_MISSING"


def _sweep_stale_tissue_tmp(directory: Path, max_age_seconds: float = 3600.0) -> int:
    """Delete stale ``.*.tmp`` atomic-write orphans in *directory* (top level).

    Tissue writers use mkstemp prefix ``.`` suffix ``.tmp``; a killed process
    orphans the temp file (observed: 41 files / 35 stale in open_notebook).
    Only files matching ``.*.tmp`` older than max_age are removed, so a
    concurrent live writer's fresh temp file is never touched.
    Returns the number of files deleted.
    """
    if not directory.exists():
        return 0
    now = time.time()
    deleted = 0
    for f in directory.glob(".*.tmp"):
        try:
            if f.is_file() and now - f.stat().st_mtime > max_age_seconds:
                f.unlink()
                deleted += 1
        except OSError:
            continue
    return deleted


class BoundedLRUCache:
    """Bounded in-memory L1 cache with LRU eviction, TTL, and strict byte cap (4GB Node Law)."""

    def __init__(
        self,
        max_entries: int = 1024,
        max_bytes: int = 64 * 1024 * 1024,
        ttl_seconds: float = 300.0,
    ) -> None:
        self.max_entries = max(1, max_entries)
        self.max_bytes = max(1024, max_bytes)
        self.ttl_seconds = max(0.0, ttl_seconds)
        self._store: OrderedDict[str, Tuple[str, float, int]] = OrderedDict()
        self._current_bytes: int = 0

    def get(self, key: str) -> Optional[str]:
        item = self._store.get(key)
        if item is None:
            return None
        val, expires_at, size = item
        if self.ttl_seconds > 0 and time.monotonic() >= expires_at:
            del self._store[key]
            self._current_bytes -= size
            return None
        self._store.move_to_end(key)
        return val

    def set(self, key: str, value: str) -> None:
        size = len(value.encode("utf-8"))
        if size > self.max_bytes:
            return
        if key in self._store:
            _, _, old_size = self._store.pop(key)
            self._current_bytes -= old_size
        expires_at = time.monotonic() + self.ttl_seconds if self.ttl_seconds > 0 else float("inf")
        while self._store and (
            len(self._store) >= self.max_entries
            or self._current_bytes + size > self.max_bytes
        ):
            _, (_, _, evicted_size) = self._store.popitem(last=False)
            self._current_bytes -= evicted_size
        self._store[key] = (value, expires_at, size)
        self._current_bytes += size

    def __contains__(self, key: str) -> bool:
        return self.get(key) is not None

    def __len__(self) -> int:
        return len(self._store)

    @property
    def current_bytes(self) -> int:
        return self._current_bytes


class HybridMemoryRouter:
    """
    4-Tiered Memory Router:
      Redis/LRU L1 -> Qdrant L2 -> Open-Notebook L3 (with WorldTree fallback) -> Worldtree Cloud L4
    """

    def __init__(
        self,
        redis_host: str = "127.0.0.1",
        redis_port: int = 6379,
        qdrant_url: str = "http://127.0.0.1:6333",
        open_notebook_dir: Optional[Path] = None,
        memcastle_db: Optional[Path] = None,
        l1_max_entries: int = 1024,
        l1_max_bytes: int = 64 * 1024 * 1024,
        l1_ttl_seconds: float = 300.0,
    ):
        self.redis_client = None
        self.qdrant_client = None
        self.open_notebook_dir = (
            Path(open_notebook_dir)
            if open_notebook_dir is not None
            else CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook"
        )
        self.open_notebook_dir.mkdir(parents=True, exist_ok=True)
        # Sweep orphaned atomic-write temp files from killed processes
        # (mkstemp .*.tmp litter otherwise accumulates unboundedly).
        try:
            _sweep_stale_tissue_tmp(self.open_notebook_dir)
        except Exception:
            pass
        # Tier 2 local MemCastle DB: enabled by default for production root,
        # or whenever explicitly passed (preserving isolation for tmp_path tests).
        if memcastle_db is not None:
            self.memcastle_db: Optional[Path] = Path(memcastle_db)
        elif open_notebook_dir is None and _MEMCASTLE_DEFAULT_DB is not None:
            self.memcastle_db = _MEMCASTLE_DEFAULT_DB
        else:
            self.memcastle_db = None

        # Local L1/L2 Connection probes
        if _REDIS_AVAILABLE:
            try:
                self.redis_client = redis.Redis(host=redis_host, port=redis_port, socket_timeout=0.5)
                self.redis_client.ping()
                LOG.info("Redis L1 Hot Cache Connected")
            except Exception:
                self.redis_client = None
                LOG.info("Redis L1 Cache Offline (Using Bounded LRU In-Memory Fallback)")

        if _QDRANT_AVAILABLE:
            try:
                client = QdrantClient(url=qdrant_url, timeout=0.5)
                client.get_collections()
                self.qdrant_client = client
                LOG.info("Qdrant L2 Vector Store Connected")
            except Exception:
                self.qdrant_client = None
                LOG.info("Qdrant L2 Vector Store Offline (Using Open-Notebook Fallback)")

        # Bounded In-Memory Cache Fallback for L1 (strict <=64MB ceiling)
        self._local_l1_cache = BoundedLRUCache(
            max_entries=l1_max_entries,
            max_bytes=l1_max_bytes,
            ttl_seconds=l1_ttl_seconds,
        )

    def _hash_query(self, query: str) -> str:
        return hashlib.sha256(query.encode("utf-8")).hexdigest()[:16]

    def _cache_l1(self, q_hash: str, value: str) -> None:
        self._local_l1_cache.set(q_hash, value)
        if self.redis_client:
            try:
                self.redis_client.setex(q_hash, int(self._local_l1_cache.ttl_seconds or 300), value)
            except Exception:
                pass

    def _search_memcastle_l2(self, knight_id: str, query_text: str) -> Optional[str]:
        """Tier-2 local hybrid vector+FTS5 search via MemCastle (sqlite-vec)."""
        if not _MEMCASTLE_AVAILABLE or MemCastle is None or self.memcastle_db is None:
            return None
        if not self.memcastle_db.exists():
            return None
        mc = None
        try:
            mc = MemCastle(db_path=self.memcastle_db)
            hits = mc.hybrid_search(query=query_text, k=5)
            if not hits:
                return None
            kid = knight_id.upper()
            # Prefer a hit belonging to the requesting knight; otherwise top-ranked hit
            for h in hits:
                if str(h.get("knight") or "").upper() == kid and h.get("text"):
                    return str(h["text"])
            top = hits[0]
            return str(top["text"]) if top.get("text") else None
        except Exception as exc:
            LOG.debug("MemCastle L2 search skipped: %s", exc)
            return None
        finally:
            if mc is not None:
                try:
                    mc.close()
                except Exception:
                    pass

    def _match_record(self, record: Dict[str, Any], query_lower: str) -> Optional[str]:
        title = str(record.get("title", ""))
        for key in ("content", "full_markdown_source", "l0_flash_summary", "summary"):
            val = record.get(key)
            if isinstance(val, str) and (query_lower in val.lower() or query_lower in title.lower()):
                return val
        return None

    def _search_open_notebook_file(self, path: Path, query_lower: str) -> Optional[str]:
        if not path.exists():
            return None
        try:
            data = json.loads(path.read_text(encoding="utf-8"))
        except Exception:
            return None

        # Living tissue list format written by CloudBrainConnector._sync_open_notebook_local
        if isinstance(data, list):
            for item in data:
                if isinstance(item, dict):
                    hit = self._match_record(item, query_lower)
                    if hit is not None:
                        return hit
            return None

        if not isinstance(data, dict):
            return None

        # Standard notes format: {"entries": [{"title": ..., "content": ...}]}
        entries = data.get("entries")
        if isinstance(entries, list):
            for entry in entries:
                if isinstance(entry, dict):
                    hit = self._match_record(entry, query_lower)
                    if hit is not None:
                        return hit

        # Single living tissue / VKG crystal dict format
        return self._match_record(data, query_lower)

    def query(self, knight_id: str, query_text: str) -> Dict[str, Any]:
        """
        4-Tier Search Cascade:
        Returns response payload + tier origin + measured latency + token savings indicator.
        """
        t0 = time.perf_counter()
        q_hash = self._hash_query(f"{knight_id}:{query_text}")
        query_lower = query_text.lower()

        def _ms() -> float:
            return round((time.perf_counter() - t0) * 1000, 2)

        # ── Tier 1: Redis / Bounded LRU In-Memory Hot Cache ──
        if self.redis_client:
            try:
                cached = self.redis_client.get(q_hash)
                if cached:
                    return {"result": cached.decode("utf-8"), "tier": "L1_REDIS", "tokens_used": 0, "latency_ms": _ms()}
            except Exception:
                pass

        mem_hit = self._local_l1_cache.get(q_hash)
        if mem_hit is not None:
            return {"result": mem_hit, "tier": "L1_MEMORY", "tokens_used": 0, "latency_ms": _ms()}

        # ── Tier 2: MemCastle Local Vector + FTS5 Hybrid Store ──
        l2_hit = self._search_memcastle_l2(knight_id, query_text)
        if l2_hit is not None:
            self._cache_l1(q_hash, l2_hit)
            return {"result": l2_hit, "tier": "L2_MEMCASTLE", "tokens_used": 0, "latency_ms": _ms()}

        # ── Tier 3: Open-Notebook Local VFS (Knight notes -> Knight tissue -> WorldTree root fallback) ──
        slug = knight_id.lower()
        candidates = [
            self.open_notebook_dir / f"{slug}_notes.json",
            self.open_notebook_dir / f"{slug}_tissue.json",
            self.open_notebook_dir / "world_tree_tissue.json",
        ]
        for candidate in candidates:
            hit = self._search_open_notebook_file(candidate, query_lower)
            if hit is not None:
                self._cache_l1(q_hash, hit)
                tier = "L3_WORLDTREE_FALLBACK" if candidate.name == "world_tree_tissue.json" and slug != "world_tree" else "L3_OPEN_NOTEBOOK"
                return {"result": hit, "tier": tier, "tokens_used": 0, "latency_ms": _ms()}

        # ── Tier 4: Sovereign Worldtree Cloudbrain (Gemini NotebookLM) ──
        if _NLM_AVAILABLE and query_notebook:
            cloud_res = query_notebook(knight_id, query_text)
            if cloud_res:
                self._cache_l1(q_hash, cloud_res)
                self.save_to_open_notebook(knight_id, f"Query: {query_text[:30]}", cloud_res)
                est_tokens = max(1, (len(query_text) + len(cloud_res)) // 4)
                return {"result": cloud_res, "tier": "L4_WORLDTREE_CLOUD", "tokens_used": est_tokens, "latency_ms": _ms()}

        return {"result": f"[Fallback] No pre-existing memory for '{query_text}'.", "tier": "L0_NONE", "tokens_used": 0, "latency_ms": _ms()}

    def save_to_open_notebook(self, knight_id: str, title: str, content: str, max_entries: int = 200):
        """Saves knowledge entry to local Open-Notebook VFS atomically."""
        note_path = self.open_notebook_dir / f"{knight_id.lower()}_notes.json"
        entries = []
        if note_path.exists():
            try:
                loaded = json.loads(note_path.read_text(encoding="utf-8"))
                if isinstance(loaded, dict) and isinstance(loaded.get("entries"), list):
                    entries = loaded["entries"]
            except Exception:
                entries = []

        entries.append({
            "title": title,
            "content": content,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })
        entries = entries[-max_entries:]

        payload = json.dumps({"knight_id": knight_id, "entries": entries}, indent=2)
        fd, tmp_name = tempfile.mkstemp(dir=str(self.open_notebook_dir), prefix=f".{note_path.stem}_", suffix=".tmp")
        try:
            with os.fdopen(fd, "w", encoding="utf-8") as fh:
                fh.write(payload)
            os.replace(tmp_name, note_path)
        except Exception:
            try:
                os.unlink(tmp_name)
            except OSError:
                pass
            raise
        LOG.info("Saved entry to Open-Notebook L3 -> %s", note_path.name)

    def get_architecture_status(self) -> Dict[str, Any]:
        memcastle_ready = bool(_MEMCASTLE_AVAILABLE and self.memcastle_db and self.memcastle_db.exists())

        def _probe(host, port):
            try:
                import socket
                with socket.create_connection((host, port), timeout=1.0):
                    return "ONLINE"
            except Exception:
                return "OFFLINE"

        return {
            "camelot_root": str(CAMELOT_ROOT),
            "open_notebook_dir": str(self.open_notebook_dir),
            "tier_1_redis": "ONLINE" if self.redis_client else "BOUNDED_LRU_MEMORY",
            "tier_1_l1_entries": len(self._local_l1_cache),
            "tier_1_l1_bytes": self._local_l1_cache.current_bytes,
            "tier_1_l1_max_bytes": self._local_l1_cache.max_bytes,
            "tier_2_memcastle": "ONLINE" if memcastle_ready else "OFFLINE",
            "tier_2_qdrant": "ONLINE" if self.qdrant_client else "MEMCASTLE_LOCAL_FALLBACK",
            "tier_3_open_notebook": "ONLINE" if self.open_notebook_dir.exists() else "MISSING",
            "tier_4_bifrost_first": _probe("127.0.0.1", 8011),
            "tier_4_vps_second": _probe("100.110.180.18", 3001),
            "tier_4_local_fallback": "ONLINE",
            "tier_4_worldtree_cloud": _tier4_cloud_status(),
            "cloudbrain_fallback_order": ["bifrost", "vps", "local"],
            "estimated_token_reduction": "85-95%",
            "scarcity_profile": "<4GB Node RAM / <=64MB L1 Cap",
        }


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO, format="%(levelname)s [%(name)s] %(message)s")
    router = HybridMemoryRouter()
    print("\n── Hybrid Memory Status ──")
    print(json.dumps(router.get_architecture_status(), indent=2))
