# SPDX-License-Identifier: MIT
"""Unit tests for Camelot-OS LayerFS Ephemeral Workspace Controller."""

import tempfile
from pathlib import Path

import pytest

from control_plane.sandbox.layerfs_workspace import LayerFsWorkspace


def test_layerfs_cow_isolation():
    with tempfile.TemporaryDirectory() as tmp:
        tmp_path = Path(tmp)
        lower = tmp_path / "base_lower"
        work = tmp_path / "work"
        lower.mkdir()

        (lower / "kernel.rs").write_text("fn main() { println!(\"original\"); }", encoding="utf-8")
        (lower / "shared.dat").write_text("IMMUTABLE", encoding="utf-8")

        ws = LayerFsWorkspace("knight_codex_77", lower, work)

        # Baseline reads
        assert ws.read_file("kernel.rs") == b"fn main() { println!(\"original\"); }"
        assert ws.read_file("shared.dat") == b"IMMUTABLE"

        # CoW Mutation
        h = ws.write_file("kernel.rs", "fn main() { println!(\"patched\"); }")
        assert len(h) == 64

        # Read modified from upper
        assert ws.read_file("kernel.rs") == b"fn main() { println!(\"patched\"); }"
        # Lower base remains pristine
        assert (lower / "kernel.rs").read_text(encoding="utf-8") == "fn main() { println!(\"original\"); }"

        # Whiteout deletion
        ws.delete_file("shared.dat")
        with pytest.raises(FileNotFoundError):
            ws.read_file("shared.dat")

        # Merged listing
        assert ws.list_files() == ["kernel.rs"]

        # Commit manifest
        snap = ws.commit("snap_test")
        assert snap["snapshot_id"] == "snap_test"
        assert snap["total_files"] == 1
        assert snap["files"]["kernel.rs"] == h

        # Teardown
        ws.teardown()
        assert not ws.upper_dir.exists()
