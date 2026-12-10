#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Lady Mnemosyne Multi-Notebook Sorting Engine (WorldTree Arch-Librarian Core).

Thin Python shim over the Rust core in `crates/camelot-mnemosyne-sort` (Native
Pentad Language Law: the O(N*T) scoring hot path is native). Only the Python
boundary lives here — loading the catalog through `cloudbrain_connector` and
neutralizing untrusted web text with the existing sanitizer — then the native
binary does the deterministic scoring. The API and routing-plan dict, including
the SIR_GHOST block shape, are unchanged.
"""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

REPO_ROOT = Path(__file__).resolve().parents[2]
KERNEL_DIR = REPO_ROOT / "01_KERNEL"
if str(KERNEL_DIR) not in sys.path:
    sys.path.insert(0, str(KERNEL_DIR))

_BINARY_NAME = "camelot-mnemosyne-sort.exe" if os.name == "nt" else "camelot-mnemosyne-sort"
_BINARY: Path | None = None


@dataclass
class NotebookTarget:
    """Canonical UUID-deduplicated NotebookLM target in the WorldTree."""

    target_id: str
    notebook_id: str
    target_kind: str  # "knight" | "cartridge"
    vfs_path: str
    domain_tags: list[str] = field(default_factory=list)
    aliases: list[str] = field(default_factory=list)

    def to_dict(self) -> dict[str, Any]:
        return asdict(self)


def resolve_binary() -> Path:
    """Locate the native scorer, building the debug binary once if needed."""
    global _BINARY
    if _BINARY is not None and _BINARY.exists():
        return _BINARY
    override = os.environ.get("MNEMOSYNE_SORT_BIN", "").strip()
    candidates = [Path(override)] if override else []
    candidates += [REPO_ROOT / "target" / profile / _BINARY_NAME for profile in ("release", "debug")]
    for candidate in candidates:
        if candidate.exists():
            _BINARY = candidate
            return candidate
    cargo = shutil.which("cargo")
    if not cargo:
        raise RuntimeError("camelot-mnemosyne-sort is not built and cargo is unavailable; "
                           "run `cargo build -p camelot-mnemosyne-sort` or set MNEMOSYNE_SORT_BIN")
    subprocess.run([cargo, "build", "-q", "-p", "camelot-mnemosyne-sort"], cwd=REPO_ROOT, check=True)
    _BINARY = REPO_ROOT / "target" / "debug" / _BINARY_NAME
    if not _BINARY.exists():
        raise RuntimeError(f"cargo build produced no binary at {_BINARY}")
    return _BINARY


def load_all_notebook_targets() -> list[NotebookTarget]:
    """Load and UUID-deduplicate all Knight and Cartridge NotebookLM nodes."""
    from memory import cloudbrain_connector as cc  # type: ignore

    by_uuid: dict[str, NotebookTarget] = {}

    def absorb(rows: list[dict[str, Any]], id_key: str, kind: str, default_vfs: str) -> None:
        for row in rows:
            nb_id = str(row.get("notebook_id") or "").strip()
            node_id = str(row.get(id_key) or "").strip()
            if not nb_id or not node_id:
                continue
            tags = [str(t).strip().lower() for t in row.get("domain_tags", []) if str(t).strip()]
            existing = by_uuid.get(nb_id)
            if existing is None:
                by_uuid[nb_id] = NotebookTarget(
                    target_id=node_id,
                    notebook_id=nb_id,
                    target_kind=kind,
                    vfs_path=str(row.get("vfs_path") or default_vfs.format(node_id.lower())),
                    domain_tags=sorted(set(tags)),
                )
                continue
            if node_id != existing.target_id and node_id not in existing.aliases:
                existing.aliases.append(node_id)
            existing.domain_tags = sorted(set(existing.domain_tags).union(tags))

    absorb(cc.list_all_notebooks(), "knight_id", "knight", "vfs://{0}/")
    absorb(cc.list_all_cartridges(), "cartridge_id", "cartridge", "vfs://worldtree/cartridges/{0}/")
    return list(by_uuid.values())


class MnemosyneSortingEngine:
    """Lady Mnemosyne's deterministic multi-notebook relevance scorer and router."""

    GOVERNOR = "LADY_MNEMOSYNE"
    WORLDTREE_ROOT_UUID = "a0a4bfb9-e847-4c38-be39-7aee398f0795"

    def __init__(self, targets: list[NotebookTarget] | None = None):
        self.targets = targets if targets is not None else load_all_notebook_targets()

    def catalog_summary(self) -> dict[str, Any]:
        knights = sum(1 for t in self.targets if t.target_kind == "knight")
        cartridges = sum(1 for t in self.targets if t.target_kind == "cartridge")
        return {
            "governor": self.GOVERNOR,
            "worldtree_root_uuid": self.WORLDTREE_ROOT_UUID,
            "unique_notebooks": len(self.targets),
            "knight_notebooks": knights,
            "cartridge_notebooks": cartridges,
        }

    def sort_source_material(
        self,
        title: str,
        content: str,
        *,
        explicit_tags: list[str] | None = None,
        min_score: float = 2.5,
        max_targets: int = 6,
        source_ingest_threshold: float = 6.0,
    ) -> dict[str, Any]:
        """Score source material against all unique notebooks via the Rust core."""
        payload = {
            "title": title.strip(),
            "content": content.strip(),
            # The native core sanitizes before scoring (same order as the
            # original Python), so this shim needs no TinyFish adapter import.
            "sanitize": True,
            "explicit_tags": list(explicit_tags or []),
            "min_score": min_score,
            "max_targets": max_targets,
            "source_ingest_threshold": source_ingest_threshold,
            "targets": [t.to_dict() for t in self.targets],
        }
        proc = subprocess.run(
            [str(resolve_binary())],
            input=json.dumps(payload),
            capture_output=True,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        # Exit 1 is the SIR_GHOST block: a refusal is a valid, parseable answer.
        if proc.returncode not in (0, 1) or not proc.stdout.strip():
            raise RuntimeError(f"mnemosyne-sort failed (rc={proc.returncode}): {proc.stderr.strip()}")
        return json.loads(proc.stdout)


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(
        prog="mnemosyne_sorting_engine", description="Lady Mnemosyne Multi-Notebook Sorting Engine"
    )
    ap.add_argument("--status", action="store_true")
    ap.add_argument("--title", default="")
    ap.add_argument("--text", default="")
    ap.add_argument("--file", default="")
    ap.add_argument("--tags", nargs="*", default=None)
    ap.add_argument("--max-targets", type=int, default=6)
    ap.add_argument("--min-score", type=float, default=2.5)
    args = ap.parse_args(argv)

    engine = MnemosyneSortingEngine()
    if args.file:
        path = Path(args.file)
        title, content = args.title or path.stem, path.read_text(encoding="utf-8", errors="replace")
    else:
        title, content = args.title, args.text

    if title or content:
        out = engine.sort_source_material(
            title or "Untitled Source",
            content,
            explicit_tags=args.tags,
            min_score=args.min_score,
            max_targets=args.max_targets,
        )
    else:
        out = {"ok": True, **engine.catalog_summary()}

    print(json.dumps(out, indent=2))
    return 0 if out.get("ok") else 1


if __name__ == "__main__":
    sys.exit(main())
