"""
Web SSRF Scythe (Assimilated from Rakazo & UKG Nano Comms Cartridge)
==================================================================
Zero-Trust Server-Side Request Forgery (SSRF) Defense for Camelot-OS.
Shields autonomous agents, squires, and external connectors from
querying cloud metadata, internal services, loopbacks, or private VPCs.

Key Capabilities:
1. Strict URL scheme enforcement (http/https only).
2. Pre-flight DNS resolution with comprehensive IPv4 & IPv6 address validation.
3. Cloud metadata protection (169.254.169.254, metadata.google.internal).
4. RFC 1918 & RFC 4193 private subnet defense (10.0.0.0/8, 172.16.0.0/12, 192.168.0.0/16, fc00::/7).
5. Loopback & unspecified address defense (127.0.0.0/8, 0.0.0.0, ::1).
6. Controlled Tailscale mesh CGNAT (100.64.0.0/10) opt-in whitelist.
7. Port restriction guards (default: [80, 443]).
"""

from __future__ import annotations

import ipaddress
import socket
from typing import List, Optional, Sequence, Set, Tuple
from urllib.parse import urlparse


class SSRFSecurityViolation(Exception):
    """Raised when an egress URL targets a prohibited or internal address."""
    pass


# Prohibited cloud metadata hosts
CLOUD_METADATA_HOSTNAMES = {
    "169.254.169.254",
    "metadata.google.internal",
    "metadata.internal",
    "instance-data",
    "100.100.100.200",  # Alibaba ECS metadata
}

# Tailscale CGNAT subnet: 100.64.0.0/10
TAILSCALE_CGNAT_NETWORK = ipaddress.ip_network("100.64.0.0/10")

DEFAULT_ALLOWED_PORTS = {80, 443}


def is_ip_address_prohibited(ip_str: str, allow_tailnet: bool = False) -> Tuple[bool, str]:
    """
    Evaluates whether an IP address string is prohibited for external agent egress.
    Returns (is_prohibited, reason).
    """
    try:
        ip = ipaddress.ip_address(ip_str)
    except ValueError:
        return True, f"Malformed IP address: {ip_str}"

    # Check loopback (127.0.0.1, ::1)
    if ip.is_loopback:
        return True, f"Loopback address prohibited: {ip}"

    # Check unspecified (0.0.0.0, ::)
    if ip.is_unspecified:
        return True, f"Unspecified address prohibited: {ip}"

    # Check link-local / cloud metadata (169.254.0.0/16, fe80::/10)
    if ip.is_link_local:
        return True, f"Link-local / Cloud Metadata prohibited: {ip}"

    # Check private subnets (RFC 1918 / RFC 4193)
    if ip.is_private:
        return True, f"Private RFC 1918/4193 address prohibited: {ip}"

    # Check multicast / reserved
    if ip.is_multicast or ip.is_reserved:
        return True, f"Multicast or reserved address prohibited: {ip}"

    # Check Carrier-Grade NAT (RFC 6598: 100.64.0.0/10)
    if isinstance(ip, ipaddress.IPv4Address) and ip in TAILSCALE_CGNAT_NETWORK:
        if allow_tailnet:
            return False, "Tailscale mesh address permitted by policy"
        return True, f"Carrier-Grade NAT / Tailscale prohibited without explicit policy: {ip}"

    return False, "Public address verified"


def assert_safe_web_url(
    url_str: str,
    allowed_ports: Optional[Sequence[int]] = None,
    allow_tailnet: bool = False,
    custom_resolver: Optional[callable] = None,
) -> Tuple[str, List[str]]:
    """
    Verifies that a URL is safe for agent egress.
    Resolves DNS and asserts all resulting IP addresses are public and permissible.
    Returns (normalized_url, resolved_ips).
    Raises SSRFSecurityViolation if any check fails.
    """
    if not url_str or not isinstance(url_str, str):
        raise SSRFSecurityViolation("Empty or invalid URL provided")

    try:
        parsed = urlparse(url_str)
    except Exception as e:
        raise SSRFSecurityViolation(f"Failed to parse URL: {e}")

    scheme = (parsed.scheme or "").lower()
    if scheme not in ("http", "https"):
        raise SSRFSecurityViolation(f"Prohibited URL scheme '{scheme}'. Only HTTP and HTTPS are permitted.")

    hostname = parsed.hostname
    if not hostname:
        raise SSRFSecurityViolation("URL is missing a valid hostname")

    hostname_lower = hostname.lower().strip(".")

    # Direct cloud metadata host check
    if hostname_lower in CLOUD_METADATA_HOSTNAMES:
        raise SSRFSecurityViolation(f"Access to cloud metadata host '{hostname}' is strictly blocked.")

    # Port checking
    ports_set = set(allowed_ports) if allowed_ports is not None else DEFAULT_ALLOWED_PORTS
    port = parsed.port or (443 if scheme == "https" else 80)
    if port not in ports_set:
        raise SSRFSecurityViolation(f"Egress port {port} is not in the allowed ports list: {sorted(ports_set)}")

    # Resolve all DNS A and AAAA records
    resolved_ips: List[str] = []
    if custom_resolver:
        resolved_ips = custom_resolver(hostname_lower)
    else:
        try:
            addr_info = socket.getaddrinfo(hostname_lower, port, proto=socket.IPPROTO_TCP)
            for item in addr_info:
                sockaddr = item[4]
                ip_addr = sockaddr[0]
                if ip_addr not in resolved_ips:
                    resolved_ips.append(ip_addr)
        except socket.gaierror as e:
            raise SSRFSecurityViolation(f"DNS resolution failure for host '{hostname}': {e}")

    if not resolved_ips:
        raise SSRFSecurityViolation(f"No IP addresses resolved for hostname '{hostname}'")

    # Verify EVERY resolved IP address
    for ip_str in resolved_ips:
        prohibited, reason = is_ip_address_prohibited(ip_str, allow_tailnet=allow_tailnet)
        if prohibited:
            raise SSRFSecurityViolation(
                f"SSRF violation detected: host '{hostname}' resolved to prohibited address {ip_str} ({reason})"
            )

    return url_str, resolved_ips


class WebSSRFValidator:
    """
    High-level validator service for HTTP clients and scraping routines.
    """

    def __init__(self, allowed_ports: Optional[Sequence[int]] = None, allow_tailnet: bool = False):
        self.allowed_ports = allowed_ports
        self.allow_tailnet = allow_tailnet

    def validate(self, url: str) -> Tuple[bool, str, List[str]]:
        """
        Non-raising validation helper. Returns (is_safe, error_or_success_message, resolved_ips).
        """
        try:
            _, ips = assert_safe_web_url(
                url,
                allowed_ports=self.allowed_ports,
                allow_tailnet=self.allow_tailnet,
            )
            return True, "URL verified safe for agent egress", ips
        except SSRFSecurityViolation as e:
            return False, str(e), []


# Global singleton validator
SSRF_SCYTHE = WebSSRFValidator()
