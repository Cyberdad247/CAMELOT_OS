# SPDX-License-Identifier: MIT
import base64
import hmac
import importlib.util
import json
import logging
import os
import socket
import time
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, HTTPServer, ThreadingHTTPServer
from pathlib import Path
from typing import Any, Optional
from urllib.parse import parse_qs, urlparse

from control_plane.dispatch.edge_protocol import EdgeProtocol, ValidationResult, issue_snapshot
from control_plane.dispatch.vps_hermes_links import attach_vps_hermes_links
from control_plane.infra.mesh_topology import (
    ABSENT_MESH_NODES,
    HUB_NODE_ID,
    HUB_PUBLIC_IP,
    HUB_TAILSCALE_IP,
    MESH_NODES,
    ip_of,
)

# --- HERMES_PRIME freshness (restored from 4d5bfebd after a merge regression) ---
# A cycle is treated as current for GRACE x cadence before the status degrades,
# so one slow or skipped run does not flap the dashboard.
HERMES_PRIME_CADENCE_S = 60
HERMES_PRIME_GRACE_MULTIPLIER = 3

PHIAL_STATE_PATH = os.path.join(
    os.path.dirname(__file__), '../../03_VAULT/runtime_state/hermes_prime_phial.json'
)


def read_phial_state() -> dict[str, Any]:
    """PhialEngine state as last written, or {} if absent or unreadable."""
    if not os.path.exists(PHIAL_STATE_PATH):
        return {}
    try:
        with open(PHIAL_STATE_PATH, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:
        logging.warning(f"phial state unreadable: {e}")
        return {}


def _parse_ts(value: Any) -> Optional[datetime]:
    if not isinstance(value, str) or not value.strip():
        return None
    try:
        ts = datetime.fromisoformat(value.strip().replace('Z', '+00:00'))
    except ValueError:
        return None
    return ts if ts.tzinfo else ts.replace(tzinfo=timezone.utc)


def _latest_cycle(state: dict[str, Any]) -> Optional[dict[str, Any]]:
    """Most recent memory entry carrying a parseable timestamp."""
    memory = state.get('memory') if isinstance(state, dict) else None
    if not isinstance(memory, list):
        return None
    for entry in reversed(memory):
        if isinstance(entry, dict) and _parse_ts(entry.get('ts')) is not None:
            return entry
    return None


def hermes_prime_status(
    state: Optional[dict[str, Any]] = None,
    now: Optional[datetime] = None,
) -> dict[str, Any]:
    """Derive liveness from the state the engine actually writes.

    Returns ALWAYS_ON_HUB only when a cycle landed inside the freshness window.
    Otherwise STALE (state present but old), UNPARSEABLE (state present, no
    usable timestamp) or NO_STATE (nothing written yet). Diagnostics ride along
    so a dashboard can show why, rather than just a degraded label.
    """
    if state is None:
        state = read_phial_state()
    if not isinstance(state, dict):
        state = {}
    if now is None:
        now = datetime.now(timezone.utc)

    memory = state.get('memory')
    result: dict[str, Any] = {
        "status": "NO_STATE",
        "cycles": len(memory) if isinstance(memory, list) else 0,
        "last_cycle_ts": None,
        "last_cycle_age_s": None,
        "fresh_within_s": HERMES_PRIME_CADENCE_S * HERMES_PRIME_GRACE_MULTIPLIER,
        "cadence_s": HERMES_PRIME_CADENCE_S,
    }

    latest = _latest_cycle(state)
    if latest is None:
        if result["cycles"]:
            result["status"] = "UNPARSEABLE"
        return result

    ts = _parse_ts(latest.get('ts'))
    if ts is None:  # pragma: no cover - _latest_cycle already guarantees a ts
        result["status"] = "UNPARSEABLE"
        return result

    age = (now - ts).total_seconds()
    result["last_cycle_ts"] = latest.get('ts')
    result["last_cycle_age_s"] = round(age, 3)
    result["status"] = "ALWAYS_ON_HUB" if age <= result["fresh_within_s"] else "STALE"
    return result

logging.basicConfig(level=logging.INFO, format='%(asctime)s [%(levelname)s] [%(name)s] %(message)s')
LOG = logging.getLogger('VpsMobileMeshBridge')

VPS_HOST = '162.35.107.134'
# Every address below derives from control_plane.infra.mesh_topology — the single
# source reconciled against live `tailscale status`. Do not reintroduce literals
# here. This file previously carried its own copy, which is how `kba_services`
# (absent from the tailnet entirely) came to be published as a live node, and how
# the hub came to advertise the kba_services address as its own.
VPS_TAILSCALE_IP = HUB_TAILSCALE_IP
LOCAL_CYBERTRONIA_IP = ip_of('cybertronia')
FATHERS_CAMELOT_TAILSCALE = ip_of('fothers_camelot')
MOBILE_TAILSCALE_IP = ip_of('vashawns_s26_ultra')
MOTO_TAILSCALE_IP = ip_of('motorola_moto_g_power')
LOCAL_BIFROST_PORT = int(os.getenv('BIFROST_PORT', 3001))
BRIDGE_PORT = int(os.getenv('VPS_BRIDGE_PORT', 8095))
EDGE_ENVELOPE_HEADER = "x-camelot-edge-envelope"
_edge_protocol_cache: tuple[str, EdgeProtocol] | None = None

TOPOLOGY_PATH = os.path.join(os.path.dirname(__file__), '../../03_VAULT/runtime_state/sovereign_mesh_topology.json')

# The id this bridge serves the hub under. `attach_vps_hermes_links` keys the
# inference links on this historical name, so it survives even though the
# canonical node id is HUB_NODE_ID.
SERVED_HUB_ID = 'vps_hub_kvm563'

# Canonical id -> served id, where the two differ.
_SERVED_ID_ALIASES = {HUB_NODE_ID: SERVED_HUB_ID}

# Keys the state file may never supply. `mesh_topology` owns addressing, so a
# stale or hand-edited state file cannot redirect traffic at another host.
_ADDRESS_KEYS = frozenset({'tailscale_ip', 'ip', 'public_ip'})


def _authoritative_nodes() -> dict[str, dict[str, Any]]:
    """The node set the single source declares — the non-negotiable part.

    Addresses are written only from here. The state file may later enrich these
    entries with observed metadata, but it can never name a node this function
    does not declare, and can never move one.
    """
    nodes: dict[str, dict[str, Any]] = {}
    for n in MESH_NODES:
        nodes[_SERVED_ID_ALIASES.get(n.id, n.id)] = {
            "tailscale_ip": n.ip,
            "role": n.role,
        }
    nodes[SERVED_HUB_ID].update({
        "public_ip": HUB_PUBLIC_IP,
        "hostname": "vps-camelot-hub",
        "governing_knights": ["HERMES_PRIME", "SIR_HEIMDALL"],
        "always_on": True,
    })
    return nodes


def _read_topology_state() -> Optional[dict[str, Any]]:
    """Best-effort read of the on-disk state file. Never fatal, never binding."""
    if not os.path.exists(TOPOLOGY_PATH):
        return None
    try:
        with open(TOPOLOGY_PATH, 'r', encoding='utf-8') as f:
            return json.load(f)
    except Exception as e:
        LOG.warning(f"Failed to read topology file: {e}")
        return None


def load_mesh_topology() -> dict:
    """Serve the mesh topology, sourced from `control_plane.infra.mesh_topology`.

    The single source is authoritative for *which nodes exist and at what
    address*. The state file on disk records observed metadata (os, version,
    designation, ports) and used to override the node set wholesale — returning
    it verbatim on the first line. That is how two nodes absent from the tailnet
    kept being served as live long after every Python inventory had been
    corrected: a stale file resurrected them on every read, and the projection
    written as the fix was never reached.

    The file can now only *enrich* nodes the source already declares. Anything it
    names that the source does not know is dropped, and said so in the log.
    """
    nodes = _authoritative_nodes()
    state = _read_topology_state()

    if state:
        declared = state.get("nodes") or {}
        suppressed = sorted(k for k in declared if k not in nodes)
        if suppressed:
            LOG.warning(
                "topology state file declares node(s) absent from mesh_topology; "
                "suppressed: %s",
                ", ".join(suppressed),
            )
        for node_id, meta in declared.items():
            node = nodes.get(node_id)
            if node is None or not isinstance(meta, dict):
                continue  # not in the source => phantom, dropped above
            for key, value in meta.items():
                if key in _ADDRESS_KEYS:
                    continue  # the source owns addressing, unconditionally
                node[key] = value

    topology: dict[str, Any] = {
        "system": (state or {}).get("system", "CAMELOT-OS Sovereign Autonomous Ecosystem"),
        "version": (state or {}).get("version", "vMAX Singularity"),
        "tailscale_account": (state or {}).get("tailscale_account", "Cyberdad247@github"),
        "timestamp": (state or {}).get("timestamp"),
        "nodes": nodes,
        # Never published as reachable — carried so a consumer can explain an
        # absence instead of reporting a node offline forever.
        "absent_nodes": {
            n.id: {"tailscale_ip": n.ip, "role": n.role, "status": n.status}
            for n in ABSENT_MESH_NODES
        },
    }
    return attach_vps_hermes_links(topology)

def _mesh_tokens() -> tuple[str, ...]:
    """Tokens the mesh bridge accepts.

    `MESH_BRIDGE_TOKEN` is the shared secret every caller has historically used.
    `MESH_BRIDGE_NODE_TOKENS` adds per-node tokens (`name=<token>,name=<token>`) so
    one node can be rotated or revoked without disturbing the others or the shared
    token. Malformed entries are ignored rather than rejecting the whole list.
    """
    tokens: list[str] = []
    legacy = os.getenv("MESH_BRIDGE_TOKEN", "").strip()
    if legacy:
        tokens.append(legacy)
    for entry in os.getenv("MESH_BRIDGE_NODE_TOKENS", "").split(","):
        name, separator, value = entry.partition("=")
        if separator and name.strip() and value.strip():
            tokens.append(value.strip())
    return tuple(tokens)


def is_mesh_request_authorized(headers: dict, client_addr: str = "127.0.0.1") -> bool:
    """Require runtime mesh token OR valid Warp Gate Forever Keypass (Lady Alexandria / Heimdall)."""
    # 1. Warp Gate Forever Keypass check
    warp_keypass = headers.get("x-camelot-warp-keypass", "").strip()
    if warp_keypass:
        try:
            from control_plane.security.warp_gate import AlexandriaKeypassVault
            v = AlexandriaKeypassVault()
            kp = v.verify_keypass(warp_keypass)
            if kp:
                return True
        except Exception:
            pass

    # 2. Mesh token check: the shared token plus any per-node token
    provided = headers.get("x-camelot-token", "").strip()
    if not provided:
        return False
    # Compared as bytes: compare_digest raises TypeError on non-ASCII str, so a
    # request carrying a non-ASCII header would fault instead of returning 401.
    candidate = provided.encode("utf-8")
    return any(hmac.compare_digest(candidate, token.encode("utf-8")) for token in _mesh_tokens())


def is_tailnet_bind_host(host: str) -> bool:
    """Only permit the bridge to listen on a 100.64.0.0/10 Tailnet address."""
    parts = host.split(".")
    return len(parts) == 4 and all(part.isdigit() for part in parts) and 64 <= int(parts[1]) <= 127 and parts[0] == "100" and all(0 <= int(part) <= 255 for part in parts)


def _edge_protocol_from_environment() -> EdgeProtocol | None:
    global _edge_protocol_cache
    raw_registry = os.getenv("CAMELOT_EDGE_PUBLIC_KEYS_JSON", "")
    if not raw_registry:
        return None
    if _edge_protocol_cache and _edge_protocol_cache[0] == raw_registry:
        return _edge_protocol_cache[1]
    try:
        values = json.loads(raw_registry)
        public_keys = {
            str(device_id): base64.b64decode(str(public_key), validate=True)
            for device_id, public_key in values.items()
        }
        protocol = EdgeProtocol(public_keys)
    except (TypeError, ValueError, json.JSONDecodeError):
        LOG.error("CAMELOT_EDGE_PUBLIC_KEYS_JSON is invalid; edge routes remain closed")
        return None
    _edge_protocol_cache = (raw_registry, protocol)
    return protocol


def edge_request_authorized(headers: dict, *, now: int | None = None) -> ValidationResult:
    encoded = headers.get(EDGE_ENVELOPE_HEADER, "")
    if not encoded:
        return ValidationResult(False, "missing-edge-envelope")
    protocol = _edge_protocol_from_environment()
    if protocol is None:
        return ValidationResult(False, "edge-registry-unavailable")
    try:
        envelope = json.loads(base64.b64decode(encoded, validate=True))
    except (TypeError, ValueError, json.JSONDecodeError):
        return ValidationResult(False, "malformed-edge-envelope")
    return protocol.validate_envelope(envelope, now=int(time.time()) if now is None else now)


MAX_OUTBOX_INGEST_BYTES = 256 * 1024  # 256 KB per event


def _hub_home() -> Path:
    env_home = os.getenv("CAMELOT_OS_HOME", "").strip()
    if env_home:
        return Path(env_home).resolve()
    return Path(__file__).resolve().parents[2]


def _load_or_build_bootstrap_manifest(home: Path) -> Optional[dict[str, Any]]:
    manifest_path = home / "03_VAULT" / "runtime_state" / "vmax_hub_manifest.json"
    if manifest_path.is_file():
        try:
            return json.loads(manifest_path.read_text(encoding="utf-8"))
        except Exception as exc:
            LOG.warning(f"vmax_hub_manifest.json unreadable: {exc}")
            return None
    script_path = home / "scripts" / "stage_offline_bootstrap.py"
    if not script_path.is_file():
        return None
    try:
        spec = importlib.util.spec_from_file_location("stage_offline_bootstrap", script_path)
        if spec is None or spec.loader is None:
            return None
        mod = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(mod)
        mod.export_hub_manifest(home)
        if manifest_path.is_file():
            return json.loads(manifest_path.read_text(encoding="utf-8"))
    except Exception as exc:
        LOG.warning(f"failed to export vmax_hub_manifest.json: {exc}")
    return None


def _bootstrap_roots(home: Path) -> tuple[Path, ...]:
    """Real paths a manifest-listed bootstrap file is allowed to resolve into.

    `scripts/ops/deploy-hub.sh` carries mutable state into `$STATE` (default
    `/opt/camelot-state`) and symlinks it under the immutable release:
    `03_VAULT/runtime_state` and `logs` both point outside `home`. Containing the
    resolved target to `home` alone therefore rejected most of the Hub's own
    manifest — 16 of 17 files 403'd, so a Cybertronia delta could never be pulled.
    The state root is a declared deployment value, never inferred from the tree.
    """
    roots = {home.resolve()}
    state = os.getenv("CAMELOT_STATE", "/opt/camelot-state").strip()
    if state:
        state_path = Path(state)
        if state_path.is_dir():
            roots.add(state_path.resolve())
    # Discovered from the tree too, so the contract holds even when the service is
    # not given CAMELOT_STATE: these are exactly the links deploy-hub.sh creates.
    for rel in ("03_VAULT/runtime_state", "logs"):
        linked = home / rel
        if linked.is_symlink():
            roots.add(linked.resolve())
    return tuple(roots)


def _resolve_bootstrap_file(home: Path, rel_path: str, manifest: dict[str, Any]) -> Optional[Path]:
    norm = rel_path.replace("\\", "/").strip()
    if not norm or norm.startswith("/") or ":" in norm or ".." in Path(norm).parts:
        return None
    allowed = manifest.get("files")
    if not isinstance(allowed, dict) or norm not in allowed:
        return None
    target = (home / norm).resolve()
    if not target.is_file():
        return None
    return target if any(target.is_relative_to(root) for root in _bootstrap_roots(home)) else None


def _aggregate_fleet_heartbeats(home: Path, max_lines: int = 500) -> dict[str, Any]:
    outbox_log = home / "03_VAULT" / "runtime_state" / "hub_ingested_outbox.jsonl"
    latest: dict[str, dict[str, Any]] = {}
    if outbox_log.is_file():
        lines = outbox_log.read_text(encoding="utf-8", errors="replace").splitlines()[-max_lines:]
        for raw in lines:
            if not raw.strip():
                continue
            try:
                rec = json.loads(raw)
                ev = rec.get("event") if isinstance(rec, dict) else None
                if not isinstance(ev, dict):
                    continue
                node = str(ev.get("node") or ev.get("device_id") or "").strip()
                if not node:
                    continue
                latest[node] = {
                    "node": node,
                    "kind": ev.get("kind", "event"),
                    "received_utc": rec.get("received_utc"),
                    "battery": ev.get("battery"),
                }
            except Exception:
                continue
    return {
        "status": "ok",
        "node_count": len(latest),
        "nodes": latest,
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
    }


class CamelotThreadingHTTPServer(ThreadingHTTPServer):
    daemon_threads = True
    allow_reuse_address = True


class MeshBridgeHandler(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path == "/v1/edge/snapshot":
            result = edge_request_authorized(self.headers)
            if not result.ok:
                self._send_json({"error": result.reason}, code=401, edge=True)
                return
            signing_key = os.getenv("CAMELOT_EDGE_SNAPSHOT_SIGNING_KEY_B64", "")
            if not signing_key:
                self._send_json({"error": "edge-snapshot-signer-unavailable"}, code=503, edge=True)
                return
            try:
                envelope = json.loads(base64.b64decode(self.headers[EDGE_ENVELOPE_HEADER], validate=True))
                snapshot = issue_snapshot(
                    device_id=str(envelope["device_id"]),
                    now=int(time.time()),
                    expires_at=int(time.time()) + 3600,
                    signing_key_b64=signing_key,
                )
            except (KeyError, TypeError, ValueError):
                self._send_json({"error": "edge-snapshot-issuance-failed"}, code=503, edge=True)
                return
            self._send_json(snapshot, edge=True)
            return
        if not is_mesh_request_authorized(self.headers):
            self._send_json({"error": "mesh bridge authentication failed"}, code=401)
            return
        if self.path in ['/mesh/status', '/', '/api/topology']:
            topology_data = load_mesh_topology()
            status = {
                'mesh_status': 'ONLINE',
                'timestamp': topology_data.get('timestamp'),
                'account': topology_data.get('tailscale_account', 'Cyberdad247@github'),
                'nodes': topology_data.get('nodes', {}),
                'bifrost_co_governors': ['HERMES_PRIME', "SIR_HEIMDALL"],
            }
            self._send_json(status)
        elif self.path in ['/bifrost/knights', '/api/bifrost/knights']:
            hermes = hermes_prime_status()
            knights = [
                {"id": "SIR_HEIMDALL", "role": "Bifrost Guardian & Boundary Sentinel", "status": "ALWAYS_ON_HUB"},
                {
                    "id": "HERMES_PRIME",
                    "role": "Always-on VPS Co-Pilot & MGV Synthesis",
                    "status": hermes["status"],
                    "last_cycle_age_s": hermes["last_cycle_age_s"],
                    "cycles": hermes["cycles"],
                },
                {"id": "SIR_LANCELOT", "role": "Kinetic Edge & Frontline Defense", "status": "ACTIVE_ESCORT"},
                {"id": "SIR_GALAHAD", "role": "Verification, Chivalric Purity & Z3 Formal Gate", "status": "ACTIVE_ESCORT"},
                {"id": "SIR_SENTINEL", "role": "AgentArmor, Zero-Trust Leases & Security Shield", "status": "ACTIVE_ESCORT"},
                {"id": "LADY_MNEMOSYNE", "role": "Living Memory Guardian & World Tree Spine", "status": "ACTIVE_ESCORT"},
                {"id": "SIR_HELIO", "role": "Voice OS & Phonetic Mesh Dispatch", "status": "ACTIVE_ESCORT"},
            ]
            self._send_json({"bifrost_knights": knights, "hub": "162.35.107.134"})
        elif self.path in ['/hermes/telemetry', '/api/hermes']:
            phial_state_path = os.path.join(os.path.dirname(__file__), '../../03_VAULT/runtime_state/hermes_prime_phial.json')
            phial_data = {}
            if os.path.exists(phial_state_path):
                try:
                    with open(phial_state_path, 'r', encoding='utf-8') as f:
                        phial_data = json.load(f)
                except Exception:
                    pass
            # Derived verdict served here (wiring contract; keys literal for the pin).
            hermes = hermes_prime_status()
            self._send_json({
                "agent": "HERMES_PRIME",
                "role": "VPS Hub Co-Pilot & Research Synthesis",
                "host": VPS_HOST,
                "phial_engine": phial_data,
                "status": hermes["status"],
                "last_cycle_ts": hermes["last_cycle_ts"],
                "last_cycle_age_s": hermes["last_cycle_age_s"],
                "cycles": hermes["cycles"],
                "fresh_within_s": hermes["fresh_within_s"],
                "cadence_s": hermes["cadence_s"],
            })
        elif self.path in ['/telemetry/cockpit', '/api/cockpit', '/excalibur/cockpit']:
            always_on_path = os.path.join(os.path.dirname(__file__), '../../03_VAULT/runtime_state/cybertronia_always_on.json')
            cockpit_state = {}
            if os.path.exists(always_on_path):
                try:
                    with open(always_on_path, 'r', encoding='utf-8') as f:
                        cockpit_state = json.load(f)
                except Exception:
                    pass
            self._send_json({
                "source": "cybertronia_always_on",
                "mobile_sentinel": MOBILE_TAILSCALE_IP,
                "cockpit": "Excalibur Command Center (S26 Ultra)",
                "live_state": cockpit_state or {"status": "ACTIVE_SENTINEL", "host": "cybertronia"},
            })
        elif self.path in ['/telemetry/moto', '/api/moto', '/moto/sentinel', '/api/sentinel/moto']:
            self._send_json({
                "source": "motorola_moto_g_power",
                "tailscale_ip": MOTO_TAILSCALE_IP,
                "designation": "AUXILIARY_MOBILE_SENTINEL",
                "role": "Auxiliary Mobile Sentinel & Backup Telemetry Relay",
                "model": "Motorola Moto G Power 5G (2024)",
                "status": "ONLINE_STANDBY",
                "active_ports": {"aux_sentinel_relay": 8092, "termux_ssh": 8023},
                "primary_cockpit_peer": MOBILE_TAILSCALE_IP,
                "mesh_gateway": f"http://{LOCAL_CYBERTRONIA_IP}:{BRIDGE_PORT}",
                "bifrost_port": LOCAL_BIFROST_PORT,
                "governing_knight": "SIR_HEIMDALL",
            })
        elif self.path in ['/mesh/nodes', '/api/mesh/nodes']:
            topology_data = load_mesh_topology()
            self._send_json({
                "account": topology_data.get('tailscale_account', 'Cyberdad247@github'),
                "nodes": topology_data.get('nodes', {}),
            })
        elif self.path in ['/heimdall/governance', '/api/heimdall']:
            gov_path = os.path.join(os.path.dirname(__file__), '../../03_VAULT/runtime_state/heimdall_bifrost_governance_latest.json')
            gov_data = {}
            if os.path.exists(gov_path):
                try:
                    with open(gov_path, 'r', encoding='utf-8') as f:
                        gov_data = json.load(f)
                except Exception:
                    pass
            self._send_json({"guardian": "SIR_HEIMDALL", "governance": gov_data})
        elif self.path in ['/v1/warp/keypasses', '/api/warp/keypasses']:
            from control_plane.security.warp_gate import AlexandriaKeypassVault
            v = AlexandriaKeypassVault()
            self._send_json({"warp_gate": "ONLINE", "keypasses": v.list_keypasses()})
        elif self.path in ['/v1/warp/audit', '/api/warp/audit']:
            from control_plane.security.warp_gate import _AUDIT_LOG_FILE
            entries = []
            if _AUDIT_LOG_FILE.exists():
                lines = _AUDIT_LOG_FILE.read_text(encoding="utf-8").strip().splitlines()[-25:]
                entries = [json.loads(line) for line in lines if line]
            self._send_json({"warp_gate_audit": entries})
        elif self.path in ['/watchtower/telemetry', '/api/watchtower', '/api/watchtower/telemetry']:
            wt_state = {}
            try:
                from control_plane.infra.watchtower import resource_snapshot
                snap = resource_snapshot(cpu_sample_s=0.1)
                server_ram_mb = round((snap.get("commit_total_bytes") or 0) / (1024 * 1024), 1)
                wt_state = {
                    "status": "ONLINE",
                    "commit_pct": snap.get("commit_pct"),
                    "physical_available_bytes": snap.get("physical_available_bytes"),
                    "cpu_pct": snap.get("cpu_pct"),
                    "server_memory_limit_mb": 8192,
                    "server_memory_used_mb": server_ram_mb,
                    "server_ceiling_ok": server_ram_mb <= 8192,
                    "governor": "ENFORCED",
                }
            except Exception as e:
                wt_state = {"status": "DEGRADED", "error": str(e)}

            hermes = hermes_prime_status()
            self._send_json({
                "node": "vps_hub_kvm563",
                "role": "CAMELOT_HUB_CONTROL_PLANE",
                "host": VPS_HOST,
                "watchtower": wt_state,
                "knights": {
                    "co_governors": ["HERMES_PRIME", "SIR_HEIMDALL"],
                    "hermes_prime": hermes,
                    "bifrost_status": "ACTIVE_3001",
                    "roster": [
                        {"id": "SIR_HEIMDALL", "status": "ALWAYS_ON_HUB", "role": "Bifrost Guardian & Boundary Sentinel"},
                        {"id": "HERMES_PRIME", "status": hermes.get("status", "ALWAYS_ON_HUB"), "role": "Always-on VPS Co-Pilot & MGV Synthesis"},
                        {"id": "SIR_FORGE", "status": "ACTIVE_ESCORT", "role": "SSU Reconciler & Builder"},
                        {"id": "SIR_SENTINEL", "status": "ACTIVE_ESCORT", "role": "Zero-Trust Armor & Integrity Gate"},
                        {"id": "LADY_APIS", "status": "ACTIVE_ESCORT", "role": "Bio-Kinetic Swarm Mother & NullClaw Conductor"},
                    ],
                },
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })
        elif self.path == '/health':
            self._send_json({
                "status": "ok",
                "service": "vps_mobile_mesh_bridge",
                "port": BRIDGE_PORT,
                "timestamp": datetime.now(timezone.utc).isoformat(),
            })
        elif self.path == '/api/v1/fleet/status':
            self._send_json(_aggregate_fleet_heartbeats(_hub_home()))
        elif self.path == '/api/v1/bifrost/routers':
            matrix_file = _hub_home() / "03_VAULT" / "runtime_state" / "bifrost_router_matrix.json"
            matrix = {
                "contract_version": "v11.0-BIFROST-UNIFIED",
                "co_governors": ["SIR_HELIOS", "SIR_HEIMDALL", "HERMES_PRIME", "SIR_SONUS", "SIR_GHOST"],
                "failover_chains": {
                    "core": ["LOCAL_GO_SIDECAR_8011", "VPS_HUB_GATEWAY_3001", "OFFLINE_ISLAND_MODE"],
                    "llm": ["STRATA_LOCAL_MOE_8085", "VLLM_SOVEREIGN_8000", "ATLAS_INFERENCE_8090", "CLIPROXY_8080", "OFFLINE_ISLAND_MODE"],
                    "voice": ["HARU_4B_FULL_DUPLEX_8998", "SIR_SONUS_FALLBACK_7680", "OMNIVOICE_VAD_3002"],
                },
                "routers": [],
            }
            if matrix_file.exists():
                try:
                    loaded = json.loads(matrix_file.read_text(encoding="utf-8"))
                    if isinstance(loaded, dict):
                        matrix.update(loaded)
                except Exception:
                    pass
            routers = matrix.get("routers", [])
            legs = []
            up_count = 0
            for r in routers:
                port = int(r.get("port", 0))
                host = VPS_TAILSCALE_IP if r.get("id") == "vps_bifrost_gateway" else "127.0.0.1"
                ok_port = False
                try:
                    with socket.create_connection((host, port), timeout=0.4):
                        ok_port = True
                except Exception:
                    ok_port = False
                if ok_port:
                    up_count += 1
                legs.append({
                    "name": f"{r.get('name')} (:{port})",
                    "url": f"http://{host}:{port}{r.get('health_path', '/health')}",
                    "reachable": ok_port,
                    "http_status": 200 if ok_port else 0,
                    "rtt_ms": None,
                })
            self._send_json({
                "ok": True,
                "contract_version": matrix.get("contract_version", "v11.0-BIFROST-UNIFIED"),
                "surface": "KVM563_VPS_HUB_8095",
                "co_governors": matrix.get("co_governors", []),
                "active_routes": {
                    "core": "VPS_HUB_GATEWAY_3001",
                    "llm": "CLIPROXY_8080",
                    "voice": "SIR_SONUS_FALLBACK_7680",
                },
                "failover_chains": matrix.get("failover_chains", {}),
                "routers": routers,
                "up_count": up_count,
                "total_legs": len(legs),
                "legs": legs,
                "checked_utc": datetime.now(timezone.utc).isoformat(),
            })
        elif self.path == '/api/v1/bootstrap/manifest':
            manifest = _load_or_build_bootstrap_manifest(_hub_home())
            if manifest is None:
                self._send_json({"error": "bootstrap manifest unavailable"}, code=503)
                return
            self._send_json(manifest)
        elif self.path.startswith('/api/v1/bootstrap/file'):
            parsed = urlparse(self.path)
            qs = parse_qs(parsed.query)
            rel_path = (qs.get("path") or [""])[0]
            home = _hub_home()
            manifest = _load_or_build_bootstrap_manifest(home)
            if manifest is None:
                self._send_json({"error": "bootstrap manifest unavailable"}, code=503)
                return
            target = _resolve_bootstrap_file(home, rel_path, manifest)
            if target is None:
                self._send_json({"error": "bootstrap file forbidden or not in manifest"}, code=403)
                return
            data = target.read_bytes()
            self.send_response(200)
            self.send_header('Content-Type', 'application/octet-stream')
            self.send_header('Content-Length', str(len(data)))
            self.end_headers()
            self.wfile.write(data)
        else:
            self.send_response(404)
            self.end_headers()

    def do_POST(self):
        if self.path == "/api/v1/outbox/ingest":
            if not is_mesh_request_authorized(self.headers):
                self._send_json({"error": "mesh bridge authentication failed"}, code=401)
                return
            try:
                content_len = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                self._send_json({"error": "invalid content-length"}, code=400)
                return
            if content_len <= 0 or content_len > MAX_OUTBOX_INGEST_BYTES:
                self._send_json({"error": "payload size out of bounds"}, code=413)
                return
            raw_body = self.rfile.read(content_len)
            try:
                event = json.loads(raw_body.decode("utf-8"))
                if not isinstance(event, dict):
                    raise ValueError("event must be a JSON object")
            except Exception:
                self._send_json({"error": "invalid JSON object"}, code=400)
                return
            received_utc = datetime.now(timezone.utc).isoformat()
            outbox_log = _hub_home() / "03_VAULT" / "runtime_state" / "hub_ingested_outbox.jsonl"
            outbox_log.parent.mkdir(parents=True, exist_ok=True)
            record = {"received_utc": received_utc, "event": event}
            with outbox_log.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps(record, sort_keys=True) + "\n")
            self._send_json({"status": "ingested", "received_utc": received_utc}, code=200)
            return
        if self.path == "/api/v1/webhooks/tinymonitor":
            try:
                content_len = int(self.headers.get("Content-Length", "0"))
            except ValueError:
                self._send_json({"error": "invalid content-length"}, code=400)
                return
            if content_len <= 0 or content_len > MAX_OUTBOX_INGEST_BYTES:
                self._send_json({"error": "payload size out of bounds"}, code=413)
                return
            raw_body = self.rfile.read(content_len)
            sig_hdr = self.headers.get("X-TinyFish-Signature") or self.headers.get("X-Camelot-Signature")
            ok_sig, code_sig, msg_sig = verify_tinymonitor_hmac(raw_body, sig_hdr)
            if not ok_sig:
                self._send_json({"error": msg_sig}, code=code_sig)
                return
            try:
                payload = json.loads(raw_body.decode("utf-8"))
                if not isinstance(payload, dict):
                    raise ValueError("webhook payload must be a JSON object")
            except Exception:
                self._send_json({"error": "invalid JSON object"}, code=400)
                return

            received_utc = datetime.now(timezone.utc).isoformat()
            title = str(payload.get("title") or payload.get("monitor_name") or payload.get("url") or "TinyMonitor Alert")
            content = str(payload.get("summary") or payload.get("diff") or payload.get("content") or json.dumps(payload))
            tags = payload.get("tags") if isinstance(payload.get("tags"), list) else None

            routing: dict = {"ok": False, "skipped": True}
            try:
                from squires.mnemosyne_squires import MnemosyneSquireGuild

                routing = MnemosyneSquireGuild().ingest_and_route(title=title, content=content, explicit_tags=tags)
            except Exception as exc:
                routing = {"ok": False, "error": f"{type(exc).__name__}: {exc}"}

            wh_log = _hub_home() / "03_VAULT" / "runtime_state" / "hub_tinymonitor_webhooks.jsonl"
            wh_log.parent.mkdir(parents=True, exist_ok=True)
            with wh_log.open("a", encoding="utf-8") as fh:
                fh.write(json.dumps({"received_utc": received_utc, "title": title, "routing_ok": routing.get("ok")}, sort_keys=True) + "\n")

            self._send_json(
                {
                    "status": "accepted",
                    "received_utc": received_utc,
                    "title": title,
                    "delivered_count": routing.get("delivered_count", 0),
                },
                code=200,
            )
            return
        if self.path not in {"/v1/edge/receipts", "/v1/edge/outbox"}:
            self.send_response(404)
            self.end_headers()
            return
        result = edge_request_authorized(self.headers)
        if not result.ok:
            self._send_json({"error": result.reason}, code=401, edge=True)
            return
        self._send_json({"status": "accepted"}, edge=True)

    def _send_json(self, data: dict, code: int = 200, edge: bool = False):
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        if not edge:
            self.send_header('Access-Control-Allow-Origin', '*')
        self.end_headers()
        self.wfile.write(json.dumps(data, indent=2).encode('utf-8'))

def verify_tinymonitor_hmac(raw_body: bytes, signature_header: str | None) -> tuple[bool, int, str]:
    """Fail-closed constant-time HMAC-SHA256 verification for TinyMonitor webhooks."""
    secret = (os.getenv("TINYFISH_WEBHOOK_SECRET") or os.getenv("CAMELOT_DASHBOARD_OPERATOR_TOKEN") or "").strip()
    if not secret:
        return False, 503, "tinymonitor webhook secret not configured"
    sig = (signature_header or "").strip()
    if sig.lower().startswith("sha256="):
        sig = sig.split("=", 1)[1].strip()
    if not sig:
        return False, 401, "missing webhook HMAC signature"
    expected = hmac.new(secret.encode("utf-8"), raw_body, "sha256").hexdigest()
    if not hmac.compare_digest(expected.lower(), sig.lower()):
        return False, 401, "invalid webhook HMAC signature"
    return True, 200, "ok"


def run_server():
    bind_host = os.getenv("VPS_BRIDGE_BIND_HOST", VPS_TAILSCALE_IP)
    if not is_tailnet_bind_host(bind_host):
        raise RuntimeError("VPS_BRIDGE_BIND_HOST must be a Tailnet 100.64.0.0/10 address")
    server = CamelotThreadingHTTPServer((bind_host, BRIDGE_PORT), MeshBridgeHandler)
    LOG.info(f'Full Mesh Bridge (Threaded) active on {bind_host}:{BRIDGE_PORT}')
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        server.server_close()

if __name__ == '__main__':
    run_server()
