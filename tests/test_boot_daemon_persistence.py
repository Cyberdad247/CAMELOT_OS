# SPDX-License-Identifier: MIT
"""Unit tests for P0 Windows Job-Object-proof daemon persistence."""

from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

from control_plane.infra import boot_sequence, daemon_trampoline


def test_daemon_trampoline_spawns_unlinks_spec_and_injects_token(tmp_path: Path, monkeypatch) -> None:
    fake_home = tmp_path / "userhome"
    token_file = fake_home / ".camelot" / "bifrost.token"
    token_file.parent.mkdir(parents=True)
    token_file.write_text("demo-bifrost-token-value\n", encoding="utf-8")
    monkeypatch.setattr(daemon_trampoline.Path, "home", classmethod(lambda cls: fake_home))

    spec_path = tmp_path / "spec.json"
    result_path = tmp_path / "pid.json"
    out_log = tmp_path / "out.log"
    err_log = tmp_path / "err.log"

    captured: dict = {}

    class FakeProc:
        pid = 5150

    def fake_popen(cmd, **kwargs):
        captured["cmd"] = cmd
        captured["cwd"] = kwargs["cwd"]
        captured["env"] = kwargs["env"]
        captured["stdin"] = kwargs["stdin"]
        return FakeProc()

    monkeypatch.setattr(daemon_trampoline.subprocess, "Popen", fake_popen)

    spec_path.write_text(
        json.dumps(
            {
                "cmd": [sys.executable, "-c", "pass"],
                "cwd": str(tmp_path),
                "env_overrides": {"CUSTOM_VAR": "1"},
                "env_unset": [],
                "inject_bifrost_token": True,
                "stdout_log": str(out_log),
                "stderr_log": str(err_log),
                "pid_result_path": str(result_path),
            }
        ),
        encoding="utf-8",
    )

    rc = daemon_trampoline.run_trampoline(spec_path)

    assert rc == 0
    assert not spec_path.exists()
    assert json.loads(result_path.read_text(encoding="utf-8")) == {"pid": 5150}
    assert captured["env"]["CUSTOM_VAR"] == "1"
    assert captured["env"]["CAMELOT_GATEWAY_TOKEN"] == "demo-bifrost-token-value"
    assert captured["stdin"] == subprocess.DEVNULL


def test_wmi_spawn_strips_secrets_and_reads_trampoline_pid(tmp_path: Path, monkeypatch) -> None:
    captured_specs: list[dict] = []

    class FakeCompleted:
        returncode = 0
        stdout = "0\n"
        stderr = ""

    def fake_run(cmd, **kwargs):
        cmdline = kwargs["env"]["CAMELOT_WMI_CMDLINE"]
        # Extract spec_path (last arg in cmdline)
        spec_file = Path(cmdline.split()[-1].strip('"'))
        spec_data = json.loads(spec_file.read_text(encoding="utf-8"))
        captured_specs.append(spec_data)
        Path(spec_data["pid_result_path"]).write_text(
            json.dumps({"pid": 7777}), encoding="utf-8"
        )
        return FakeCompleted()

    monkeypatch.setattr(boot_sequence.subprocess, "run", fake_run)

    proc = boot_sequence._wmi_spawn_via_trampoline(
        ["demo.exe", "--serve"],
        cwd=str(tmp_path),
        env={
            "CAMELOT_GATEWAY_TOKEN": "super-secret-bifrost",
            "OPENAI_API_KEY": "sk-never-write-me",
            "BIFROST_BIND_ADDR": "127.0.0.1:8001",
        },
        stdout_log=tmp_path / "demo.out.log",
        stderr_log=tmp_path / "demo.err.log",
        home=tmp_path,
    )

    assert proc is not None
    assert proc.pid == 7777
    assert len(captured_specs) == 1
    spec = captured_specs[0]
    assert spec["inject_bifrost_token"] is True
    assert spec["env_overrides"] == {"BIFROST_BIND_ADDR": "127.0.0.1:8001"}
    assert "CAMELOT_GATEWAY_TOKEN" not in spec["env_overrides"]
    assert "OPENAI_API_KEY" not in spec["env_overrides"]


def test_spawn_persistent_daemon_falls_back_when_wmi_disabled(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("CAMELOT_DISABLE_WMI_DETACH", "1")
    called = {"popen": False, "wmi": False}

    class FakeProc:
        pid = 9001

    def fake_wmi(*args, **kwargs):
        called["wmi"] = True
        return None

    def fake_popen(cmd, **kwargs):
        called["popen"] = True
        return FakeProc()

    monkeypatch.setattr(boot_sequence, "_wmi_spawn_via_trampoline", fake_wmi)
    monkeypatch.setattr(boot_sequence.subprocess, "Popen", fake_popen)

    proc = boot_sequence._spawn_persistent_daemon(
        ["demo.exe"], cwd=str(tmp_path), home=tmp_path
    )

    assert proc.pid == 9001
    assert called["popen"] is True
    assert called["wmi"] is False


def test_awaken_exit_code_treats_optional_failures_as_nonfatal() -> None:
    import importlib.util

    awaken_path = Path(__file__).resolve().parent.parent / "bin" / "awaken.py"
    spec = importlib.util.spec_from_file_location("awaken_mod_test", awaken_path)
    assert spec and spec.loader
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)

    green_with_optional_warn = {
        "CLIProxyAPI   :8080": {"ok": True, "msg": "live", "ms": 10},
        "Clawdbot  :18789": {"ok": False, "msg": "dark", "ms": 10},
        "_summary": {"status": "GREEN", "required_ok": 4, "required_total": 4},
    }
    assert mod._boot_exit_code(green_with_optional_warn) == 0

    red_required = {
        "CLIProxyAPI   :8080": {"ok": False, "msg": "down", "ms": 10},
        "_summary": {"status": "DEGRADED", "required_ok": 3, "required_total": 4},
    }
    assert mod._boot_exit_code(red_required) == 1


def test_boot_graft_graph_kills_on_timeout(tmp_path: Path, monkeypatch) -> None:
    monkeypatch.setenv("CAMELOT_GRAFT_CHECK_TIMEOUT", "5")
    monkeypatch.setattr(boot_sequence.shutil, "which", lambda name: "graft.exe" if name == "graft" else None)

    killed = {"called": False}

    class HangingProc:
        pid = 12345

        def wait(self, timeout=None):
            raise subprocess.TimeoutExpired(cmd=["graft", "check"], timeout=timeout)

        def kill(self):
            killed["called"] = True

    monkeypatch.setattr(boot_sequence.subprocess, "Popen", lambda *a, **kw: HangingProc())

    def fake_run(cmd, **kw):
        if cmd and cmd[0] == "taskkill":
            killed["called"] = True
        return subprocess.CompletedProcess(cmd, 0)

    monkeypatch.setattr(boot_sequence.subprocess, "run", fake_run)

    ok, msg = boot_sequence.boot_graft_graph(tmp_path)
    assert ok is True
    assert "timed out after 5s" in msg
    assert killed["called"] is True


def test_hermes_omniroute_accepts_remote_vps_when_local_cli_absent(tmp_path: Path) -> None:
    config_dir = tmp_path / "03_VAULT" / "training" / "configs" / "config"
    config_dir.mkdir(parents=True)
    (config_dir / "omniroute.json").write_text(
        json.dumps(
            {
                "engines": {
                    "qwen2.5:3b": {"status": "active", "provider": "local", "tier": "free"},
                },
                "routing_matrix": {"strategy": "cost-optimized"},
            }
        ),
        encoding="utf-8",
    )
    runtime_dir = tmp_path / "03_VAULT" / "runtime_state"
    runtime_dir.mkdir(parents=True)
    (runtime_dir / "vps_hermes_prime_latest.json").write_text(
        json.dumps({"status": "CONFIGURED", "node": "HERMES_PRIME"}),
        encoding="utf-8",
    )

    ok, detail = boot_sequence.boot_hermes_omniroute_orchestrator(tmp_path)
    assert ok is True
    assert "Hermes orchestrator assigned" in detail
    artifact = json.loads((runtime_dir / "hermes_omniroute_orchestrator_latest.json").read_text(encoding="utf-8"))
    assert artifact["hermes_terminal"]["cli_present"] is False
    assert artifact["hermes_terminal"]["remote_vps_configured"] is True
