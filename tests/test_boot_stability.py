# SPDX-License-Identifier: MIT
"""Stability tests for the //BOOT global start path and native probes.

Pins the failure-isolation contract of the boot orchestrator:
per-phase timeouts (a hung phase degrades to WARN, never blocks boot),
snapshot TTL/port-liveness fast path, living-node/offline skip tokens,
and timeout-guarded Vulkan/BitNet/Mojo probes. All tests are hermetic:
phase functions, the hud module, and subprocesses are stubbed/faked.
"""
from __future__ import annotations

import importlib.util
import json
import os
import subprocess
import sys
import time
import types
from pathlib import Path

from control_plane.infra import boot_sequence, vulkan_engine
from control_plane.infra.orchestration_state import summarize_boot_results

REPO_ROOT = Path(__file__).resolve().parent.parent


def _load_script(name: str, rel: str):
    spec = importlib.util.spec_from_file_location(name, REPO_ROOT / rel)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def _ok(*_args, **_kwargs):
    return True, "stub ok"


# ---------------------------------------------------------------------------
# Per-phase timeout: a hung phase must degrade, never hang the whole boot
# ---------------------------------------------------------------------------

def test_phase_timeout_defaults_required_vs_optional(monkeypatch) -> None:
    monkeypatch.delenv("CAMELOT_BOOT_PHASE_TIMEOUT_S", raising=False)
    assert boot_sequence._phase_timeout_s({"required": True}) == 60.0
    assert boot_sequence._phase_timeout_s({"required": False}) == 30.0
    monkeypatch.setenv("CAMELOT_BOOT_PHASE_TIMEOUT_S", "7")
    assert boot_sequence._phase_timeout_s({"required": True}) == 7.0
    assert boot_sequence._phase_timeout_s({"required": False}) == 7.0
    monkeypatch.setenv("CAMELOT_BOOT_PHASE_TIMEOUT_S", "bogus")
    assert boot_sequence._phase_timeout_s({"required": False}) == 30.0


def test_run_phase_timed_slow_phase_times_out_instead_of_hanging(monkeypatch) -> None:
    monkeypatch.setenv("CAMELOT_BOOT_PHASE_TIMEOUT_S", "0.2")

    def slow() -> tuple[bool, str]:
        time.sleep(1.0)
        return True, "done"

    phase = {"name": "Slow Optional", "required": False, "fn": slow}
    t0 = time.perf_counter()
    label, ok, msg, _dt, required = boot_sequence._run_phase_timed(phase)
    elapsed = time.perf_counter() - t0
    assert label == "Slow Optional"
    assert ok is False
    assert "timeout" in msg
    assert required is False
    assert elapsed < 0.9


def test_run_phase_timed_exception_is_isolated() -> None:
    def boom() -> tuple[bool, str]:
        raise RuntimeError("kaboom")

    label, ok, msg, _dt, _req = boot_sequence._run_phase_timed(
        {"name": "Explodes", "required": False, "fn": boom}
    )
    assert label == "Explodes"
    assert ok is False
    assert "exception" in msg and "RuntimeError" in msg


def test_run_phase_timed_failed_token_marks_not_ok() -> None:
    # Existing semantics: a phase claiming success while reporting
    # failure-ish text still counts as not-ok (WARN row, never crash).
    _label, ok, _msg, _dt, _req = boot_sequence._run_phase_timed(
        {"name": "Liar", "required": False, "fn": lambda: (True, "spawn failed hard")}
    )
    assert ok is False


def test_run_phase_timed_fast_ok_phase_passes() -> None:
    label, ok, msg, _dt, required = boot_sequence._run_phase_timed(
        {"name": "Fast", "required": True, "fn": lambda: (True, "online")}
    )
    assert (label, ok, msg, required) == ("Fast", True, "online", True)


# ---------------------------------------------------------------------------
# Snapshot fast path: fresh + ports live serves cache; stale/dead refetches
# ---------------------------------------------------------------------------

def _seed_snapshot(home: Path, *, age_s: float, port_open: bool = True) -> None:
    path = boot_sequence._snapshot_path(home)
    path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "captured_at": time.time() - age_s,
        "total_ms": 1,
        "summary": {"status": "GREEN", "required_ok": 5, "required_total": 5},
        "results": {"Phase": {"ok": True, "msg": "x", "ms": 1}},
        "ports": [{"host": "127.0.0.1", "port": 8080, "open": port_open}],
    }
    path.write_text(json.dumps(payload), encoding="utf-8")


def test_try_snapshot_boot_fresh_and_ports_live(tmp_path: Path, monkeypatch) -> None:
    _seed_snapshot(tmp_path, age_s=10)
    monkeypatch.setattr(boot_sequence, "_probe_port", lambda *a, **k: True)
    result = boot_sequence.try_snapshot_boot(tmp_path)
    assert result is not None
    assert result["_snapshot"] is True
    assert result["_summary"]["snapshot"] is True
    assert "snapshot_age_s" in result["_summary"]


def test_try_snapshot_boot_stale_returns_none(tmp_path: Path, monkeypatch) -> None:
    _seed_snapshot(tmp_path, age_s=10_000)
    monkeypatch.setattr(boot_sequence, "_probe_port", lambda *a, **k: True)
    assert boot_sequence.try_snapshot_boot(tmp_path) is None


def test_try_snapshot_boot_dead_port_returns_none(tmp_path: Path, monkeypatch) -> None:
    _seed_snapshot(tmp_path, age_s=10)
    monkeypatch.setattr(boot_sequence, "_probe_port", lambda *a, **k: False)
    assert boot_sequence.try_snapshot_boot(tmp_path) is None


def test_try_snapshot_boot_missing_returns_none(tmp_path: Path) -> None:
    assert boot_sequence.try_snapshot_boot(tmp_path) is None


def test_write_boot_snapshot_only_caches_green_required(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setattr(boot_sequence, "_probe_port", lambda *a, **k: True)
    degraded = {
        "_total_ms": 1,
        "_summary": {"status": "DEGRADED", "required_ok": 4, "required_total": 5},
        "X": {"ok": False, "msg": "down", "ms": 1},
    }
    boot_sequence._write_boot_snapshot(tmp_path, degraded)
    assert not boot_sequence._snapshot_path(tmp_path).exists()

    green = {
        "_total_ms": 1,
        "_summary": {"status": "GREEN", "required_ok": 5, "required_total": 5},
        "X": {"ok": True, "msg": "up", "ms": 1},
    }
    boot_sequence._write_boot_snapshot(tmp_path, green)
    # Parent dir auto-created: snapshot write must not silently no-op.
    assert boot_sequence._snapshot_path(tmp_path).exists()


# ---------------------------------------------------------------------------
# Skip tokens + summary accounting
# ---------------------------------------------------------------------------

def test_skipped_phases_merges_env_and_explicit(monkeypatch) -> None:
    monkeypatch.setenv("AWAKEN_SKIP", "Titan, Cloud Brain")
    out = boot_sequence._skipped_phases({"Offline"})
    assert out == {"titan", "cloud brain", "offline"}


def test_living_node_and_offline_skip_tokens_cover_heavy_phases() -> None:
    assert "symbiotic" in boot_sequence._LIVING_NODE_SKIP_TOKENS
    assert "titan" in boot_sequence._LIVING_NODE_SKIP_TOKENS
    assert "repo context graph" in boot_sequence._LIVING_NODE_SKIP_TOKENS
    assert "tailscale" in boot_sequence._OFFLINE_SKIP_TOKENS
    assert "cloud brain" in boot_sequence._OFFLINE_SKIP_TOKENS


def test_summarize_boot_results_green_and_degraded() -> None:
    rows = [
        {"name": "req1", "ok": True, "required": True, "detail": "", "ms": 1},
        {"name": "opt1", "ok": False, "required": False, "detail": "", "ms": 1},
    ]
    summary = summarize_boot_results(rows)
    assert summary["status"] == "GREEN"  # optional failure never reddens boot
    assert (summary["required_ok"], summary["required_total"]) == (1, 1)
    assert (summary["optional_ok"], summary["optional_total"]) == (0, 1)

    rows[0]["ok"] = False
    assert summarize_boot_results(rows)["status"] == "DEGRADED"


# ---------------------------------------------------------------------------
# run_boot integration: stubbed phases, living-node + offline profile
# ---------------------------------------------------------------------------

_PHASE_STUB_NAMES = [
    "boot_offline_bootstrap_bundle", "_boot_vfs_preflight_stage0",
    "boot_excalibur_preflight", "boot_excalibur_mobile_sentinel",
    "boot_excalibur_command_center", "boot_always_on_tailscale",
    "boot_opencodex", "boot_kinetic_adb_watchdog", "boot_omnivoice_router",
    "boot_kitten_tts", "boot_titan_omega", "boot_sir_octavian",
    "boot_morgana_bridge", "boot_bifrost_go_sidecar", "boot_worldtree_watcher", "boot_glass_fabric_karen",
    "boot_omniroute_gateway", "boot_hermes_omniroute_orchestrator",
    "boot_vps_hermes_prime", "boot_heimdall_bifrost_governance",
    "start_local_lt_memory", "boot_cloud_brain_auth", "boot_cloud_brain",
    "boot_symbiotic_maintenance", "boot_codex_integration",
    "boot_nano_swarm_runtime", "boot_clawdbot_gateway", "boot_sir_pi",
    "sync_knight_configuration", "boot_graft_graph", "boot_telemetry",
    "boot_harness", "boot_bioswarm", "boot_pydantic_ai_knight",
    "boot_edge_interface", "boot_lukas_node_diagnostic",
    "boot_vps_hub_link", "boot_vps_fabric_watchdog",
]


def test_run_boot_living_node_skips_and_slow_phase_degrades(
    tmp_path: Path, monkeypatch
) -> None:
    hud_dir = tmp_path / "03_VAULT" / "training" / "configs"
    hud_dir.mkdir(parents=True)
    (hud_dir / "hud.py").write_text(
        "def _boot_cliproxy():\n    return True, 'stub cliproxy'\n"
        "def _boot_defense_grid():\n    return True, 'stub defense'\n"
        "def _boot_kinetic_edge():\n    return True, 'stub kinetic'\n",
        encoding="utf-8",
    )
    for name in _PHASE_STUB_NAMES:
        monkeypatch.setattr(boot_sequence, name, _ok, raising=False)

    def slow_codex(*_a, **_k):
        time.sleep(1.0)
        return True, "late"

    monkeypatch.setattr(boot_sequence, "boot_codex_integration", slow_codex)
    monkeypatch.setenv("CAMELOT_BOOT_PHASE_TIMEOUT_S", "0.2")
    monkeypatch.delenv("AWAKEN_SKIP", raising=False)

    t0 = time.perf_counter()
    results = boot_sequence.run_boot(
        tmp_path, quick=True, profile="living-node", offline=True
    )
    elapsed = time.perf_counter() - t0

    assert elapsed < 10
    # Slow optional phase degrades to timeout WARN instead of hanging boot.
    assert results["Codex Integration"]["ok"] is False
    assert "timeout" in results["Codex Integration"]["msg"]
    # living-node skips heavy phases; offline skips cloud probes.
    assert results["Titan Omega  [Omega]"]["msg"] == "skipped via AWAKEN_SKIP"
    assert results["Cloud Brain   (RPC)"]["msg"] == "skipped via AWAKEN_SKIP"
    # Required phases stubbed-ok -> GREEN summary, snapshot cached.
    assert results["_summary"]["status"] == "GREEN"
    assert boot_sequence._snapshot_path(tmp_path).exists()


# ---------------------------------------------------------------------------
# Vulkan / BitNet probes: timeouts must be guarded dicts, never exceptions
# ---------------------------------------------------------------------------

def _exe(home: Path, stem: str) -> Path:
    name = f"{stem}.exe" if sys.platform == "win32" else stem
    exe = home / "bin" / name
    exe.parent.mkdir(parents=True, exist_ok=True)
    exe.write_bytes(b"")
    return exe


def _raise_timeout(*_a, **_k):
    raise subprocess.TimeoutExpired(cmd=["probe"], timeout=10)


def test_probe_vulkan_missing_binary_is_not_ok(tmp_path: Path) -> None:
    result = vulkan_engine.probe_vulkan(tmp_path)
    assert result["ok"] is False
    assert "not found" in result["error"]


def test_probe_vulkan_timeout_is_guarded(tmp_path: Path, monkeypatch) -> None:
    _exe(tmp_path, "vulkan_probe")
    fake_subprocess = types.SimpleNamespace(
        run=_raise_timeout, TimeoutExpired=subprocess.TimeoutExpired
    )
    monkeypatch.setattr(vulkan_engine, "subprocess", fake_subprocess)
    result = vulkan_engine.probe_vulkan(tmp_path)
    assert result["ok"] is False
    assert result["available"] is False
    assert "probe failed" in result["error"]


def test_probe_vulkan_parses_telemetry(tmp_path: Path, monkeypatch) -> None:
    _exe(tmp_path, "vulkan_probe")
    stdout = (
        "Primary Accelerator Selected: NVIDIA RTX 2050\n"
        "Dedicated VRAM: 4096 MB\n"
        "Physical GPUs Detected: 1\n"
        "Zero-RAM VRAM Offload Invariant: PASS\n"
    )
    fake_subprocess = types.SimpleNamespace(
        run=lambda *a, **k: types.SimpleNamespace(
            stdout=stdout, stderr="", returncode=0
        ),
        TimeoutExpired=subprocess.TimeoutExpired,
    )
    monkeypatch.setattr(vulkan_engine, "subprocess", fake_subprocess)
    result = vulkan_engine.probe_vulkan(tmp_path)
    assert result["ok"] is True
    assert result["primary_gpu"] == "NVIDIA RTX 2050"
    assert result["vram_mb"] == 4096
    assert result["zero_ram_offload_pass"] is True


def test_probe_bitnet_timeout_is_guarded(tmp_path: Path, monkeypatch) -> None:
    _exe(tmp_path, "bitnet_kernel")
    fake_subprocess = types.SimpleNamespace(
        run=_raise_timeout, TimeoutExpired=subprocess.TimeoutExpired
    )
    monkeypatch.setattr(vulkan_engine, "subprocess", fake_subprocess)
    result = vulkan_engine.probe_bitnet_cpp(tmp_path)
    assert result["ok"] is False
    assert "probe failed" in result["error"]


# ---------------------------------------------------------------------------
# Mojo dispatch routing: native -> WSL2 -> BitNet C++ -> Python fallback
# ---------------------------------------------------------------------------

def test_mojo_route_native_when_mojo_present(tmp_path: Path, monkeypatch) -> None:
    mod = _load_script("mojo_dispatch_test_native", "scripts/mojo_linux_dispatch.py")
    monkeypatch.setattr(
        mod.shutil, "which", lambda name: "/usr/bin/mojo" if name == "mojo" else None
    )
    report = mod.probe_mojo_targets(tmp_path)
    assert report["active_route"] == "NATIVE_MOJO"
    assert report["native_mojo"] is True


def test_mojo_route_bitnet_fallback_without_mojo(tmp_path: Path, monkeypatch) -> None:
    mod = _load_script("mojo_dispatch_test_bitnet", "scripts/mojo_linux_dispatch.py")
    monkeypatch.setattr(mod.shutil, "which", lambda _name: None)
    (tmp_path / "bin").mkdir(parents=True)
    (tmp_path / "bin" / "bitnet_kernel.exe").write_bytes(b"")
    report = mod.probe_mojo_targets(tmp_path)
    assert report["active_route"] == "BITNET_CPP_FALLBACK"
    assert report["wsl2_available"] is False


def test_mojo_route_python_fallback_last_resort(tmp_path: Path, monkeypatch) -> None:
    mod = _load_script("mojo_dispatch_test_python", "scripts/mojo_linux_dispatch.py")
    monkeypatch.setattr(mod.shutil, "which", lambda _name: None)
    report = mod.probe_mojo_targets(tmp_path)
    assert report["active_route"] == "PYTHON_FALLBACK"


# ---------------------------------------------------------------------------
# Native-pentad gate verdict mapping (cargo + Lukas diag), subprocess faked
# ---------------------------------------------------------------------------

def _gate_module(tmp_path: Path, monkeypatch, *, cargo_rc: int):
    mod = _load_script(
        "verify_stability_test", "scripts/verify_continuous_stability.py"
    )
    lukas = tmp_path / "04_KINETIC" / "lukas-node-diag" / "lukas-node-diag.exe"
    lukas.parent.mkdir(parents=True)
    lukas.write_bytes(b"")
    monkeypatch.setattr(mod, "REPO_ROOT", tmp_path)

    def fake_run(cmd, **_kwargs):
        if Path(str(cmd[0])).name.lower() in ("cargo", "cargo.exe"):
            return subprocess.CompletedProcess(cmd, cargo_rc, stdout="", stderr="")
        payload = json.dumps({"sha256": "abc123", "elapsed_ms": 1.5})
        return subprocess.CompletedProcess(cmd, 0, stdout=payload, stderr="")

    monkeypatch.setattr(mod.subprocess, "run", fake_run)
    return mod


def test_lang_gate_ok_when_cargo_and_lukas_pass(tmp_path: Path, monkeypatch) -> None:
    mod = _gate_module(tmp_path, monkeypatch, cargo_rc=0)
    verdict = mod.gate_native_pentad_and_lukas()
    assert verdict["native_pentad_gate"] is True
    assert verdict["lukas_cpp_diag_ok"] is True
    assert verdict["ok"] is True


def test_lang_gate_fails_when_cargo_gate_fails(tmp_path: Path, monkeypatch) -> None:
    mod = _gate_module(tmp_path, monkeypatch, cargo_rc=1)
    verdict = mod.gate_native_pentad_and_lukas()
    assert verdict["native_pentad_gate"] is False
    assert verdict["ok"] is False


# ---------------------------------------------------------------------------
# VPS Hub Link: live probe, topology reconcile, tunnel fallback, gating
# ---------------------------------------------------------------------------

def _fake_vps_status(state: str) -> dict:
    return {
        "status": "ONLINE" if state == "ONLINE" else "DEGRADED",
        "public_ip": "162.35.107.134",
        "tailscale_ip": "100.110.180.18",
        "services": {
            "ssh": {"state": state},
            "bifrost_gateway": {"state": state},
            "mesh_bridge": {"state": state},
        },
    }


def _patch_link_probes(monkeypatch, *, reachable: bool, service_state: str = "ONLINE") -> None:
    from control_plane.dispatch.vps_fabric_toggle import DynamicTopologyManager

    monkeypatch.setattr(
        boot_sequence,
        "write_vps_hermes_prime_status",
        lambda root=None, probe_live=False: _fake_vps_status(service_state),
    )
    monkeypatch.setattr(
        DynamicTopologyManager,
        "check_vps_reachability",
        lambda self, **_k: {
            "reachable": reachable,
            "connected_endpoint": "100.110.180.18:3001" if reachable else None,
            "latencies_ms": {},
            "timestamp": "test",
        },
    )


def _fabric_state(home: Path) -> dict:
    path = home / "03_VAULT" / "runtime_state" / "vps_fabric_toggle_state.json"
    return json.loads(path.read_text(encoding="utf-8"))


def test_boot_vps_hub_link_defaults_to_live_probe() -> None:
    import inspect

    params = inspect.signature(boot_sequence.boot_vps_hub_link).parameters
    assert params["probe_live"].default is True
    assert params["allow_ssh_fallback"].default is False
    assert "vps hub" in boot_sequence._SERIAL_PHASE_HINTS
    assert "vps hub" in boot_sequence._OFFLINE_SKIP_TOKENS


def test_boot_vps_hub_link_reachable_restores_vps_forefront(tmp_path, monkeypatch) -> None:
    from control_plane.dispatch.vps_fabric_toggle import DynamicTopologyManager

    _patch_link_probes(monkeypatch, reachable=True)
    state_file = tmp_path / "03_VAULT" / "runtime_state" / "vps_fabric_toggle_state.json"
    DynamicTopologyManager(state_file=state_file).trigger_local_fallback("seed")

    ok, msg = boot_sequence.boot_vps_hub_link(tmp_path)

    assert ok is True
    assert "mode=VPS_FOREFRONT" in msg
    assert "reachable=true" in msg
    assert "tunnel=tailscale-wireguard" in msg
    state = _fabric_state(tmp_path)
    assert state["local_fallback_engaged"] is False
    assert state["active_mode"] == "VPS_FOREFRONT"
    artifact = json.loads(
        (tmp_path / "03_VAULT" / "runtime_state" / "vps_link_latest.json").read_text(
            encoding="utf-8"
        )
    )
    assert artifact["mode"] == "VPS_FOREFRONT"
    assert artifact["reachable"] is True


def test_boot_vps_hub_link_unreachable_engages_local_fallback(tmp_path, monkeypatch) -> None:
    _patch_link_probes(monkeypatch, reachable=False, service_state="OFFLINE")

    ok, msg = boot_sequence.boot_vps_hub_link(tmp_path, allow_ssh_fallback=False)

    assert ok is True  # boot proceeds degraded, never halts on link loss
    assert "mode=LOCAL_FOREFRONT" in msg
    assert "reachable=false" in msg
    assert "tunnel=none" in msg
    assert _fabric_state(tmp_path)["local_fallback_engaged"] is True


def test_boot_vps_hub_link_ssh_fallback_when_mesh_down(tmp_path, monkeypatch) -> None:
    _patch_link_probes(monkeypatch, reachable=False, service_state="ONLINE")
    monkeypatch.setattr(boot_sequence, "_probe_ssh_fallback", lambda _ip: True)

    ok, msg = boot_sequence.boot_vps_hub_link(tmp_path, allow_ssh_fallback=True)

    assert ok is True
    assert "tunnel=ssh-fallback" in msg


def test_probe_ssh_fallback_uses_batchmode(monkeypatch) -> None:
    seen: dict = {}

    def fake_run(cmd, **_kwargs):
        seen["cmd"] = cmd
        return types.SimpleNamespace(returncode=0)

    monkeypatch.setattr(boot_sequence.subprocess, "run", fake_run)
    assert boot_sequence._probe_ssh_fallback("162.35.107.134") is True
    assert "BatchMode=yes" in seen["cmd"]
    assert seen["cmd"][-2:] == ["root@162.35.107.134", "true"]

    monkeypatch.setattr(
        boot_sequence.subprocess,
        "run",
        lambda *a, **k: types.SimpleNamespace(returncode=255),
    )
    assert boot_sequence._probe_ssh_fallback("162.35.107.134") is False


def _home_with_hud(tmp_path: Path) -> Path:
    hud_dir = tmp_path / "03_VAULT" / "training" / "configs"
    hud_dir.mkdir(parents=True)
    (hud_dir / "hud.py").write_text(
        "def _boot_cliproxy():\n    return True, 'stub cliproxy'\n"
        "def _boot_defense_grid():\n    return True, 'stub defense'\n"
        "def _boot_kinetic_edge():\n    return True, 'stub kinetic'\n",
        encoding="utf-8",
    )
    return tmp_path


def _stub_all_phases(monkeypatch, overrides: dict | None = None) -> None:
    for name in _PHASE_STUB_NAMES:
        monkeypatch.setattr(boot_sequence, name, _ok, raising=False)
    for name, fn in (overrides or {}).items():
        monkeypatch.setattr(boot_sequence, name, fn, raising=False)


def test_run_boot_defers_local_cognition_when_vps_forefront(tmp_path, monkeypatch) -> None:
    _home_with_hud(tmp_path)
    _stub_all_phases(
        monkeypatch,
        {
            "boot_vps_hub_link": lambda *_a, **_k: (
                True,
                "VPS Hub LINK ONLINE mode=VPS_FOREFRONT forefront=vps_hub_kvm563 "
                "tunnel=tailscale-wireguard reachable=true action=HEARTBEAT_NOMINAL",
            ),
        },
    )
    monkeypatch.delenv("AWAKEN_SKIP", raising=False)

    results = boot_sequence.run_boot(tmp_path, quick=True, profile="full", offline=False)

    assert results["Cloud Brain   (RPC)"]["msg"].startswith("deferred:")
    assert results["Cloud Brain   (RPC)"]["ok"] is True
    assert results["Codex Integration"]["msg"] == "stub ok"
    assert results["_summary"]["status"] == "GREEN"


def test_run_boot_allows_local_cognition_on_local_fallback(tmp_path, monkeypatch) -> None:
    _home_with_hud(tmp_path)
    _stub_all_phases(
        monkeypatch,
        {
            "boot_vps_hub_link": lambda *_a, **_k: (
                True,
                "VPS Hub LINK DEGRADED mode=LOCAL_FOREFRONT forefront=cybertronia "
                "tunnel=none reachable=false; local cognition fallback engaged",
            ),
        },
    )
    monkeypatch.delenv("AWAKEN_SKIP", raising=False)

    results = boot_sequence.run_boot(tmp_path, quick=True, profile="full", offline=False)

    assert results["Cloud Brain   (RPC)"]["ok"] is True
    assert results["Cloud Brain   (RPC)"]["msg"] == "stub ok"
    assert results["_summary"]["status"] == "GREEN"


def test_boot_vps_fabric_watchdog_opt_in(monkeypatch, tmp_path) -> None:
    monkeypatch.delenv("CAMELOT_VPS_WATCHDOG", raising=False)
    ok, msg = boot_sequence.boot_vps_fabric_watchdog(tmp_path)
    assert ok is True and "opt-in disabled" in msg

    monkeypatch.setenv("CAMELOT_VPS_WATCHDOG", "1")
    seen: dict = {}

    def fake_spawn(cmd, **kwargs):
        seen["cmd"] = cmd
        seen["kwargs"] = kwargs
        return types.SimpleNamespace(pid=777)

    monkeypatch.setattr(boot_sequence, "_spawn_persistent_daemon", fake_spawn)
    ok, msg = boot_sequence.boot_vps_fabric_watchdog(tmp_path)
    assert ok is True and "PID=777" in msg
    assert "--watch" in seen["cmd"]


# ---------------------------------------------------------------------------
# Quick-boot cache reuse: symbiotic sweep and graft freshness probe
# ---------------------------------------------------------------------------


def _symbiotic_artifact(root: Path, payload: dict, *, age_s: float = 0.0) -> Path:
    path = root / "03_VAULT" / "runtime_state" / "symbiotic_maintenance_latest.json"
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(payload), encoding="utf-8")
    if age_s:
        stamp = time.time() - age_s
        os.utime(path, (stamp, stamp))
    return path


def test_symbiotic_quick_boot_reuses_fresh_artifact(tmp_path: Path, monkeypatch) -> None:
    from control_plane.infra import symbiotic_maintenance as sm

    monkeypatch.delenv("CAMELOT_SYMBIOTIC_DISABLE", raising=False)
    monkeypatch.delenv("CAMELOT_SYMBIOTIC_FORCE", raising=False)
    monkeypatch.setenv("CAMELOT_SYMBIOTIC_MIN_INTERVAL_S", "900")
    _symbiotic_artifact(tmp_path, {"status": "OK", "duration_ms": 7052})

    ok, msg = sm.boot_symbiotic_maintenance(tmp_path, quick=True)

    assert ok is True
    assert "cached" in msg


def test_symbiotic_cache_ignores_stale_or_error_artifact(tmp_path: Path) -> None:
    from control_plane.infra import symbiotic_maintenance as sm

    _symbiotic_artifact(tmp_path, {"status": "OK"}, age_s=5000)
    assert sm._recent_symbiotic_result(tmp_path, max_age_s=900) is None

    _symbiotic_artifact(tmp_path, {"status": "ERROR"})
    assert sm._recent_symbiotic_result(tmp_path, max_age_s=999_999) is None


def test_graft_cheap_staleness_compares_graph_age_to_commit_age(
    tmp_path: Path, monkeypatch
) -> None:
    manifest = tmp_path / "graft" / "manifest.json"
    manifest.parent.mkdir(parents=True)
    manifest.write_text("{}", encoding="utf-8")
    now = time.time()
    commit_age = {"s": 7200}

    def fake_run(cmd, **kwargs):
        return subprocess.CompletedProcess(
            cmd, 0, stdout=str(int(now - commit_age["s"])), stderr=""
        )

    monkeypatch.setattr(boot_sequence.subprocess, "run", fake_run)

    # Graph built now, newest commit 2h old -> graph is ahead, in sync.
    ok, msg = boot_sequence._graft_staleness(tmp_path)
    assert ok is True and "in sync" in msg

    # Graph built 2h ago and a commit landed 60s ago -> graph is behind, stale.
    stale = now - 7200
    os.utime(manifest, (stale, stale))
    commit_age["s"] = 60
    ok, msg = boot_sequence._graft_staleness(tmp_path)
    assert ok is False and "stale" in msg


def test_boot_graft_graph_defaults_to_cheap_probe(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.delenv("CAMELOT_GRAFT_CHECK_TIMEOUT", raising=False)
    monkeypatch.setattr(
        boot_sequence.shutil, "which", lambda name: "graft" if name == "graft" else None
    )

    ok, msg = boot_sequence.boot_graft_graph(tmp_path)

    assert ok is True
    assert "cheap" in msg
