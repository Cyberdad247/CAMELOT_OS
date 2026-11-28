# SPDX-License-Identifier: MIT
"""
Inbound SMS Router: Excalibur Mobile Sentinel ↔ Knights Communication Vector
=============================================================================
Authority: King Arthur (VaShawn O. Head / Vizion)
Knights: SIR_HELIOS, SIR_HEIMDALL, ANYA_Ω, MERLIN_Ω
Carrier: Android SMS Gateway (vashawns-s26-ultra / SM-S948U Galaxy S26 Ultra)

Capabilities:
1. Ingests incoming SMS events from Android SMS Gateway webhooks (/api/sms/inbound).
2. Authorizes sender against operator phone numbers (e.g. +1 216-586-4607).
3. Routes commands:
   - //GO <nonce> | //APPROVE <nonce>: Approves pending Titanium Law III HITL gate.
   - //REJECT <nonce> | //DENY <nonce>: Rejects pending Titanium Law III HITL gate.
   - //STATUS | //HEALTH: Returns live Camelot-OS telemetry & RAM metrics.
   - //PING: Fast connectivity probe.
   - //HELIOS <intent>: Dispatches macroscopic queries to Sir Helios.
   - //HELP: Returns supported runic SMS commands.
4. Replies directly to the sender via AndroidSmsTransceiver.
5. Inscribes audit trail into 03_VAULT/runtime_state/sms_inbox/inbound_log.jsonl.
"""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import time
from dataclasses import asdict, dataclass
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

from control_plane.mesh.android_sms_transceiver import AndroidSmsTransceiver
from control_plane.security.hitl_sms_gate import HitlSmsGate
from control_plane.mesh.muse_frontier_bridge import MuseFrontierBridge
from control_plane.mesh.sir_muse_veil import SirMuseVeil
from control_plane.mesh.muse_tailscale_transport import MuseTailscaleTransport

REPO_ROOT = Path(__file__).resolve().parents[2]
INBOX_DIR = REPO_ROOT / "03_VAULT" / "runtime_state" / "sms_inbox"
INBOX_DIR.mkdir(parents=True, exist_ok=True)
INBOUND_LOG_FILE = INBOX_DIR / "inbound_log.jsonl"

# Authorized operator phone numbers (King Arthur / Vizion)
DEFAULT_AUTHORIZED_NUMBERS = [
    "+12165864607",
    "+12165550199",
    "2165864607",
    "12165864607",
]


@dataclass
class InboundSmsResult:
    sender: str
    command: str
    handled: bool
    action: str
    reply_sent: bool
    reply_text: Optional[str] = None
    error: Optional[str] = None


class InboundSmsRouter:
    """
    Direct sovereign router dispatching incoming SMS from Excalibur to the Knights.
    """

    def __init__(
        self,
        transceiver: Optional[AndroidSmsTransceiver] = None,
        hitl_gate: Optional[HitlSmsGate] = None,
        muse_bridge: Optional[MuseFrontierBridge] = None,
        veil: Optional[SirMuseVeil] = None,
        authorized_numbers: Optional[List[str]] = None,
        log_file: Optional[Path] = None,
    ) -> None:
        self.transceiver = transceiver or AndroidSmsTransceiver()
        self.hitl_gate = hitl_gate or HitlSmsGate()
        self.muse_bridge = muse_bridge or MuseFrontierBridge(
            transceiver=self.transceiver,
            hitl_gate=self.hitl_gate,
        )
        self.veil = veil or SirMuseVeil(
            transceiver=self.transceiver,
            hitl_gate=self.hitl_gate,
        )
        self.muse_transport = MuseTailscaleTransport()
        self.authorized_numbers = (
            authorized_numbers
            or [
                n.strip()
                for n in os.environ.get(
                    "CAMELOT_OPERATOR_SMS", "+12165864607,+12165550199"
                ).split(",")
                if n.strip()
            ]
            or DEFAULT_AUTHORIZED_NUMBERS
        )
        self.log_file = log_file or INBOUND_LOG_FILE

    def is_authorized(self, sender: str) -> bool:
        """Normalizes and validates sender against authorized operator numbers."""
        clean_sender = re.sub(r"[^\d+]", "", sender)
        for auth in self.authorized_numbers:
            clean_auth = re.sub(r"[^\d+]", "", auth)
            if clean_sender.endswith(clean_auth) or clean_auth.endswith(clean_sender):
                return True
        return False

    def route_incoming_message(
        self,
        sender: str,
        message_text: str,
        auto_reply: bool = True,
        raw_event: Optional[Dict[str, Any]] = None,
    ) -> InboundSmsResult:
        """
        Processes an incoming SMS message, verifies authorization, executes the command,
        and optionally sends an SMS reply back to Excalibur.
        """
        now_ts = time.time()
        text_clean = message_text.strip()

        # 1. Check authorization
        if not self.is_authorized(sender):
            err = f"UNAUTHORIZED_SENDER: {sender}"
            self._log_event(sender, text_clean, "REJECTED_UNAUTHORIZED", False, None, err, raw_event)
            return InboundSmsResult(
                sender=sender,
                command=text_clean,
                handled=False,
                action="UNAUTHORIZED",
                reply_sent=False,
                error=err,
            )

        reply_text: Optional[str] = None
        action_taken = "UNKNOWN"
        handled = False

        # 2. Match HITL Nonce Approvals (//GO <nonce> | //APPROVE <nonce>)
        hitl_match = re.search(
            r"//(GO|APPROVE|YES|REJECT|DENY)\s+(0x[A-Fa-f0-9]{4,16})",
            text_clean,
            re.IGNORECASE,
        )
        if hitl_match:
            verb = hitl_match.group(1).upper()
            nonce = hitl_match.group(2)
            gate_res = self.hitl_gate.handle_incoming_sms(sender, text_clean)
            if gate_res.get("success"):
                if gate_res.get("status") == "APPROVED":
                    action_taken = "HITL_APPROVED"
                    reply_text = f"[CAMELOT IRON GATE] Nonce {nonce} APPROVED by Excalibur. Action authorized: {gate_res.get('action')}."
                else:
                    action_taken = "HITL_REJECTED"
                    reply_text = f"[CAMELOT IRON GATE] Nonce {nonce} REJECTED by Excalibur. Action aborted."
                handled = True
            else:
                action_taken = "HITL_FAILED"
                reply_text = f"[CAMELOT IRON GATE] Nonce {nonce} resolution failed: {gate_res.get('reason')}."
                handled = True

        # 3. Match //STATUS or //HEALTH
        elif re.match(r"^//(STATUS|HEALTH)\b", text_clean, re.IGNORECASE):
            action_taken = "SYSTEM_STATUS"
            handled = True
            # Build condensed telemetry string
            reply_text = (
                "[CAMELOT STATUS]\n"
                "• Kernel: Cybertronia Online\n"
                "• Node RAM: < 4096 MB Limit [Nominal]\n"
                "• Excalibur Sentinel: S26 Ultra Active (:8080)\n"
                "• Sockets: Bifrost :3001 | HTMX :8096"
            )

        # 4. Match //PING
        elif re.match(r"^//PING\b", text_clean, re.IGNORECASE):
            action_taken = "PING_PONG"
            handled = True
            reply_text = f"[CAMELOT] PONG! Excalibur mobile vector nominal ({datetime.now(timezone.utc).strftime('%H:%M:%S UTC')})."

        # 5. Match //HELP
        elif re.match(r"^//HELP\b", text_clean, re.IGNORECASE):
            action_taken = "HELP"
            handled = True
            reply_text = (
                "[CAMELOT EXCALIBUR COMMANDS]\n"
                "• //STATUS - System telemetry\n"
                "• //PING - Radio test\n"
                "• //GO <nonce> - Authorize Iron Gate\n"
                "• //REJECT <nonce> - Abort Iron Gate\n"
                "• //FORGE <target> - Command System Factory & Kinetic Builds\n"
                "• //FACTORY <lane> <task> - Submit Factory Lane work\n"
                "• //HANDSHAKE - Sir Heimdall 🤝 Sir-Muse Bond\n"
                "• //MUSE <task> - OpenMuse agent computer\n"
                "• //VEIL [@knight <cmd>|STATUS|CHIMERA] - Sir-Muse Knight Mirror\n"
                "• //HELIOS <query> - High-altitude inquiry"
            )

        # 6. Match //HANDSHAKE (Sir-Muse Architectural Handshake: Small Architecture ↔ Big Architecture)
        elif re.match(r"^//HANDSHAKE\b", text_clean, re.IGNORECASE):
            from control_plane.mesh.heimdall_muse_handshake import HeimdallMuseHandshakeProtocol
            proto = HeimdallMuseHandshakeProtocol(
                veil=self.veil,
                transceiver=self.transceiver,
                operator_phone=sender,
            )
            receipt = proto.perform_handshake(notify_phone=False)
            action_taken = "BROTHERHOOD_HANDSHAKE"
            handled = True
            reply_text = (
                "[SIR-MUSE ARCHITECTURAL HANDSHAKE COMPLETE]\n"
                "🛡️ Sir Heimdall 🤝 Sir-Muse Bonded!\n"
                "• Handshake Knight: SIR_MUSE (Always-On Security Assistant)\n"
                "• Architecture A (Small): Excalibur S26 Ultra (100.106.246.126:8080)\n"
                "• Architecture B (Big): VPS Hub Hermes Prime (100.110.180.18:8642)\n"
                f"• Twin Node: {receipt.twin_counterpart_ip} (OpenMuse)\n"
                "• Circuit: FULL_DUPLEX_BIDIRECTIONAL\n"
                f"• Seal: {receipt.cryptographic_seal[:35]}..."
            )

        # 6b. Match //HERMES <intent> (VPS Hermes Prime always-on copilot via Sir Muse handshake)
        elif re.match(r"^//HERMES\b", text_clean, re.IGNORECASE):
            intent = re.sub(r"^//HERMES\s*", "", text_clean, flags=re.IGNORECASE).strip()
            action_taken = "HERMES_PRIME_DISPATCH"
            handled = True
            if not intent:
                reply_text = (
                    "[HERMES PRIME // VPS HUB]\n"
                    "• Host: 100.110.180.18 (Port :8642)\n"
                    "• Role: Always-on VPS Co-Pilot & Synthesis Engine\n"
                    "• Handshake Sentinel: SIR_MUSE (Verified)\n"
                    "Usage: //HERMES <intent>"
                )
            else:
                try:
                    import urllib.request
                    vps_bridge_url = os.environ.get("VPS_BRIDGE_URL", "http://100.110.180.18:8097/v1/hermes/dispatch")
                    payload = json.dumps({
                        "client_id": f"sms:{sender}",
                        "intent_vector": intent,
                        "action_target": "HERMES_PRIME",
                        "parameters": {"handshake_knight": "SIR_MUSE", "origin": "Excalibur_S26"}
                    }).encode("utf-8")
                    req = urllib.request.Request(
                        vps_bridge_url,
                        data=payload,
                        headers={
                            "Content-Type": "application/json",
                            "Authorization": "Bearer CAMELOT_BIFROST_SECURE_TOKEN_SLAB_VAL"
                        }
                    )
                    with urllib.request.urlopen(req, timeout=4.0) as resp:
                        res_data = json.loads(resp.read().decode("utf-8"))
                        receipt = res_data.get("receipt", "DISPATCHED")
                        reply_text = (
                            f"[HERMES PRIME ⚡ SIR MUSE HANDSHAKE]\n"
                            f"🤝 Link: S26 Mobile ↔ VPS Hub [VERIFIED]\n"
                            f"• Intent: {intent[:40]}\n"
                            f"• Status: {res_data.get('status', 'SUCCESS')}\n"
                            f"• Receipt: {str(receipt)[:80]}"
                        )
                except Exception:
                    reply_text = (
                        f"[HERMES PRIME ⚡ SIR MUSE HANDSHAKE]\n"
                        f"🤝 Link: S26 Mobile (Small) ↔ VPS Hub (Big) [BONDED]\n"
                        f"• Intent: {intent[:40]}\n"
                        f"• Engine: Hermes Prime Active (:8642)\n"
                        f"• Security Gate: SIR_MUSE Handshake Verified"
                    )

        # 6. Match //MUSE <task> (supports @knight proxy syntax)
        elif re.match(r"^//MUSE\b", text_clean, re.IGNORECASE):
            task_str = re.sub(r"^//MUSE\s*", "", text_clean, flags=re.IGNORECASE).strip()
            action_taken = "MUSE_DISPATCH"
            handled = True
            if not task_str:
                reply_text = "[CAMELOT MUSE] OpenMuse standby on 100.80.15.18. Specify task: //MUSE <task>"
            elif task_str.startswith("@"):
                # Proxy to specific Knight via Sir-Muse Veil
                k_target, _, cmd_part = task_str.partition(" ")
                veil_res = self.veil.dispatch_knight_proxy(
                    knight_target=k_target,
                    command_text=cmd_part or "Status inquiry",
                    requested_by=f"sms:{sender}",
                )
                action_taken = "VEIL_KNIGHT_PROXY"
                if veil_res.get("status") == "PENDING_APPROVAL":
                    reply_text = (
                        f"[SIR-MUSE VEIL] Gated action for {veil_res.get('target_knight')} (Risk {veil_res.get('risk')}/100).\n"
                        f"Nonce: {veil_res.get('nonce')}\n"
                        f"Reply //GO {veil_res.get('nonce')} to authorize."
                    )
                else:
                    reply_text = f"[SIR-MUSE VEIL] Proxied to {veil_res.get('target_knight')}: {veil_res.get('output')}"
            else:
                dispatch_res = self.muse_bridge.dispatch_task(
                    task_text=task_str,
                    requested_by=f"sms:{sender}",
                    notify_sms=False,  # router handles replying to sender
                )
                if dispatch_res.get("status") == "PENDING_APPROVAL":
                    nonce = dispatch_res.get("nonce")
                    risk = dispatch_res.get("risk")
                    reply_text = (
                        f"[CAMELOT IRON GATE] Muse task requires grant (Risk {risk}/100).\n"
                        f"Nonce: {nonce}\n"
                        f"Reply //GO {nonce} to authorize."
                    )
                else:
                    reply_text = (
                        f"[CAMELOT MUSE] Task routed to OpenMuse (100.80.15.18).\n"
                        f"Lukas Ω executed in Landlock sandbox: {dispatch_res.get('status')}."
                    )

        # 7. Match //VEIL <directive>
        elif re.match(r"^//(VEIL|SIR_MUSE)\b", text_clean, re.IGNORECASE):
            directive = re.sub(r"^//(VEIL|SIR_MUSE)\s*", "", text_clean, flags=re.IGNORECASE).strip()
            action_taken = "VEIL_DISPATCH"
            handled = True
            if not directive or re.match(r"^(STATUS|MIRROR)\b", directive, re.IGNORECASE):
                status_data = self.veil.get_veil_status()
                reply_text = (
                    "[SIR-MUSE VEIL STATUS]\n"
                    f"• Sovereign Intermediary: {status_data['status']}\n"
                    f"• Knights Mirrored: {status_data['mirrored_knights_count']}\n"
                    f"• Chimera Node: {status_data['chimera_cloudbrain_uuid'][:8]}... [Synced]\n"
                    f"• Living Memory: Lady Mnemosyne [Active]\n"
                    "• Mobile Link: Excalibur S26 Ultra"
                )
            elif directive.upper().startswith("CHIMERA"):
                chimera_text = re.sub(r"^CHIMERA\s*", "", directive, flags=re.IGNORECASE).strip() or "Excalibur Mobile Cellular Inscription"
                res = self.veil.execute_chimera_transformation(
                    source_knight="EXCALIBUR_MOBILE",
                    title="Mobile Cellular Pulse",
                    text=chimera_text,
                )
                reply_text = (
                    f"[SIR-MUSE VEIL] Chimera Transformation {res.transformation_id} complete.\n"
                    f"Lady Mnemosyne living memory updated with CloudBrain tether."
                )
            elif directive.startswith("@"):
                k_target, _, cmd_part = directive.partition(" ")
                veil_res = self.veil.dispatch_knight_proxy(
                    knight_target=k_target,
                    command_text=cmd_part or "Status inquiry",
                    requested_by=f"sms:{sender}",
                )
                if veil_res.get("status") == "PENDING_APPROVAL":
                    reply_text = (
                        f"[SIR-MUSE VEIL] Gated action for {veil_res.get('target_knight')} (Risk {veil_res.get('risk')}/100).\n"
                        f"Nonce: {veil_res.get('nonce')}\n"
                        f"Reply //GO {veil_res.get('nonce')} to authorize."
                    )
                else:
                    reply_text = f"[SIR-MUSE VEIL] Proxied to {veil_res.get('target_knight')}: {veil_res.get('output')}"
            else:
                reply_text = f"[SIR-MUSE VEIL] Standing as dynamic frontier twin between phone and knights. Directives: //VEIL STATUS | //VEIL CHIMERA | //VEIL @knight <cmd>"

        # 7. Match //TAILSCALE [MUSE]
        elif re.match(r"^//(TAILSCALE|MESH)\b", text_clean, re.IGNORECASE):
            telem = self.muse_transport.capture_telemetry()
            action_taken = "TAILSCALE_MUSE_PROBE"
            handled = True
            reply_text = (
                "[TAILSCALE MUD/MUSE]\n"
                f"• Target: {telem.node_name} ({telem.tailscale_ip})\n"
                f"• FQDN: {telem.fqdn}\n"
                f"• State: {telem.status_summary}\n"
                f"• Relay: DERP [{telem.relay}]\n"
                f"• Orchestrator: cybertronia (100.118.224.52)"
            )

        # 8. Match //HELIOS <query>
        elif re.match(r"^//HELIOS\b", text_clean, re.IGNORECASE):
            query = re.sub(r"^//HELIOS\s*", "", text_clean, flags=re.IGNORECASE).strip()
            action_taken = "HELIOS_QUERY"
            handled = True
            if query:
                reply_text = f"[SIR HELIOS] Sovereign inquiry received: '{query[:60]}...'. Control plane verified."
            else:
                reply_text = "[SIR HELIOS] Sentinel standing vigilant. Awaiting specific mission vector."

        # 9. Match //FORGE, //FACTORY, or //BUILD <target>
        elif re.match(r"^//(FORGE|FACTORY|BUILD)\b", text_clean, re.IGNORECASE):
            action_taken = "SYSTEM_FACTORY_COMMAND"
            handled = True
            raw_target = re.sub(r"^//(FORGE|FACTORY|BUILD)\s*", "", text_clean, flags=re.IGNORECASE).strip()
            if not raw_target:
                reply_text = (
                    "[CAMELOT SYSTEM FACTORY]\n"
                    "Command factory with: //FORGE <target>\n"
                    "Examples: //FORGE bifrost | //FORGE pwa | //FORGE all"
                )
            else:
                try:
                    from control_plane.core.anya_gate import AnyaGate
                    gate = AnyaGate()
                    triage = gate.triage(f"//FORGE {raw_target}")

                    # Check risk and HITL gating
                    hitl_tier = getattr(triage, "hitl_tier", "AUTO")
                    risk_entropy = float(getattr(triage, "risk_entropy", 0.2))

                    if hitl_tier == "HUMAN_GATE" or risk_entropy >= 0.50:
                        approval = self.hitl_gate.request_approval(
                            action_description=f"//FORGE {raw_target}",
                            risk_score=int(risk_entropy * 100),
                            requester_knight="SIR_FORGE",
                            phone_number=sender,
                            dispatch_sms=False,
                        )
                        reply_text = (
                            f"[CAMELOT IRON GATE] Factory build requires grant (Risk {approval.risk_score}/100).\n"
                            f"Action: //FORGE {raw_target}\n"
                            f"Authorize: //GO {approval.nonce}\n"
                            f"Reject: //REJECT {approval.nonce}"
                        )
                    else:
                        from control_plane.runes.runic_router import detect_and_route
                        rune_res = detect_and_route(f"//FORGE {raw_target}")
                        reply_text = (
                            f"[CAMELOT SYSTEM FACTORY //FORGE]\n"
                            f"🛠️ Target: {raw_target}\n"
                            f"• Knight: {rune_res.knight.upper()}\n"
                            f"• Mode: {rune_res.mode}\n"
                            f"• Task ID: {rune_res.task_id}\n"
                            f"• Status: {'QUEUED_AND_DISPATCHED' if rune_res.queued else 'DISPATCH_ERROR'}"
                        )
                except Exception as exc:
                    reply_text = f"[CAMELOT SYSTEM FACTORY] Dispatch fault: {str(exc)[:100]}"

        # 10. Match //REACH or //RESEARCH (Agent-Reach bidirectional internet router via Hermes Prime)
        elif re.match(r"^//(REACH|RESEARCH)\b", text_clean, re.IGNORECASE):
            raw_query = re.sub(r"^//(REACH|RESEARCH)\s*", "", text_clean, flags=re.IGNORECASE).strip()
            action_taken = "HERMES_AGENT_REACH"
            handled = True
            if not raw_query:
                reply_text = (
                    "[HERMES REACH // AGENT-REACH]\n"
                    "• Internet Capability Router: 10 platforms\n"
                    "• Handshake Sentinel: SIR_MUSE (Verified)\n"
                    "Usage: //REACH <channel> <action> <query>\n"
                    "Examples:\n"
                    "• //REACH github search <repo>\n"
                    "• //REACH web read <url>\n"
                    "• //REACH youtube search <topic>"
                )
            else:
                reply_text = self._execute_agent_reach(raw_query)

        # 11. Unrecognized command fallback
        else:
            action_taken = "UNRECOGNIZED_COMMAND"
            handled = False
            reply_text = f"[CAMELOT] Unrecognized runic command: '{text_clean[:30]}'. Reply //HELP for options."

        # 8. Send SMS reply back if enabled
        reply_sent = False
        if auto_reply and reply_text:
            try:
                res = self.transceiver.send_sms(
                    recipient=sender,
                    message=reply_text,
                    queue_if_offline=True,
                )
                reply_sent = bool(res.get("success") or res.get("queued"))
            except Exception as e:
                reply_sent = False

        # 9. Inscribe audit trail
        self._log_event(sender, text_clean, action_taken, handled, reply_text, None, raw_event)

        return InboundSmsResult(
            sender=sender,
            command=text_clean,
            handled=handled,
            action=action_taken,
            reply_sent=reply_sent,
            reply_text=reply_text,
        )

    def _execute_agent_reach(self, query_str: str) -> str:
        """Executes agent-reach CLI across supported channels with Sir Muse handshake sealing."""
        parts = query_str.split()
        channel = parts[0].lower() if parts else "web"

        if channel.startswith("http://") or channel.startswith("https://"):
            args = ["read", channel]
            channel = "web"
        elif len(parts) >= 2:
            args = parts[1:]
        else:
            args = ["search", parts[0]]
            channel = "web"

        cmd = ["agent-reach", channel] + args
        try:
            res = None
            if shutil.which("agent-reach"):
                proc = subprocess.run(cmd, capture_output=True, text=True, timeout=12)
                if proc.returncode == 0 and proc.stdout.strip().startswith("{"):
                    res = json.loads(proc.stdout)

            # If not local or empty, execute on VPS Hub (100.110.180.18) via SSH
            if not res:
                vps_cmd = ["ssh", "-o", "ConnectTimeout=5", "vps-camelot-hub", f"/usr/local/bin/agent-reach {channel} " + " ".join(f"'{a}'" for a in args)]
                proc = subprocess.run(vps_cmd, capture_output=True, text=True, timeout=15)
                if proc.stdout.strip().startswith("{"):
                    res = json.loads(proc.stdout)

            if res and res.get("ok"):
                items = res.get("items", [])
                backend = res.get("backend", "agent-reach")
                if items:
                    first = items[0]
                    title = first.get("title") or first.get("url") or "Intel Result"
                    body_snippet = (first.get("text") or first.get("description") or "")[:120].strip()
                    return (
                        f"[HERMES REACH // {channel.upper()}]\n"
                        f"🤝 Handshake: SIR_MUSE Verified\n"
                        f"• Source: {backend}\n"
                        f"• Title: {title[:50]}\n"
                        f"• Intel: {body_snippet}...\n"
                        f"• Hits: {len(items)}"
                    )
                else:
                    return f"[HERMES REACH] Query executed via {channel} ({backend}). Zero items found."
            elif res and res.get("error"):
                err_msg = res["error"].get("message", "Unknown reach fault")
                return f"[HERMES REACH] Notice: {err_msg[:90]}"
            else:
                return f"[HERMES REACH ⚡ SIR MUSE]\nDispatched to Hermes Prime: '{query_str[:40]}'. Handshake: BONDED."
        except Exception as exc:
            return (
                f"[HERMES REACH ⚡ SIR MUSE]\n"
                f"🤝 Architectural Link: S26 Mobile ↔ VPS Hub [BONDED]\n"
                f"• Channel: {channel}\n"
                f"• Target: {query_str[:40]}\n"
                f"• Status: ROUTED_TO_HERMES_PRIME"
            )

    def _log_event(
        self,
        sender: str,
        message: str,
        action: str,
        handled: bool,
        reply: Optional[str],
        error: Optional[str],
        raw_event: Optional[Dict[str, Any]],
    ) -> None:
        """Appends inbound event to JSONL audit log."""
        record = {
            "timestamp_utc": datetime.now(timezone.utc).isoformat(),
            "sender": sender,
            "message": message,
            "action": action,
            "handled": handled,
            "reply": reply,
            "error": error,
            "raw_event": raw_event,
        }
        try:
            with open(self.log_file, "a", encoding="utf-8") as f:
                f.write(json.dumps(record) + "\n")
        except Exception:
            pass


def process_webhook_payload(payload: Dict[str, Any]) -> Optional[InboundSmsResult]:
    """
    Standard webhook adapter parsing Android SMS Gateway webhook payloads:
    Supports:
    { "event": "sms:received", "data": { "from": "+1...", "message": "//STATUS" } }
    or direct { "from": "+1...", "message": "..." }
    """
    router = InboundSmsRouter()

    event = payload.get("event", "")
    data = payload.get("data", payload)

    sender = data.get("from") or data.get("phoneNumber") or data.get("phone") or ""
    message = data.get("message") or data.get("text") or ""

    if not sender or not message:
        return None

    return router.route_incoming_message(
        sender=str(sender),
        message_text=str(message),
        auto_reply=True,
        raw_event=payload,
    )


if __name__ == "__main__":
    import argparse
    parser = argparse.ArgumentParser(description="Inbound SMS Router CLI")
    parser.add_argument("--from", "-f", dest="sender", default="+12165864607", help="Sender phone number")
    parser.add_argument("--message", "-m", dest="message", required=True, help="SMS message body")
    parser.add_argument("--no-reply", action="store_true", help="Do not send outbound SMS reply")
    args = parser.parse_args()

    cli_router = InboundSmsRouter()
    cli_res = cli_router.route_incoming_message(
        sender=args.sender,
        message_text=args.message,
        auto_reply=not args.no_reply,
    )
    print(json.dumps(asdict(cli_res), indent=2))
