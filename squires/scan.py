"""SCAN squire — codebase walker. Emits file metadata for downstream squires."""
from __future__ import annotations

import hashlib
import os
import sqlite3
from dataclasses import dataclass
from pathlib import Path
from typing import Iterator, Optional

# File types that carry code/content worth indexing
_CODE_EXTS = {
    ".py", ".rs", ".go", ".ts", ".tsx", ".js", ".jsx",
    ".toml", ".yaml", ".yml", ".json", ".md", ".txt",
    ".sh", ".ps1", ".bat", ".c", ".cpp", ".h",
}
_IGNORE_DIRS = {
    ".git", "__pycache__", "node_modules", ".venv", "venv",
    "dist", "build", ".antigravity", "CAMELOT_DefenseGrid_Quarantine",
    ".mypy_cache", ".ruff_cache", "target",
    # Heavy / vendored / generated trees (mirrors pyproject norecursedirs).
    # Without these, colony walks reference dumps and stalls on 30k+ files.
    "data", "Velocity", "99_ARCHIVE", "99_HISTORY", ".worktrees",
    ".colony", ".pytest_cache", ".pytest_temp",
    "KINETIC_REFERENCES", "LLM-Apps-Ref", "omniroute_sandbox",
    # 02_FORGE/KINETIC_ARMORY is a vendored third-party mirror (ansible, grpc,
    # SpacetimeDB, ... — full clones, ~26k files). Same class as the 03_VAULT
    # reference dumps pyproject already excludes. First-party kinetic crates in
    # 02_FORGE/kinetic/* stay visible. `generated` mirrors the Cargo workspace
    # exclude; `logs` is runtime output.
    "KINETIC_ARMORY", "generated", "logs",
}
_MAX_FILE_BYTES = 2 * 1024 * 1024  # 2 MB ceiling for AST & symbol analysis


@dataclass
class FileRecord:
    path: Path
    rel: str
    size: int
    ext: str
    sha256: str = ""
    lines: int = 0
    is_binary: bool = False

    def read_text(self) -> str:
        if self.is_binary or self.size > _MAX_FILE_BYTES:
            return ""
        try:
            return self.path.read_text(encoding="utf-8", errors="replace")
        except (OSError, MemoryError, Exception):
            return ""


class _ScanCache:
    """SQLite WAL cache mapping rel_path -> (mtime_ns, size, sha256, lines, is_binary)."""

    def __init__(self, db_path: Path) -> None:
        self._conn: Optional[sqlite3.Connection] = None
        self._entries: dict[str, tuple[int, int, str, int, bool]] = {}
        self._dirty: list[tuple[str, int, int, str, int, int]] = []
        try:
            db_path.parent.mkdir(parents=True, exist_ok=True)
            conn = sqlite3.connect(str(db_path), timeout=2.0)
            conn.execute("PRAGMA journal_mode=WAL")
            conn.execute("PRAGMA synchronous=NORMAL")
            conn.execute(
                """CREATE TABLE IF NOT EXISTS file_hashes (
                       rel TEXT PRIMARY KEY,
                       mtime_ns INTEGER NOT NULL,
                       size INTEGER NOT NULL,
                       sha256 TEXT NOT NULL,
                       lines INTEGER NOT NULL,
                       is_binary INTEGER NOT NULL
                   )"""
            )
            for rel, mtime_ns, size, sha256, lines, is_bin in conn.execute(
                "SELECT rel, mtime_ns, size, sha256, lines, is_binary FROM file_hashes"
            ):
                self._entries[rel] = (mtime_ns, size, sha256, lines, bool(is_bin))
            self._conn = conn
        except Exception:
            self._conn = None

    def get(self, rel: str, mtime_ns: int, size: int) -> Optional[tuple[str, int, bool]]:
        hit = self._entries.get(rel)
        if hit is not None and hit[0] == mtime_ns and hit[1] == size:
            return hit[2], hit[3], hit[4]
        return None

    def put(self, rel: str, mtime_ns: int, size: int, sha256: str, lines: int, is_binary: bool) -> None:
        self._entries[rel] = (mtime_ns, size, sha256, lines, is_binary)
        self._dirty.append((rel, mtime_ns, size, sha256, lines, 1 if is_binary else 0))

    def close(self) -> None:
        if self._conn is None:
            return
        try:
            if self._dirty:
                self._conn.executemany(
                    """INSERT OR REPLACE INTO file_hashes
                       (rel, mtime_ns, size, sha256, lines, is_binary)
                       VALUES (?, ?, ?, ?, ?, ?)""",
                    self._dirty,
                )
                self._conn.commit()
        except Exception:
            pass
        finally:
            try:
                self._conn.close()
            except Exception:
                pass
            self._conn = None


def scan(
    root: Path,
    *,
    extensions: set[str] | None = None,
    use_cache: bool = True,
) -> Iterator[FileRecord]:
    exts = extensions or _CODE_EXTS
    if root.is_file():
        if (root.suffix in exts or not exts) and root.stat().st_size <= _MAX_FILE_BYTES:
            st = root.stat()
            rel = root.name
            rec = FileRecord(
                path=root,
                rel=rel,
                size=st.st_size,
                ext=root.suffix,
            )
            try:
                raw = root.read_bytes()
                rec.sha256 = hashlib.sha256(raw).hexdigest()[:12]
                rec.is_binary = b"\x00" in raw[:1024]
                if not rec.is_binary:
                    rec.lines = raw.count(b"\n")
            except OSError:
                pass
            yield rec
        return

    cache: Optional[_ScanCache] = (
        _ScanCache(root / ".colony" / "scan_cache.sqlite") if use_cache else None
    )
    try:
        for dirpath, dirnames, filenames in os.walk(root):
            # Prune ignored dirs in-place
            dirnames[:] = [d for d in dirnames if d not in _IGNORE_DIRS and not d.startswith(".")]
            for fname in filenames:
                fpath = Path(dirpath) / fname
                if fpath.suffix not in exts:
                    continue
                try:
                    st = fpath.stat()
                except OSError:
                    continue
                if st.st_size > _MAX_FILE_BYTES:
                    continue
                rel = str(fpath.relative_to(root)).replace("\\", "/")
                rec = FileRecord(
                    path=fpath,
                    rel=rel,
                    size=st.st_size,
                    ext=fpath.suffix,
                )
                cached = cache.get(rel, st.st_mtime_ns, st.st_size) if cache else None
                if cached is not None:
                    rec.sha256, rec.lines, rec.is_binary = cached
                else:
                    try:
                        raw = fpath.read_bytes()
                        rec.sha256 = hashlib.sha256(raw).hexdigest()[:12]
                        # Detect binary heuristic
                        rec.is_binary = b"\x00" in raw[:1024]
                        if not rec.is_binary:
                            rec.lines = raw.count(b"\n")
                        if cache is not None:
                            cache.put(rel, st.st_mtime_ns, st.st_size, rec.sha256, rec.lines, rec.is_binary)
                    except OSError:
                        pass
                yield rec
    finally:
        if cache is not None:
            cache.close()
