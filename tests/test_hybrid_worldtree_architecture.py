from __future__ import annotations

import importlib.util
import json
import time
from pathlib import Path

from control_plane.worldtree_mcp_bridge import WORLDTREE_ROOT_UUID, handle_rpc_request

REPO_ROOT = Path(__file__).resolve().parent.parent


def _load_hybrid_module():
    mod_path = REPO_ROOT / "01_KERNEL" / "memory" / "hybrid_worldtree_architecture.py"
    spec = importlib.util.spec_from_file_location("hybrid_worldtree_architecture", mod_path)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def test_camelot_root_resolves_to_repo_root():
    mod = _load_hybrid_module()
    assert mod.CAMELOT_ROOT == REPO_ROOT
    assert (mod.CAMELOT_ROOT / "03_VAULT").exists()


def test_bounded_lru_cache_eviction_and_ttl():
    mod = _load_hybrid_module()
    cache = mod.BoundedLRUCache(max_entries=2, max_bytes=4096, ttl_seconds=0.05)
    cache.set("k1", "v1")
    cache.set("k2", "v2")
    assert cache.get("k1") == "v1"  # promotes k1
    cache.set("k3", "v3")  # evicts k2
    assert cache.get("k2") is None
    assert cache.get("k1") == "v1"
    assert cache.get("k3") == "v3"
    time.sleep(0.07)
    assert cache.get("k1") is None


def test_hybrid_router_tier3_and_worldtree_fallback(tmp_path: Path):
    mod = _load_hybrid_module()
    wt_tissue = tmp_path / "world_tree_tissue.json"
    wt_tissue.write_text(
        json.dumps({"l0_flash_summary": "WorldTree canonical sovereign architecture"}),
        encoding="utf-8",
    )
    router = mod.HybridMemoryRouter(open_notebook_dir=tmp_path)

    # Unhydrated knight falls back to world_tree_tissue.json
    res = router.query("KNIGHT_STRATEGOS", "canonical sovereign")
    assert res["tier"] == "L3_WORLDTREE_FALLBACK"
    assert res["tokens_used"] == 0

    # Second query hits bounded L1 memory cache
    res2 = router.query("KNIGHT_STRATEGOS", "canonical sovereign")
    assert res2["tier"] == "L1_MEMORY"
    assert res2["tokens_used"] == 0


def test_worldtree_mcp_bridge_reports_real_state():
    lock_resp = handle_rpc_request({"method": "LOCK_TARGET_NOTEBOOK_WORLDTREE"})
    assert lock_resp["result"]["worldtree_root_uuid"] == WORLDTREE_ROOT_UUID
    assert isinstance(lock_resp["result"]["tissue_present"], bool)

    sync_resp = handle_rpc_request({"method": "ENGAGE_YGGDRASIL_SYNC_LOOP"})
    assert sync_resp["result"]["status"] == "VERIFIED"
    assert sync_resp["result"]["local_json_artifacts"] >= 0


def test_hybrid_router_handles_list_tissue_and_tier2_memcastle(tmp_path: Path):
    mod = _load_hybrid_module()
    from control_plane.infra.memcastle import MemCastle

    # 1. Real list-shaped *_tissue.json must not raise AttributeError
    list_tissue = tmp_path / "sir_helios_tissue.json"
    list_tissue.write_text(
        json.dumps([
            {"knight_id": "SIR_HELIOS", "title": "TinyFish Dossier", "content": "TinySearch free tier endpoint"}
        ]),
        encoding="utf-8",
    )
    router_l3 = mod.HybridMemoryRouter(open_notebook_dir=tmp_path)
    res_l3 = router_l3.query("SIR_HELIOS", "TinySearch free tier")
    assert res_l3["tier"] == "L3_OPEN_NOTEBOOK"
    assert "TinySearch" in res_l3["result"]
    assert isinstance(res_l3["latency_ms"], float)

    # 2. Tier-2 MemCastle hit before L3
    mc_db = tmp_path / "mc.db"
    mc = MemCastle(db_path=mc_db)
    mc.store("Sovereign QFT lattice resonance protocol", source="test", knight="SIR_HELIOS")
    mc.close()

    router_l2 = mod.HybridMemoryRouter(open_notebook_dir=tmp_path, memcastle_db=mc_db)
    res_l2 = router_l2.query("SIR_HELIOS", "QFT lattice resonance")
    assert res_l2["tier"] == "L2_MEMCASTLE"
    assert "QFT lattice resonance" in res_l2["result"]


def test_vfs_hybrid_shim_matches_canonical():
    import vfs.hybrid_worldtree_architecture as vfs_mod
    canon_mod = _load_hybrid_module()
    assert vfs_mod.CAMELOT_ROOT == canon_mod.CAMELOT_ROOT == REPO_ROOT


def test_memcastle_default_db_resolves_to_repo_root():
    from control_plane.infra.memcastle import DEFAULT_DB
    assert DEFAULT_DB == REPO_ROOT / "03_VAULT" / "memory" / "memcastle.db"


def test_cloudbrain_mcp_hardening_gates():
    from control_plane.mcp import cloudbrain_mcp_server as srv

    assert srv._canonical_knight_id("sir_helio") == "SIR_HELIOS"
    assert srv._canonical_knight_id("antigravity") == "SIR_HELIOS"

    # ADB tap must refuse without explicit HITL env gate
    refused = srv.excalibur_adb_tap(100, 200, "100.106.246.126:5555")
    assert refused.startswith("Refused:")

    # Non-Tailscale IP must be rejected by validator
    ok, _ = srv._validate_tailscale_device("192.168.1.50:5555")
    assert not ok
    ok_ts, _ = srv._validate_tailscale_device("100.106.246.126:5555")
    assert ok_ts
