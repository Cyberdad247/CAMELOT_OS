# SPDX-License-Identifier: MIT
"""Unit tests for Excalibur Command Center //BOOT integration (S26 Ultra access)."""

from __future__ import annotations

from pathlib import Path

from control_plane.infra import boot_sequence


def test_boot_excalibur_command_center_already_running(monkeypatch, tmp_path: Path) -> None:
    monkeypatch.setenv("EXCALIBUR_CMD_PORT", "3010")
    monkeypatch.setattr(boot_sequence, "_probe_port", lambda host, port: True)
    monkeypatch.setattr(boot_sequence, "_detect_tailscale_ipv4", lambda default_ip="100.118.224.52": "100.118.224.52")
    monkeypatch.setattr(boot_sequence, "_ensure_tailscale_https_serve", lambda port: f"https://cybertronia.tailcd0c29.ts.net:{port}")

    ok, msg = boot_sequence.boot_excalibur_command_center(tmp_path)
    assert ok is True
    assert ":3010" in msg
    assert "https://cybertronia.tailcd0c29.ts.net:3010" in msg


def test_boot_excalibur_command_center_missing_bundle(monkeypatch, tmp_path: Path) -> None:
    monkeypatch.setenv("EXCALIBUR_CMD_PORT", "3010")
    monkeypatch.setattr(boot_sequence, "_probe_port", lambda host, port: False)
    monkeypatch.setattr(boot_sequence, "_detect_tailscale_ipv4", lambda default_ip="100.118.224.52": "100.118.224.52")

    ok, msg = boot_sequence.boot_excalibur_command_center(tmp_path)
    assert ok is False
    assert "dist/server.cjs not found" in msg


def test_boot_excalibur_command_center_spawns_and_probes(monkeypatch, tmp_path: Path) -> None:
    bundle = tmp_path / "apps" / "excalibur-cmd-1" / "dist" / "server.cjs"
    bundle.parent.mkdir(parents=True)
    bundle.write_text("// stub", encoding="utf-8")

    monkeypatch.setenv("EXCALIBUR_CMD_PORT", "3010")
    monkeypatch.setattr(boot_sequence, "_detect_tailscale_ipv4", lambda default_ip="100.118.224.52": "100.118.224.52")
    monkeypatch.setattr(boot_sequence, "_ensure_tailscale_https_serve", lambda port: None)
    monkeypatch.setattr(boot_sequence.shutil, "which", lambda name: "node")

    probe_calls = {"n": 0}

    def fake_probe(host: str, port: int) -> bool:
        probe_calls["n"] += 1
        return probe_calls["n"] >= 2

    class FakeProc:
        pid = 42424
        returncode = None

        def poll(self):
            return None

    captured: dict = {}

    def fake_popen(cmd, **kwargs):
        captured["cmd"] = cmd
        captured["kwargs"] = kwargs
        return FakeProc()

    monkeypatch.setattr(boot_sequence, "_probe_port", fake_probe)
    monkeypatch.setattr(boot_sequence.subprocess, "Popen", fake_popen)
    monkeypatch.setattr(boot_sequence.time, "sleep", lambda _: None)

    ok, msg = boot_sequence.boot_excalibur_command_center(tmp_path)
    assert ok is True
    assert "PID 42424" in msg
    assert "http://100.118.224.52:3010" in msg
    assert captured["kwargs"]["env"]["NODE_ENV"] == "production"
    assert captured["kwargs"]["env"]["EXCALIBUR_CMD_PORT"] == "3010"
