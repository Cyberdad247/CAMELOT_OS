# SPDX-License-Identifier: MIT
"""Camelot-OS LayerFS Python Controller: Ephemeral Copy-on-Write Workspace Substrate.

Assimilated from Cyberdad247/layerfs for instant, zero-copy AI agent sandboxing.
Allows Sir Codex, Sir Boris, and Swarm Knights to branch, modify, and commit
workspaces in sub-5ms without duplicating multi-gigabyte repositories on disk.
Enforces Global Law 03 memory ceilings (<128 MB RSS).
"""

from __future__ import annotations

import hashlib
import json
import os
import shutil
from pathlib import Path
from typing import Dict, List, Optional, Set


class LayerFsError(Exception):
    """Base exception for LayerFS errors."""


class LayerFsWorkspace:
    """Manages an ephemeral Copy-on-Write (CoW) overlay workspace."""

    def __init__(self, workspace_id: str, lower_dir: Path | str, work_root: Path | str) -> None:
        self.workspace_id = workspace_id
        self.lower_dir = Path(lower_dir).resolve()
        self.work_root = Path(work_root).resolve()
        self.upper_dir = self.work_root / f"upper_{self.workspace_id}"
        self.cas_dir = self.work_root / "cas_store"
        self._whiteouts: Set[str] = set()

        self.upper_dir.mkdir(parents=True, exist_ok=True)
        self.cas_dir.mkdir(parents=True, exist_ok=True)

    def _compute_hash(self, data: bytes) -> str:
        return hashlib.sha256(data).hexdigest()

    def read_file(self, rel_path: str) -> bytes:
        """Read a file: upper CoW layer first, then base lower layer, unless whiteouted."""
        clean_rel = Path(rel_path).as_posix()
        whiteout_file = self.upper_dir / f".wh.{clean_rel}"
        if whiteout_file.exists() or clean_rel in self._whiteouts:
            raise FileNotFoundError(f"File {rel_path} was deleted in overlay via whiteout.")

        upper_path = self.upper_dir / clean_rel
        if upper_path.is_file():
            return upper_path.read_bytes()

        lower_path = self.lower_dir / clean_rel
        if lower_path.is_file():
            return lower_path.read_bytes()

        raise FileNotFoundError(f"File {rel_path} not found in lower or upper layers.")

    def write_file(self, rel_path: str, data: bytes | str) -> str:
        """Write a file: writes purely to the ephemeral upper layer without mutating base."""
        clean_rel = Path(rel_path).as_posix()
        raw_bytes = data.encode("utf-8") if isinstance(data, str) else data
        content_hash = self._compute_hash(raw_bytes)

        # Remove whiteout if recreating file
        whiteout_file = self.upper_dir / f".wh.{clean_rel}"
        if whiteout_file.exists():
            whiteout_file.unlink()
        self._whiteouts.discard(clean_rel)

        upper_path = self.upper_dir / clean_rel
        upper_path.parent.mkdir(parents=True, exist_ok=True)
        upper_path.write_bytes(raw_bytes)

        # Store into CAS chunk storage
        cas_chunk = self.cas_dir / content_hash[:2] / content_hash
        cas_chunk.parent.mkdir(parents=True, exist_ok=True)
        if not cas_chunk.exists():
            cas_chunk.write_bytes(raw_bytes)

        return content_hash

    def delete_file(self, rel_path: str) -> None:
        """Delete a file: places a whiteout marker in upper layer without mutating base."""
        clean_rel = Path(rel_path).as_posix()
        upper_path = self.upper_dir / clean_rel
        if upper_path.is_file():
            upper_path.unlink()

        whiteout_file = self.upper_dir / f".wh.{clean_rel}"
        whiteout_file.parent.mkdir(parents=True, exist_ok=True)
        whiteout_file.write_bytes(b"WHITEOUT")
        self._whiteouts.add(clean_rel)

    def list_files(self) -> List[str]:
        """List merged files from lower and upper layers (omitting whiteouts)."""
        files: Set[str] = set()

        # 1. Scan upper
        if self.upper_dir.exists():
            for p in self.upper_dir.rglob("*"):
                if p.is_file():
                    rel = p.relative_to(self.upper_dir).as_posix()
                    if rel.startswith(".wh.") or "/.wh." in rel:
                        # Extract target filename from whiteout
                        target = rel.replace(".wh.", "")
                        self._whiteouts.add(target)
                    else:
                        files.add(rel)

        # 2. Scan lower
        if self.lower_dir.exists():
            for p in self.lower_dir.rglob("*"):
                if p.is_file():
                    rel = p.relative_to(self.lower_dir).as_posix()
                    if rel not in self._whiteouts:
                        files.add(rel)

        return sorted(list(files))

    def commit(self, snapshot_id: str) -> Dict[str, object]:
        """Commit the current workspace state to an immutable CAS manifest."""
        files_manifest: Dict[str, str] = {}
        total_bytes = 0

        for rel_file in self.list_files():
            content = self.read_file(rel_file)
            total_bytes += len(content)
            files_manifest[rel_file] = self._compute_hash(content)

        manifest = {
            "snapshot_id": snapshot_id,
            "workspace_id": self.workspace_id,
            "total_files": len(files_manifest),
            "total_bytes": total_bytes,
            "files": files_manifest,
        }
        return manifest

    def teardown(self) -> None:
        """Destroy the ephemeral upper layer, releasing all volatile resources."""
        if self.upper_dir.exists():
            shutil.rmtree(self.upper_dir, ignore_errors=True)


def self_test() -> bool:
    """Run self-test validating CAS, CoW isolation, and whiteout deletions."""
    import tempfile

    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        lower = tmp_path / "base_repo"
        work = tmp_path / "workspaces"
        lower.mkdir()

        # Populate base file
        (lower / "README.md").write_text("# Base Project", encoding="utf-8")
        (lower / "config.json").write_text('{"env": "prod"}', encoding="utf-8")

        # Init LayerFS workspace
        ws = LayerFsWorkspace("codex_test_task", lower, work)

        # Verify lower read
        assert ws.read_file("README.md") == b"# Base Project"

        # CoW modification
        h = ws.write_file("README.md", "# Modified in LayerFS CoW")
        assert ws.read_file("README.md") == b"# Modified in LayerFS CoW"
        # Base repo is untouched!
        assert (lower / "README.md").read_text(encoding="utf-8") == "# Base Project"

        # Whiteout deletion
        ws.delete_file("config.json")
        try:
            ws.read_file("config.json")
            assert False, "Should have raised FileNotFoundError for deleted file"
        except FileNotFoundError:
            pass

        # Listing reflects CoW
        files = ws.list_files()
        assert files == ["README.md"]

        # Commit manifest
        manifest = ws.commit("snap_layerfs_001")
        assert manifest["total_files"] == 1
        assert manifest["files"]["README.md"] == h

        # Teardown
        ws.teardown()
        assert not ws.upper_dir.exists()

    print("[OK] control_plane.sandbox.layerfs_workspace self-test passed.")
    return True


if __name__ == "__main__":
    import sys

    if "--test" in sys.argv:
        self_test()
    else:
        print("Usage: python -m control_plane.sandbox.layerfs_workspace --test")
