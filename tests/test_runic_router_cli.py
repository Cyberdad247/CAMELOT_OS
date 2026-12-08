# SPDX-License-Identifier: MIT
"""Regression tests for control_plane.runes.router_cli._cli_main()."""

from __future__ import annotations

import json
import sys
from types import SimpleNamespace

import pytest

from control_plane.runes import router_cli, runic_router


def _make_result(
    rune: str = "//STATUS",
    knight: str = "SIR_GAWAIN",
    directive: str = "STATUS_CHECK",
    mode: str = "DIRECT",
    task_id: str = "test-task-001",
    queued: bool = False,
    metadata: dict | None = None,
) -> SimpleNamespace:
    return SimpleNamespace(
        rune=rune,
        knight=knight,
        directive=directive,
        mode=mode,
        task_id=task_id,
        queued=queued,
        metadata=metadata if metadata is not None else {},
    )


def test_cli_list_prints_runic_commands_and_omega_runes(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.setattr(
        runic_router,
        "list_runes",
        lambda: {
            "runic_commands": ["//STATUS", "//FORGE"],
            "omega_runes": ["Omega_SYNC", "Omega_THINK"],
        },
    )
    monkeypatch.setattr(sys, "argv", ["router_cli", "--list"])

    router_cli._cli_main()

    out = capsys.readouterr().out
    assert "=== Runic Commands ===" in out
    assert "//STATUS" in out
    assert "=== Omega Runes ===" in out
    assert "Omega_SYNC" in out


def test_cli_detect_outputs_valid_json_with_rune_and_knight(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    captured: dict[str, str] = {}

    def fake_detect_and_route(text: str) -> SimpleNamespace:
        captured["text"] = text
        return _make_result(rune="//STATUS", knight="SIR_GAWAIN", directive="STATUS")

    monkeypatch.setattr(runic_router, "detect_and_route", fake_detect_and_route)
    monkeypatch.setattr(sys, "argv", ["router_cli", "--detect", "//STATUS"])

    router_cli._cli_main()

    assert captured["text"] == "//STATUS"
    payload = json.loads(capsys.readouterr().out)
    assert payload["rune"] == "//STATUS"
    assert payload["knight"] == "SIR_GAWAIN"
    assert payload["queued"] is False


def test_cli_detect_no_rune_exits_with_error(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.setattr(runic_router, "detect_and_route", lambda _text: None)
    monkeypatch.setattr(sys, "argv", ["router_cli", "--detect", "no rune here"])

    with pytest.raises(SystemExit) as exc_info:
        router_cli._cli_main()

    assert exc_info.value.code == 1
    payload = json.loads(capsys.readouterr().out)
    assert "error" in payload


def test_cli_rune_normalizes_and_outputs_valid_json(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    calls: list[tuple[str, str]] = []

    def fake_route_rune(rune: str, task: str = "") -> SimpleNamespace:
        calls.append((rune, task))
        return _make_result(
            rune=rune,
            knight="SIR_GAWAIN",
            directive=f"STATUS:{task}",
            metadata={"source": "test"},
        )

    monkeypatch.setattr(runic_router, "route_rune", fake_route_rune)
    monkeypatch.setattr(sys, "argv", ["router_cli", "--rune", "STATUS", "--task", "smoke"])

    router_cli._cli_main()

    assert calls == [(runic_router.normalize_rune("//STATUS"), "smoke")]
    payload = json.loads(capsys.readouterr().out)
    assert payload["rune"] == runic_router.normalize_rune("//STATUS")
    assert payload["knight"] == "SIR_GAWAIN"
    assert payload["directive"] == "STATUS:smoke"
    assert payload["metadata"] == {"source": "test"}


def test_cli_purge_stubs_without_emergency_env_exits_1_with_json_error(
    monkeypatch: pytest.MonkeyPatch,
    capsys: pytest.CaptureFixture[str],
) -> None:
    monkeypatch.delenv("CAMELOT_OPS_EMERGENCY", raising=False)
    monkeypatch.setattr(sys, "argv", ["router_cli", "--purge_stubs"])

    with pytest.raises(SystemExit) as exc_info:
        router_cli._cli_main()

    assert exc_info.value.code == 1
    payload = json.loads(capsys.readouterr().out)
    assert "error" in payload
    assert "CAMELOT_OPS_EMERGENCY=1" in payload["error"]
