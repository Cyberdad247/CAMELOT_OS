# SPDX-License-Identifier: MIT

import base64
import json

import pytest
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey

from control_plane.dispatch.edge_protocol import canonical_envelope_bytes
from control_plane.dispatch.vps_mobile_mesh_bridge import (
    _resolve_bootstrap_file,
    edge_request_authorized,
    is_mesh_request_authorized,
    is_tailnet_bind_host,
)


def test_mesh_bridge_rejects_missing_or_wrong_token(monkeypatch):
    monkeypatch.setenv("MESH_BRIDGE_TOKEN", "fixture-mesh-token")

    assert is_mesh_request_authorized({}) is False
    assert is_mesh_request_authorized({"x-camelot-token": "wrong"}) is False
    assert is_mesh_request_authorized({"x-camelot-token": "fixture-mesh-token"}) is True


def test_mesh_bridge_rejects_blank_environment_tokens(monkeypatch):
    for token in ("", " ", "\t"):
        monkeypatch.setenv("MESH_BRIDGE_TOKEN", token)
        assert is_mesh_request_authorized({"x-camelot-token": token}) is False

    monkeypatch.delenv("MESH_BRIDGE_TOKEN", raising=False)
    assert is_mesh_request_authorized({"x-camelot-token": "any-token"}) is False


def test_per_node_tokens_are_accepted_alongside_the_shared_token(monkeypatch):
    """`MESH_BRIDGE_NODE_TOKENS` lets one node be rotated without moving every caller."""
    monkeypatch.setenv("MESH_BRIDGE_TOKEN", "shared-token")
    monkeypatch.setenv("MESH_BRIDGE_NODE_TOKENS", "cybertronia=node-secret, ,broken,=x")

    assert is_mesh_request_authorized({"x-camelot-token": "node-secret"}) is True
    assert is_mesh_request_authorized({"x-camelot-token": "shared-token"}) is True
    assert is_mesh_request_authorized({"x-camelot-token": "node-secre"}) is False
    assert is_mesh_request_authorized({"x-camelot-token": ""}) is False


def test_malformed_node_token_entries_do_not_grant_a_blank_token(monkeypatch):
    monkeypatch.delenv("MESH_BRIDGE_TOKEN", raising=False)
    monkeypatch.setenv("MESH_BRIDGE_NODE_TOKENS", " , = ,cybertronia= ")

    assert is_mesh_request_authorized({"x-camelot-token": ""}) is False
    assert is_mesh_request_authorized({"x-camelot-token": " "}) is False


def test_a_non_ascii_token_header_is_rejected_not_raised(monkeypatch):
    """compare_digest raises TypeError on non-ASCII str; a header must not fault the route."""
    monkeypatch.setenv("MESH_BRIDGE_TOKEN", "shared-token")

    assert is_mesh_request_authorized({"x-camelot-token": "ключ"}) is False


def test_edge_endpoint_rejects_missing_signed_envelope(monkeypatch):
    monkeypatch.delenv("CAMELOT_EDGE_PUBLIC_KEYS_JSON", raising=False)

    assert edge_request_authorized({}, now=1_700_000_000).reason == "missing-edge-envelope"


def test_edge_endpoint_accepts_signed_envelope_without_mesh_token(monkeypatch):
    now = 1_700_000_000
    device_id = "motorola-moto-g-power-5g---2024"
    private_key = Ed25519PrivateKey.generate()
    public_key = private_key.public_key().public_bytes(
        serialization.Encoding.Raw, serialization.PublicFormat.Raw
    )
    monkeypatch.setenv(
        "CAMELOT_EDGE_PUBLIC_KEYS_JSON",
        json.dumps({device_id: base64.b64encode(public_key).decode("ascii")}),
    )
    envelope = {
        "device_id": device_id,
        "action": "refresh_snapshot",
        "payload": {},
        "issued_at": now - 1,
        "expires_at": now + 60,
        "nonce": "fixture-nonce",
    }
    envelope["signature"] = base64.b64encode(private_key.sign(canonical_envelope_bytes(envelope))).decode("ascii")
    headers = {
        "x-camelot-edge-envelope": base64.b64encode(json.dumps(envelope).encode("utf-8")).decode("ascii")
    }

    assert edge_request_authorized(headers, now=now).ok


def test_edge_listener_only_accepts_tailnet_bind_hosts():
    assert is_tailnet_bind_host("100.110.180.18")
    assert not is_tailnet_bind_host("0.0.0.0")
    assert not is_tailnet_bind_host("162.35.107.134")


def _stage_symlinked_state(tmp_path, monkeypatch):
    """Mirror the Hub layout: mutable state outside the release, symlinked in."""
    home = tmp_path / "release"
    state = tmp_path / "state"
    payload_dir = state / "runtime_state"
    payload_dir.mkdir(parents=True)
    (home / "03_VAULT").mkdir(parents=True)
    payload = payload_dir / "vps_hub_mesh_topology.json"
    payload.write_text('{"topology_id": "LIVE"}', encoding="utf-8")
    try:
        (home / "03_VAULT" / "runtime_state").symlink_to(payload_dir, target_is_directory=True)
    except (OSError, NotImplementedError):
        pytest.skip("symlink creation unavailable on this host")
    monkeypatch.delenv("CAMELOT_STATE", raising=False)
    return home, state, payload


def test_bootstrap_file_serves_the_symlinked_state_root(tmp_path, monkeypatch):
    """`deploy-hub.sh` symlinks 03_VAULT/runtime_state into /opt/camelot-state.

    Regression: containment was checked against the resolved release root alone, so
    16 of the Hub's own 17 manifest files 403'd and a Cybertronia delta could never
    be pulled. The target resolves outside the release by design.
    """
    home, _, payload = _stage_symlinked_state(tmp_path, monkeypatch)
    rel = "03_VAULT/runtime_state/vps_hub_mesh_topology.json"
    manifest = {"files": {rel: {"sha256": "0" * 64, "bytes": payload.stat().st_size}}}

    assert _resolve_bootstrap_file(home, rel, manifest) == payload.resolve()


def test_bootstrap_file_rejects_a_symlink_outside_the_declared_roots(tmp_path, monkeypatch):
    """Servable only from a declared root — a symlink to anywhere else stays closed."""
    home, state, _ = _stage_symlinked_state(tmp_path, monkeypatch)
    elsewhere = tmp_path / "elsewhere"
    elsewhere.mkdir()
    (elsewhere / "secret.json").write_text('{"x": 1}', encoding="utf-8")
    (home / "03_VAULT" / "escaped").symlink_to(elsewhere, target_is_directory=True)
    monkeypatch.setenv("CAMELOT_STATE", str(state))
    manifest = {"files": {"03_VAULT/escaped/secret.json": {"sha256": "0" * 64}}}

    assert _resolve_bootstrap_file(home, "03_VAULT/escaped/secret.json", manifest) is None


def test_bootstrap_file_rejects_traversal_and_unlisted_paths(tmp_path, monkeypatch):
    home, _, _ = _stage_symlinked_state(tmp_path, monkeypatch)
    outside = tmp_path / "outside.txt"
    outside.write_text("nope", encoding="utf-8")
    permissive = {"files": {"../outside.txt": {"sha256": "0" * 64}, "03_VAULT/absent.json": {}}}

    assert _resolve_bootstrap_file(home, "../outside.txt", permissive) is None
    assert _resolve_bootstrap_file(home, "/etc/passwd", permissive) is None
    listed = {"files": {"03_VAULT/runtime_state/absent.json": {"sha256": "0" * 64}}}
    assert _resolve_bootstrap_file(home, "03_VAULT/runtime_state/absent.json", listed) is None
    assert _resolve_bootstrap_file(home, "03_VAULT/runtime_state/x.json", {"files": {}}) is None


def test_router_health_uses_socket_probe(tmp_path, monkeypatch):
    import socket
    from contextlib import nullcontext

    from control_plane.dispatch import vps_mobile_mesh_bridge as bridge

    runtime = tmp_path / "03_VAULT" / "runtime_state"
    runtime.mkdir(parents=True)
    (runtime / "bifrost_router_matrix.json").write_text(
        json.dumps({"routers": [{"id": "local", "name": "fixture", "port": 12345}]}), encoding="utf-8"
    )
    monkeypatch.setattr(bridge, "_hub_home", lambda: tmp_path)
    monkeypatch.setenv("MESH_BRIDGE_TOKEN", "unit-test-only-mesh")
    calls = []

    def connect(address, timeout):
        calls.append((address, timeout))
        return nullcontext()

    monkeypatch.setattr(socket, "create_connection", connect)
    handler = bridge.MeshBridgeHandler.__new__(bridge.MeshBridgeHandler)
    handler.path = "/api/v1/bifrost/routers"
    handler.headers = {"x-camelot-token": "unit-test-only-mesh"}
    responses = []
    handler._send_json = responses.append

    handler.do_GET()

    assert calls == [(("127.0.0.1", 12345), 0.4)]
    assert responses[0]["up_count"] == 1
