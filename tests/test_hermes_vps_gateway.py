# SPDX-License-Identifier: MIT
"""Regression guards for the Hermes VPS gateway.

Two properties are load-bearing:
1. A string directive is split and re-quoted before it reaches the remote shell.
2. The default transport is the tailnet with a non-root operator.
"""

from __future__ import annotations

import importlib
import shlex

import control_plane.infra.hermes_vps_gateway as gw


def test_string_directive_is_split_and_quoted(monkeypatch):
    captured: dict[str, list[str]] = {}

    class _Proc:
        returncode = 0
        stdout = "ok"
        stderr = ""

    def fake_run(cmd, **kwargs):  # noqa: ANN001, ARG001
        captured["cmd"] = cmd
        return _Proc()

    monkeypatch.setattr(gw.subprocess, "run", fake_run)

    gw.run_hermes_cli("config set model 'x; touch /tmp/pwned'")

    remote = captured["cmd"][-1]
    tokens = shlex.split(remote)
    assert tokens[:3] == ["/usr/local/bin/hermes", "config", "set"]
    # The metacharacters stay inside one argv token instead of becoming a command.
    assert tokens[-1] == "x; touch /tmp/pwned"


def test_defaults_prefer_tailnet_and_non_root(monkeypatch):
    monkeypatch.delenv("CAMELOT_VPS_HOST", raising=False)
    monkeypatch.delenv("CAMELOT_VPS_USER", raising=False)

    mod = importlib.reload(gw)

    assert mod.VPS_HOST == mod.VPS_TAILSCALE_IP
    assert mod.VPS_USER == "camelot"
