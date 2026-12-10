# SPDX-License-Identifier: MIT
"""Token resolution for the Tailscale Hub transport.

The ladder is: CAMELOT_HUB_TOKEN, then MESH_BRIDGE_TOKEN, then BIFROST_API_TOKEN,
then this node's credential file. Env stays first so a rotation can be exercised
without rewriting `~/.camelot/hub.token`.
"""

from __future__ import annotations

import pytest

from control_plane.infra import hub_transport

LADDER = ("CAMELOT_HUB_TOKEN", "MESH_BRIDGE_TOKEN", "BIFROST_API_TOKEN")


@pytest.fixture(autouse=True)
def _clean_environment(monkeypatch: pytest.MonkeyPatch) -> None:
    for name in LADDER:
        monkeypatch.delenv(name, raising=False)


def _node_file(tmp_path, token: str):
    path = tmp_path / "hub.token"
    path.write_text(token + "\n", encoding="ascii")
    return path


def test_the_node_credential_file_is_used_when_no_env_token_is_set(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(hub_transport, "_node_token_path", lambda: _node_file(tmp_path, "node-file-token"))

    assert hub_transport.auth_headers()["x-camelot-token"] == "node-file-token"


def test_an_environment_token_beats_the_node_file(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(hub_transport, "_node_token_path", lambda: _node_file(tmp_path, "node-file-token"))
    monkeypatch.setenv("MESH_BRIDGE_TOKEN", "env-token")

    assert hub_transport.auth_headers()["x-camelot-token"] == "env-token"


def test_a_missing_credential_sends_no_token_instead_of_failing(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(hub_transport, "_node_token_path", lambda: tmp_path / "absent.token")

    headers = hub_transport.auth_headers()

    assert "x-camelot-token" not in headers
    assert headers["Accept"] == "application/json"


def test_the_lease_id_rides_along_with_the_token(tmp_path, monkeypatch) -> None:
    monkeypatch.setattr(hub_transport, "_node_token_path", lambda: _node_file(tmp_path, "node-file-token"))
    monkeypatch.setenv("CAMELOT_LEASE_ID", "lease-0001")

    headers = hub_transport.auth_headers()

    assert headers["x-camelot-token"] == "node-file-token"
    assert headers["X-Camelot-Lease-ID"] == "lease-0001"
