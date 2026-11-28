# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
"""Voice Privacy Scythe & Telephony Compliance Engine.
=============================================================================
Assimilated from: AiPBX (GDPR, KVKK, FCC/TCPA, and PCI-DSS v4.0 Compliance Engine)
Authority: ANYA_Ω (Modality Hypervisor) & SIR_SENTINEL (Zero-Trust Leases)

Features:
1. Real-time Luhn Algorithm (Mod 10) payment card redaction -> [REDACTED-CARD]
2. US SSN / sensitive identification redaction -> [REDACTED-SSN]
3. Pre-call consent disclosure dialplan injector ([sub-privacy-consent])
4. Periodic recording beep generation (MixMonitor B(15))
5. Cryptographic audit receipt emission to 03_VAULT/runtime_state/open_notebook/
"""

from __future__ import annotations

import hashlib
import json
import re
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Dict, List, Optional, Tuple

REPO_ROOT = Path(__file__).resolve().parents[2]
AUDIT_LOG_PATH = REPO_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "privacy_scrub_audit.jsonl"


def luhn_checksum_valid(card_num_str: str) -> bool:
    """Validates whether a string of digits passes Luhn's formula (Mod 10)."""
    digits = [int(c) for c in card_num_str if c.isdigit()]
    if len(digits) < 13 or len(digits) > 19:
        return False
    checksum = 0
    reverse_digits = digits[::-1]
    for i, digit in enumerate(reverse_digits):
        if i % 2 == 1:
            doubled = digit * 2
            checksum += doubled - 9 if doubled > 9 else doubled
        else:
            checksum += digit
    return checksum % 10 == 0


class VoicePrivacyScythe:
    """Autonomous PCI-DSS & GDPR/KVKK Scythe for live audio transcripts and dialplans."""

    CARD_PATTERN = re.compile(r"\b(?:\d[ -]*?){13,19}\b")
    SSN_PATTERN = re.compile(r"\b\d{3}-\d{2}-\d{4}\b")

    def __init__(self, audit_log: Optional[Path] = None):
        self.audit_log = audit_log or AUDIT_LOG_PATH
        self.audit_log.parent.mkdir(parents=True, exist_ok=True)

    def scrub_transcript(self, text: str, call_id: Optional[str] = None) -> Tuple[str, Dict[str, Any]]:
        """
        Scrub credit card numbers and SSNs from text.
        Emits an immutable audit receipt if sensitive data was scrubbed.
        """
        if not text:
            return "", {"cards_redacted": 0, "ssns_redacted": 0, "scrubbed": False}

        cards_found = 0
        ssns_found = 0

        def _replace_card(match: re.Match) -> str:
            nonlocal cards_found
            raw = match.group(0)
            digits_only = re.sub(r"\D", "", raw)
            if luhn_checksum_valid(digits_only):
                cards_found += 1
                return "[REDACTED-CARD]"
            return raw

        scrubbed_cards = self.CARD_PATTERN.sub(_replace_card, text)

        def _replace_ssn(match: re.Match) -> str:
            nonlocal ssns_found
            ssns_found += 1
            return "[REDACTED-SSN]"

        final_text = self.SSN_PATTERN.sub(_replace_ssn, scrubbed_cards)
        was_scrubbed = (cards_found > 0) or (ssns_found > 0)

        meta = {
            "call_id": call_id or f"call_{int(time.time())}",
            "cards_redacted": cards_found,
            "ssns_redacted": ssns_found,
            "scrubbed": was_scrubbed,
            "timestamp": datetime.now(timezone.utc).isoformat(),
        }

        if was_scrubbed:
            self._write_audit_receipt(meta, original_len=len(text), scrubbed_len=len(final_text))

        return final_text, meta

    def _write_audit_receipt(self, meta: Dict[str, Any], original_len: int, scrubbed_len: int) -> None:
        receipt = {
            "receipt_type": "PCI_PII_PRIVACY_SCYTHE_RECEIPT",
            "metadata": meta,
            "delta_chars": scrubbed_len - original_len,
            "hash": hashlib.sha256(json.dumps(meta, sort_keys=True).encode("utf-8")).hexdigest(),
        }
        try:
            with open(self.audit_log, "a", encoding="utf-8") as f:
                f.write(json.dumps(receipt) + "\n")
        except Exception:
            pass

    @staticmethod
    def generate_consent_disclosure_dialplan(app_id: str, consent_type: str = "opt_in") -> str:
        """
        Generates an Asterisk 22 dialplan sub-routine [sub-privacy-consent]
        implementing pre-call disclosure, call recording beeps, and consent branching.
        """
        beep_interval_sec = 15
        dialplan = f"""
; ==============================================================================
; CAMELOT-OS TELEPHONY COMPLIANCE DIALPLAN // [sub-privacy-consent-{app_id}]
; Enforces GDPR/KVKK Pre-Call Disclosure & Periodic Recording Beeps (B(15))
; ==============================================================================
[sub-privacy-consent-{app_id}]
exten => s,1,NoOp(Privacy & Telephony Compliance Verification: {consent_type})
 same => n,Answer()
 same => n,Playback(custom/privacy-call-recorded-disclosure)
"""
        if consent_type == "opt_in":
            dialplan += f""" same => n,Read(CONSENT_DIGIT,custom/privacy-press-1-to-consent,1,,,5)
 same => n,GotoIf($["${{CONSENT_DIGIT}}" == "1"]?authorized:denied)
 same => n(authorized),Set(AUDIO_CONSENT=GRANTED)
 same => n,MixMonitor(${{UNIQUEID}}.wav,B({beep_interval_sec}))
 same => n,Return()
 same => n(denied),Set(AUDIO_CONSENT=REFUSED)
 same => n,Playback(custom/privacy-call-terminated)
 same => n,Hangup()
"""
        else:
            dialplan += f""" same => n,Set(AUDIO_CONSENT=DISCLOSED)
 same => n,MixMonitor(${{UNIQUEID}}.wav,B({beep_interval_sec}))
 same => n,Return()
"""
        return dialplan.strip()
