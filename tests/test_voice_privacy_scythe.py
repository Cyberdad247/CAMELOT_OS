# SPDX-License-Identifier: MIT
# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
"""Unit tests for VoicePrivacyScythe & Telephony Compliance Engine."""

from pathlib import Path

import pytest

from control_plane.security.voice_privacy_scythe import (
    VoicePrivacyScythe,
    luhn_checksum_valid,
)


@pytest.fixture
def privacy_scythe(tmp_path: Path):
    audit_file = tmp_path / "privacy_audit.jsonl"
    return VoicePrivacyScythe(audit_log=audit_file)


def test_luhn_checksum_validation():
    # Valid Visa card number test vector
    assert luhn_checksum_valid("4532015112830366") is True
    # Valid Mastercard test vector
    assert luhn_checksum_valid("5500000000000004") is True
    # Corrupted last digit fails
    assert luhn_checksum_valid("4532015112830367") is False
    # Non-card lengths fail
    assert luhn_checksum_valid("12345") is False
    assert luhn_checksum_valid("123456789012345678901") is False


def test_scrub_transcript_redacts_cards_and_ssn(privacy_scythe: VoicePrivacyScythe):
    raw_text = (
        "Hello, my card is 4532-0151-1283-0366 and my SSN is 123-45-6789. "
        "Also my phone is +1-555-123-4567."
    )
    scrubbed, meta = privacy_scythe.scrub_transcript(raw_text, call_id="call_test_99")

    assert "[REDACTED-CARD]" in scrubbed
    assert "[REDACTED-SSN]" in scrubbed
    assert "4532-0151-1283-0366" not in scrubbed
    assert "123-45-6789" not in scrubbed
    # Phone number is preserved
    assert "+1-555-123-4567" in scrubbed

    assert meta["cards_redacted"] == 1
    assert meta["ssns_redacted"] == 1
    assert meta["scrubbed"] is True
    assert meta["call_id"] == "call_test_99"

    # Verify audit receipt file was written
    assert privacy_scythe.audit_log.exists()
    content = privacy_scythe.audit_log.read_text(encoding="utf-8")
    assert "PCI_PII_PRIVACY_SCYTHE_RECEIPT" in content
    assert "call_test_99" in content


def test_scrub_transcript_leaves_clean_text_untouched(privacy_scythe: VoicePrivacyScythe):
    clean_text = "Good morning, I would like to schedule a service consultation for tomorrow."
    scrubbed, meta = privacy_scythe.scrub_transcript(clean_text)

    assert scrubbed == clean_text
    assert meta["cards_redacted"] == 0
    assert meta["ssns_redacted"] == 0
    assert meta["scrubbed"] is False


def test_generate_consent_disclosure_dialplan():
    # Opt-in dialplan
    dialplan_optin = VoicePrivacyScythe.generate_consent_disclosure_dialplan("support_queue", consent_type="opt_in")
    assert "[sub-privacy-consent-support_queue]" in dialplan_optin
    assert "MixMonitor(${UNIQUEID}.wav,B(15))" in dialplan_optin
    assert "CONSENT_DIGIT" in dialplan_optin
    assert "AUDIO_CONSENT=GRANTED" in dialplan_optin

    # Standard disclosure dialplan
    dialplan_disclose = VoicePrivacyScythe.generate_consent_disclosure_dialplan("sales_queue", consent_type="disclose_only")
    assert "[sub-privacy-consent-sales_queue]" in dialplan_disclose
    assert "AUDIO_CONSENT=DISCLOSED" in dialplan_disclose
    assert "MixMonitor(${UNIQUEID}.wav,B(15))" in dialplan_disclose
