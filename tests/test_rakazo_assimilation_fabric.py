"""
Tests for Rakazo Assimilation Fabric
====================================
Tests the newly assimilated security and governance primitives:
1. Deterministic RFC 8785 JCS serialization and effect idempotency governor.
2. Web SSRF Scythe egress filtering and cloud metadata defense.
3. Fine-grained Action Approval Matrix and one-shot lease enforcement.
"""

from __future__ import annotations

import pytest

from control_plane.security.effect_idempotency_governor import (
    EffectIdempotencyGovernor,
    ReplayStatus,
    compute_effect_digest,
    compute_tool_idempotency_key,
    stable_json_value,
)
from control_plane.security.web_ssrf_scythe import (
    SSRFSecurityViolation,
    WebSSRFValidator,
    assert_safe_web_url,
    is_ip_address_prohibited,
)
from control_plane.security.action_approval_matrix import (
    ActionApprovalMatrix,
    ActionApprovalStatus,
    ApprovalTier,
)


# ==============================================================================
# 1. Effect Idempotency & RFC 8785 Canonical JSON Tests
# ==============================================================================

def test_stable_json_value_key_sorting():
    obj1 = {"z": 100, "a": 1, "m": {"b": 2, "a": 1}}
    obj2 = {"a": 1, "m": {"a": 1, "b": 2}, "z": 100}
    assert stable_json_value(obj1) == stable_json_value(obj2)
    assert stable_json_value(obj1) == '{"a":1,"m":{"a":1,"b":2},"z":100}'


def test_stable_json_value_rejects_nan_and_inf():
    with pytest.raises(ValueError, match="finite numbers"):
        stable_json_value({"bad": float("nan")})

    with pytest.raises(ValueError, match="finite numbers"):
        stable_json_value({"bad": float("inf")})


def test_stable_json_value_circular_reference():
    d = {}
    d["self"] = d
    with pytest.raises(ValueError, match="Circular reference"):
        stable_json_value(d)


def test_effect_idempotency_governor_lifecycle():
    governor = EffectIdempotencyGovernor()
    run_id = "test-run-001"
    tool_name = "send_payout"
    args = {"recipient": "alice", "amount": 500}

    # 1. Initial registration
    status, key, cached = governor.register_execution_intent(run_id, tool_name, args)
    assert status == ReplayStatus.NEW_EXECUTION
    assert cached is None
    assert key.startswith("test-run-001:send_payout:")

    # 2. While in progress, duplicate attempt is quarantined
    status2, key2, cached2 = governor.register_execution_intent(run_id, tool_name, args)
    assert status2 == ReplayStatus.QUARANTINED

    # 3. Commit success
    governor.commit_result(key, {"tx_hash": "0xABC123", "status": "CONFIRMED"})

    # 4. Repeated identical call hits idempotency cache
    status3, key3, cached3 = governor.register_execution_intent(run_id, tool_name, args)
    assert status3 == ReplayStatus.IDEMPOTENT_HIT
    assert cached3 == {"tx_hash": "0xABC123", "status": "CONFIRMED"}


def test_effect_idempotency_monotonic_occurrences():
    governor = EffectIdempotencyGovernor()
    run_id = "test-run-002"
    tool_name = "poll_status"
    args = {"target": "cluster_a"}

    # Occurrence 0
    status0, key0, _ = governor.register_execution_intent(run_id, tool_name, args, occurrence=0)
    assert status0 == ReplayStatus.NEW_EXECUTION
    assert not key0.endswith(":1")
    governor.commit_result(key0, "ok")

    # Occurrence 1 (via explicit occurrence parameter for repeated poll)
    status1, key1, _ = governor.register_execution_intent(run_id, tool_name, args, occurrence=1)
    assert status1 == ReplayStatus.NEW_EXECUTION
    assert key1.endswith(":1")
    assert key0 != key1


# ==============================================================================
# 2. Web SSRF Scythe Tests
# ==============================================================================

def test_ssrf_prohibits_schemes():
    with pytest.raises(SSRFSecurityViolation, match="Only HTTP and HTTPS"):
        assert_safe_web_url("file:///etc/passwd")

    with pytest.raises(SSRFSecurityViolation, match="Only HTTP and HTTPS"):
        assert_safe_web_url("gopher://127.0.0.1:70")


def test_ssrf_prohibits_cloud_metadata():
    with pytest.raises(SSRFSecurityViolation, match="cloud metadata"):
        assert_safe_web_url("http://169.254.169.254/latest/meta-data/")

    with pytest.raises(SSRFSecurityViolation, match="cloud metadata"):
        assert_safe_web_url("http://metadata.google.internal/computeMetadata/v1/")


def test_ssrf_prohibits_private_and_loopback_ips():
    # Loopback
    prohibited, reason = is_ip_address_prohibited("127.0.0.1")
    assert prohibited is True
    assert "Loopback" in reason

    prohibited_v6, _ = is_ip_address_prohibited("::1")
    assert prohibited_v6 is True

    # RFC 1918 Private
    for ip in ["10.0.0.1", "172.16.5.4", "192.168.1.100"]:
        prohibited, reason = is_ip_address_prohibited(ip)
        assert prohibited is True
        assert "Private" in reason

    # Link-local
    prohibited, reason = is_ip_address_prohibited("169.254.1.1")
    assert prohibited is True
    assert "Link-local" in reason


def test_ssrf_tailscale_cgnat_policy():
    tailscale_ip = "100.118.224.52"  # Cybertronia IP

    # Default policy: prohibited without allow_tailnet=True
    prohibited_default, reason = is_ip_address_prohibited(tailscale_ip, allow_tailnet=False)
    assert prohibited_default is True
    assert "Tailscale prohibited without explicit policy" in reason

    # With allow_tailnet=True
    prohibited_allowed, reason2 = is_ip_address_prohibited(tailscale_ip, allow_tailnet=True)
    assert prohibited_allowed is False
    assert "Tailscale mesh address permitted" in reason2


def test_ssrf_port_restrictions():
    # By default, port 22 or 6333 are blocked
    with pytest.raises(SSRFSecurityViolation, match="Egress port 6333 is not in the allowed ports"):
        assert_safe_web_url("https://example.com:6333/api", allowed_ports=[80, 443])


def test_ssrf_safe_url_with_mock_resolver():
    # Resolver returns public IPs
    def mock_resolver(host):
        return ["93.184.216.34"]  # example.com public IPv4

    url, ips = assert_safe_web_url(
        "https://example.com/test",
        custom_resolver=mock_resolver,
    )
    assert url == "https://example.com/test"
    assert ips == ["93.184.216.34"]


def test_ssrf_dns_rebinding_defense():
    # If a malicious domain resolves to a private IP, it must be blocked
    def malicious_dns_resolver(host):
        return ["127.0.0.1"]

    with pytest.raises(SSRFSecurityViolation, match="prohibited address 127.0.0.1"):
        assert_safe_web_url(
            "https://attacker-rebind.internal/secret",
            custom_resolver=malicious_dns_resolver,
        )


# ==============================================================================
# 3. Action Approval Matrix Tests
# ==============================================================================

def test_action_approval_matrix_classification():
    matrix = ActionApprovalMatrix()
    assert matrix.classify_tool("read_file") == ApprovalTier.EXEMPT
    assert matrix.classify_tool("write_file") == ApprovalTier.AUDIT_ONLY
    assert matrix.classify_tool("live_telephony_dispatch") == ApprovalTier.EXPLICIT_APPROVAL_REQUIRED
    assert matrix.classify_tool("delete_bot") == ApprovalTier.EXPLICIT_APPROVAL_REQUIRED
    # Unknown tools fail closed
    assert matrix.classify_tool("some_unknown_action") == ApprovalTier.EXPLICIT_APPROVAL_REQUIRED


def test_action_approval_matrix_flow():
    matrix = ActionApprovalMatrix()
    run_id = "run-session-999"

    # 1. Exempt tool executes automatically
    status, digest, _ = matrix.evaluate_action_intent(run_id, "read_file", {"path": "README.md"})
    assert status == ActionApprovalStatus.AUTO_APPROVED

    # 2. Consequential tool requires explicit approval
    status2, digest2, _ = matrix.evaluate_action_intent(
        run_id, "live_telephony_dispatch", {"destination": "+15551234567"}
    )
    assert status2 == ActionApprovalStatus.PENDING_APPROVAL

    # 3. Operator issues grant binding to exact digest
    grant = matrix.issue_grant(run_id, "live_telephony_dispatch", digest2, granted_by="OPERATOR_VIZION")
    assert grant.consumed is False

    # 4. Now evaluation succeeds and consumes the one-shot lease
    status3, digest3, _ = matrix.evaluate_action_intent(
        run_id, "live_telephony_dispatch", {"destination": "+15551234567"}
    )
    assert status3 == ActionApprovalStatus.APPROVED

    # 5. Subsequent call fails closed (one-shot lease already consumed)
    status4, digest4, _ = matrix.evaluate_action_intent(
        run_id, "live_telephony_dispatch", {"destination": "+15551234567"}
    )
    assert status4 == ActionApprovalStatus.DENIED

    # 6. Mutated arguments produce a different digest and stay PENDING_APPROVAL
    mutated_args = {"destination": "+15559999999"}
    status5, digest5, _ = matrix.evaluate_action_intent(run_id, "live_telephony_dispatch", mutated_args)
    assert status5 == ActionApprovalStatus.PENDING_APPROVAL
    assert digest5 != digest2


# ==============================================================================
# 4. Canonical HTMX Cockpit Mount Tests
# ==============================================================================

def test_htmx_server_serves_rakazo_governance_cockpit():
    from control_plane.infra.htmx_server import CanonicalHTMXHandler

    class DummyHandler:
        def __init__(self, path: str):
            self.path = path
            self.response = ""
            self.status = 0
            self.json_data = None
        def _send_html(self, html_content: str, status: int = 200) -> None:
            self.response = html_content
            self.status = status
        def _send_json(self, data: dict, status: int = 200) -> None:
            self.json_data = data
            self.status = status

    # 1. Primary endpoint /docs/assimilation-rakazo
    handler = DummyHandler("/docs/assimilation-rakazo")
    CanonicalHTMXHandler.do_GET(handler)
    assert handler.status == 200
    assert "Sovereign Security &amp; Action Governance Fabric" in handler.response
    assert "Effect Idempotency Governor" in handler.response
    assert "Web SSRF Scythe" in handler.response
    assert "Action Approval Matrix" in handler.response

    # 2. Alias /docs/rakazo
    handler_alias = DummyHandler("/docs/rakazo")
    CanonicalHTMXHandler.do_GET(handler_alias)
    assert handler_alias.status == 200
    assert "Effect Idempotency Governor" in handler_alias.response

    # 3. JSON status endpoint /api/governance/status
    handler_api = DummyHandler("/api/governance/status")
    CanonicalHTMXHandler.do_GET(handler_api)
    assert handler_api.status == 200
    assert handler_api.json_data["status"] == "ACTIVE_HARDENED"
    assert "idempotency_records" in handler_api.json_data
    assert "action_matrix_tiers" in handler_api.json_data
    assert handler_api.json_data["ssrf_defense"]["cloud_metadata_blocked"] is True
