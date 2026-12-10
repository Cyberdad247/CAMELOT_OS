# SPDX-License-Identifier: MIT
"""Unit tests for Cybertronia offline bootstrap staging, rollback, and VPS Hub dynamic reforge."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

import pytest

from control_plane.infra import cybertronia_reforge_sync as reforge
from scripts import stage_offline_bootstrap as stage


def _seed_workspace(tmp_path: Path) -> Path:
    """Create a minimal Camelot-OS workspace with canonical offline files."""
    files = {
        "03_VAULT/runtime_state/vps_hub_mesh_topology.json": json.dumps(
            {"topology_id": "TEST_V1", "governor": "HERMES_PRIME"}
        ),
        "03_VAULT/runtime_state/vps_hermes_prime_latest.json": json.dumps(
            {"node_id": "vps_hub_kvm563", "tailscale_ip": "100.110.180.18"}
        ),
        "03_VAULT/runtime_state/open_notebook/vkg_nav_index.json": json.dumps(
            {"crystals": ["vkg_alpha"]}
        ),
        "03_VAULT/training/configs/sovereign_models.json": json.dumps(
            {"offline_default": "jev_omega:smollm3-3b-1.58bit"}
        ),
    }
    for rel, content in files.items():
        p = tmp_path / rel
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(content, encoding="utf-8")

    # Link scripts/stage_offline_bootstrap.py so reforge._load_bootstrap_module finds it
    scripts_dir = tmp_path / "scripts"
    scripts_dir.mkdir(parents=True, exist_ok=True)
    real_script = Path(__file__).resolve().parent.parent / "scripts" / "stage_offline_bootstrap.py"
    (scripts_dir / "stage_offline_bootstrap.py").write_text(
        real_script.read_text(encoding="utf-8"), encoding="utf-8"
    )
    return tmp_path


def test_stage_and_verify_bundle_with_secret_guard(tmp_path: Path) -> None:
    home = _seed_workspace(tmp_path)
    # Place a secret-like file and ensure extra_files refuses it
    secret_file = home / "03_VAULT" / "runtime_state" / "api_token.json"
    secret_file.write_text('{"x": 1}', encoding="utf-8")

    with pytest.raises(ValueError, match="forbidden secret-like path"):
        stage.stage_bundle(home, extra_files=["03_VAULT/runtime_state/api_token.json"])

    staged = stage.stage_bundle(home, source_hub_sha="abc12345")
    assert staged["ok"] is True
    assert staged["generation"] == "gen-0001"
    assert staged["file_count"] == 4

    ver = stage.verify_bundle(home, auto_rollback=True)
    assert ver["ok"] is True
    assert ver["generation"] == "gen-0001"
    assert ver["rolled_back"] is False
    assert ver["ram_ceiling_mb"] == 4096


def test_corruption_triggers_automatic_rollback(tmp_path: Path) -> None:
    home = _seed_workspace(tmp_path)
    g1 = stage.stage_bundle(home, source_hub_sha="sha-gen1")
    assert g1["generation"] == "gen-0001"

    # Mutate a canonical file and stage gen-0002
    topo = home / "03_VAULT" / "runtime_state" / "vps_hub_mesh_topology.json"
    topo.write_text('{"topology_id": "TEST_V2"}', encoding="utf-8")
    g2 = stage.stage_bundle(home, source_hub_sha="sha-gen2")
    assert g2["generation"] == "gen-0002"
    assert g2["previous"] == "gen-0001"

    # Corrupt payload inside gen-0002
    corrupt_target = (
        stage.bootstrap_root(home)
        / "generations"
        / "gen-0002"
        / "payload"
        / "03_VAULT"
        / "runtime_state"
        / "vps_hub_mesh_topology.json"
    )
    corrupt_target.write_text("CORRUPTED_BYTES", encoding="utf-8")

    # Verify with auto_rollback=False fails
    strict_ver = stage.verify_bundle(home, auto_rollback=False)
    assert strict_ver["ok"] is False

    # Verify with auto_rollback=True rolls back cleanly to gen-0001
    rb_ver = stage.verify_bundle(home, auto_rollback=True)
    assert rb_ver["ok"] is True
    assert rb_ver["rolled_back"] is True
    assert rb_ver["generation"] == "gen-0001"
    assert rb_ver["rolled_back_from"] == "gen-0002"

    ptr = stage.read_pointer(home)
    assert ptr is not None
    assert ptr["current"] == "gen-0001"


def test_merlin_crucible_rejects_unsafe_manifests(tmp_path: Path) -> None:
    bad_path_manifest = {
        "schema_version": "1.0.0",
        "hub_node_id": "vps_hub_kvm563",
        "secret_values_serialized": False,
        "files": {"../escape.txt": {"sha256": "0" * 64, "bytes": 10}},
        "bundle_sha256": stage._compute_bundle_digest(
            {"../escape.txt": {"sha256": "0" * 64, "bytes": 10}}
        ),
    }
    ok, errs = reforge.merlin_crucible_gate(bad_path_manifest, stage)
    assert ok is False
    assert any("iron-gate" in e for e in errs)

    bad_secret_manifest = {
        "schema_version": "1.0.0",
        "hub_node_id": "vps_hub_kvm563",
        "secret_values_serialized": True,
        "files": {},
        "bundle_sha256": stage._compute_bundle_digest({}),
    }
    ok2, errs2 = reforge.merlin_crucible_gate(bad_secret_manifest, stage)
    assert ok2 is False
    assert any("air-gap" in e for e in errs2)


def test_reconcile_island_mode_and_dynamic_reforge_delta(tmp_path: Path) -> None:
    home = _seed_workspace(tmp_path / "cybertronia")
    hub_root = _seed_workspace(tmp_path / "vps_hub")

    # 1. Offline Island Mode
    island = reforge.reconcile_once(home, offline=True)
    assert island["state"] == "ISLAND_MODE"
    assert island["ok"] is True
    assert island["local_bundle"]["ok"] is True

    # 2. Mutate a file on the VPS Hub and export its manifest
    hub_topo = hub_root / "03_VAULT" / "runtime_state" / "vps_hub_mesh_topology.json"
    updated_content = json.dumps({"topology_id": "VMAX_HUB_V2", "governor": "HERMES_PRIME"})
    hub_topo.write_text(updated_content, encoding="utf-8")
    exported = stage.export_hub_manifest(hub_root)
    assert exported["ok"] is True
    hub_manifest_path = Path(exported["manifest_path"])

    # 3. Dynamic reforge pulls the delta, verifies SHA-256, and promotes gen-0002
    res = reforge.reconcile_once(
        home,
        hub_manifest_path=hub_manifest_path,
        hub_root_dir=hub_root,
    )
    assert res["state"] == "REFORGED"
    assert res["ok"] is True
    assert res["delta_count"] == 1
    assert "03_VAULT/runtime_state/vps_hub_mesh_topology.json" in res["delta_files"]

    # Verify live file on Cybertronia was atomically updated
    live_topo = home / "03_VAULT" / "runtime_state" / "vps_hub_mesh_topology.json"
    assert hashlib.sha256(live_topo.read_bytes()).hexdigest() == hashlib.sha256(
        updated_content.encode("utf-8")
    ).hexdigest()

    # 4. Second reconcile reports IN_SYNC with 0 deltas
    res2 = reforge.reconcile_once(
        home,
        hub_manifest_path=hub_manifest_path,
        hub_root_dir=hub_root,
    )
    assert res2["state"] == "IN_SYNC"
    assert res2["ok"] is True
    assert res2["delta_count"] == 0


def test_end_to_end_http_mesh_bridge_reforge_and_outbox(
    tmp_path: Path, monkeypatch: pytest.MonkeyPatch
) -> None:
    """Spin up real MeshBridgeHandler on 127.0.0.1 and verify full HTTP reforge + security gates."""
    import threading
    import urllib.error
    import urllib.request
    from http.server import HTTPServer

    from control_plane.dispatch.vps_mobile_mesh_bridge import MeshBridgeHandler

    cybertronia_home = _seed_workspace(tmp_path / "cybertronia")
    hub_home = _seed_workspace(tmp_path / "vps_hub")

    # Stage initial gen-0001 on Cybertronia and queue 1 offline outbox event
    stage.stage_bundle(cybertronia_home, source_hub_sha="sha-init")
    outbox_file = cybertronia_home / "03_VAULT" / "runtime_state" / "offline_outbox.jsonl"
    outbox_file.write_text(
        json.dumps({"kind": "vkg_crystal_sync", "node": "cybertronia", "seq": 1}) + "\n",
        encoding="utf-8",
    )

    # Mutate a canonical file on the VPS Hub so Cybertronia has a real delta to pull
    hub_topo = hub_home / "03_VAULT" / "runtime_state" / "vps_hub_mesh_topology.json"
    hub_topo.write_text(
        json.dumps({"topology_id": "VMAX_LIVE_HTTP_V3", "governor": "HERMES_PRIME"}),
        encoding="utf-8",
    )
    stage.export_hub_manifest(hub_home)

    test_token = "camelot-e2e-test-token-001"
    monkeypatch.setenv("CAMELOT_OS_HOME", str(hub_home))
    monkeypatch.setenv("MESH_BRIDGE_TOKEN", test_token)
    monkeypatch.setenv("CAMELOT_HUB_TOKEN", test_token)

    server = HTTPServer(("127.0.0.1", 0), MeshBridgeHandler)
    port = server.server_address[1]
    base_url = f"http://127.0.0.1:{port}"
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()

    try:
        # 1. Unauthenticated request MUST fail with 401
        with pytest.raises(urllib.error.HTTPError) as unauth_exc:
            urllib.request.urlopen(f"{base_url}/api/v1/bootstrap/manifest", timeout=3)
        assert unauth_exc.value.code == 401

        # 2. Authenticated path traversal MUST fail with 403
        trav_req = urllib.request.Request(
            f"{base_url}/api/v1/bootstrap/file?path=../secret.env",
            headers={"x-camelot-token": test_token},
        )
        with pytest.raises(urllib.error.HTTPError) as trav_exc:
            urllib.request.urlopen(trav_req, timeout=3)
        assert trav_exc.value.code == 403

        # 3. Real HTTP dynamic reforge pulls delta, promotes gen-0002, and drains outbox
        res = reforge.reconcile_once(
            cybertronia_home,
            bifrost_url=base_url,
            mesh_url=base_url,
        )
        assert res["state"] == "REFORGED"
        assert res["ok"] is True
        assert res["delta_count"] == 1
        assert res["staged"]["generation"] == "gen-0002"
        assert res["outbox"]["ok"] is True
        assert res["outbox"]["drained"] == 1
        assert res["outbox"]["remaining"] == 0

        # Verify Hub persisted the ingested outbox event
        ingested = hub_home / "03_VAULT" / "runtime_state" / "hub_ingested_outbox.jsonl"
        assert ingested.is_file()
        lines = [json.loads(ln) for ln in ingested.read_text(encoding="utf-8").splitlines() if ln.strip()]
        assert len(lines) == 1
        assert lines[0]["event"]["kind"] == "vkg_crystal_sync"

        # 4. Second HTTP reconcile reports IN_SYNC with 0 deltas
        res2 = reforge.reconcile_once(
            cybertronia_home,
            bifrost_url=base_url,
            mesh_url=base_url,
        )
        assert res2["state"] == "IN_SYNC"
        assert res2["ok"] is True
        assert res2["delta_count"] == 0
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=3)

