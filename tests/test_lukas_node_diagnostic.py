# SPDX-License-Identifier: MIT
"""Unit tests for Lukas Ω Cybertronia Node Diagnostic & architecture diff."""

from __future__ import annotations

import json
from pathlib import Path

from control_plane.infra import lukas_node_diagnostic as lnd


def _seed_fake_cybertronia(root: Path) -> None:
    (root / ".agent").mkdir(parents=True)
    (root / ".agent" / "AGENTS.md").write_text(
        "\n".join(
            [
                "| Knight ID | Domain | Engine | Bounds |",
                "| :--- | :--- | :--- | :--- |",
                "| **LUKAS_Ω** | Node Lead | Go | vfs://worldtree/knights/lukas_omega/ |",
                "| **SIR_HELIOS** | Spire Sentinel | FastMCP | vfs://worldtree/knights/sir_helios/ |",
                "| **ARTHUR_OMEGA** | Sovereign | Human | vfs://worldtree/knights/arthur_omega/ |",
            ]
        ),
        encoding="utf-8",
    )
    tissues = root / "03_VAULT" / "runtime_state" / "open_notebook"
    tissues.mkdir(parents=True)
    (tissues / "lukas_omega_tissue.json").write_text("{}", encoding="utf-8")
    (tissues / "sir_helios_tissue.json").write_text("{}", encoding="utf-8")
    (root / "control_plane").mkdir(parents=True)
    (root / "control_plane" / "dummy.py").write_text("# ok\n", encoding="utf-8")
    (root / "AGENTS.md").write_text("# agents\n", encoding="utf-8")


def test_lukas_diagnostic_baseline_stable_and_drift_lifecycle(tmp_path: Path, monkeypatch) -> None:
    _seed_fake_cybertronia(tmp_path)
    monkeypatch.setattr(lnd, "_probe_local_port", lambda host, port, timeout=0.25: port == 8001)

    # Boot 1: Baseline established
    r1 = lnd.run_lukas_node_diagnostic(tmp_path, caller="SIR_HELIOS", persist=True)
    assert r1["node"]["lead_knight"] == "LUKAS_Ω"
    assert r1["sovereign_interface"]["interfacing_agent"] == "SIR_HELIOS"
    assert r1["knights"]["pantheon_total"] == 3
    assert r1["knights"]["posted_count"] == 3
    assert r1["knights"]["missing_count"] == 0
    assert r1["comparison"]["baseline"] is True
    assert r1["comparison"]["verdict"] == "BASELINE_ESTABLISHED"
    assert (tmp_path / lnd.LATEST_ARTIFACT_REL).is_file()
    assert not (tmp_path / lnd.PREV_ARTIFACT_REL).exists()

    # Boot 2: Unchanged architecture -> STABLE + prev rotated
    r2 = lnd.run_lukas_node_diagnostic(tmp_path, caller="SIR_BORIS", persist=True)
    assert r2["comparison"]["baseline"] is False
    assert r2["comparison"]["verdict"] == "STABLE"
    assert r2["comparison"]["architecture_changed"] is False
    assert r2["comparison"]["total_dirs_delta"] == 0
    assert r2["comparison"]["total_files_delta"] == 0
    assert (tmp_path / lnd.PREV_ARTIFACT_REL).is_file()

    # Boot 3: Add a directory & file -> DRIFT_DETECTED
    new_dir = tmp_path / "04_KINETIC"
    new_dir.mkdir()
    (new_dir / "pulse.rs").write_text("fn main() {}\n", encoding="utf-8")
    r3 = lnd.run_lukas_node_diagnostic(tmp_path, caller="SIR_CODEX", persist=True)
    assert r3["comparison"]["verdict"] == "DRIFT_DETECTED"
    assert r3["comparison"]["architecture_changed"] is True
    assert "04_KINETIC" in r3["comparison"]["added_directories"]
    assert r3["comparison"]["total_dirs_delta"] == 1
    assert r3["comparison"]["total_files_delta"] >= 1

    # Boot 4: Remove a knight tissue -> DEGRADED_POSTS
    (tmp_path / "03_VAULT" / "runtime_state" / "open_notebook" / "sir_helios_tissue.json").unlink()
    r4 = lnd.run_lukas_node_diagnostic(tmp_path, caller="SIR_HELIOS", persist=True)
    assert r4["comparison"]["verdict"] == "DEGRADED_POSTS"
    assert "SIR_HELIOS" in r4["comparison"]["knight_post_changes"]["newly_missing"]
    assert "SIR_HELIOS" in r4["knights"]["missing_knights"]


def test_snapshot_excludes_gitignored_graft_cache(tmp_path: Path) -> None:
    """graft/ is a git-ignored local cache; churn there must not read as drift."""
    _seed_fake_cybertronia(tmp_path)
    graft = tmp_path / "graft" / ".cache"
    graft.mkdir(parents=True)
    (graft / "blob.bin").write_text("x" * 64, encoding="utf-8")

    snap1 = lnd.snapshot_cybertronia_architecture(tmp_path)
    assert "graft" not in snap1["directories"]
    assert not any(key.startswith("graft") for key in snap1["directories"])

    # Growing the cache between boots changes nothing in the snapshot.
    (graft / "blob2.bin").write_text("y" * 128, encoding="utf-8")
    snap2 = lnd.snapshot_cybertronia_architecture(tmp_path)
    assert snap2["totals"] == snap1["totals"]
    assert snap2["architecture_sha256"] == snap1["architecture_sha256"]


def test_boot_lukas_node_diagnostic_phase_contract(tmp_path: Path, monkeypatch) -> None:
    _seed_fake_cybertronia(tmp_path)
    monkeypatch.setattr(lnd, "_probe_local_port", lambda host, port, timeout=0.25: False)

    ok, msg = lnd.boot_lukas_node_diagnostic(tmp_path)
    assert ok is True
    assert "LUKAS_Ω [cybertronia] BASELINE_ESTABLISHED" in msg
    assert "knights=3/3 posted" in msg

    saved = json.loads((tmp_path / lnd.LATEST_ARTIFACT_REL).read_text(encoding="utf-8"))
    assert saved["schema"] == "camelot.lukas_node_diagnostic.v1"
