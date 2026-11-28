# SPDX-License-Identifier: MIT
"""
Tests for Carrier-Safe Batch SMS Dispatcher (control_plane/mesh/batch_sms_dispatcher.py)
"""

import json
import os
import tempfile
import time
from pathlib import Path
from unittest.mock import MagicMock

import pytest

from control_plane.mesh.batch_sms_dispatcher import (
    BatchJob,
    BatchRecipient,
    BatchSmsDispatcher,
    render_template,
)


@pytest.fixture
def temp_store_dir():
    with tempfile.TemporaryDirectory() as tmpdir:
        yield Path(tmpdir)


def test_render_template_basic_and_missing():
    template = "Hello {name}, your balance is {balance} for account {acct}."
    vars_dict = {"name": "Alice", "balance": "$50"}
    rendered = render_template(template, vars_dict)
    assert rendered == "Hello Alice, your balance is $50 for account {acct}."


def test_create_and_load_batch(temp_store_dir):
    dispatcher = BatchSmsDispatcher(store_dir=temp_store_dir)
    recipients = [
        {"phone_number": "+12165864607", "variables": {"name": "User 1"}},
        {"phone_number": "+12165550100", "variables": {"name": "User 2"}},
    ]
    batch = dispatcher.create_batch(
        template="Hi {name}!",
        recipients_data=recipients,
        pacing_seconds=0.1,
        sim_slot=1,
    )

    assert batch.batch_id.startswith("batch_")
    assert len(batch.recipients) == 2
    assert batch.recipients[0].phone_number == "+12165864607"
    assert batch.recipients[1].variables["name"] == "User 2"
    assert batch.status == "QUEUED"

    # Verify atomic disk load
    loaded = dispatcher.load_batch(batch.batch_id)
    assert loaded is not None
    assert loaded.batch_id == batch.batch_id
    assert len(loaded.recipients) == 2


def test_execute_batch_dry_run(temp_store_dir):
    dispatcher = BatchSmsDispatcher(store_dir=temp_store_dir)
    recipients = [
        "+12165864607",
        "+12165550101",
        "+12165550102",
    ]
    batch = dispatcher.create_batch(
        template="System notification alert",
        recipients_data=recipients,
        pacing_seconds=0.01,
    )
    # Reduce jitter and cooldown for fast testing
    batch.jitter_min = 0.001
    batch.jitter_max = 0.002
    batch.burst_cooldown = 0.01
    dispatcher.save_batch(batch)

    progress_records = []
    def on_progress(rec, curr, total):
        progress_records.append((curr, rec.status, rec.message_id))

    result = dispatcher.execute_batch(batch.batch_id, progress_callback=on_progress, dry_run=True)

    assert result.status == "COMPLETED"
    assert len(progress_records) == 3
    for r in result.recipients:
        assert r.status == "SENT"
        assert r.message_id.startswith("dry_run_")


def test_execute_batch_mock_transceiver_with_failure(temp_store_dir):
    mock_transceiver = MagicMock()
    # First succeeds, second fails, third succeeds
    mock_transceiver.send_sms.side_effect = [
        {"success": True, "msg_id": "gw_msg_001", "response_body": '{"id":"gw_msg_001"}'},
        {"success": False, "msg_id": "gw_msg_002", "error": "SIM carrier rejected"},
        {"success": True, "msg_id": "gw_msg_003", "response_body": '{"id":"gw_msg_003"}'},
    ]

    dispatcher = BatchSmsDispatcher(transceiver=mock_transceiver, store_dir=temp_store_dir)
    recipients = [
        {"phone": "+12165864601", "name": "One"},
        {"phone": "+12165864602", "name": "Two"},
        {"phone": "+12165864603", "name": "Three"},
    ]
    batch = dispatcher.create_batch(
        template="Msg to {name}",
        recipients_data=recipients,
        pacing_seconds=0.01,
    )
    batch.jitter_min = 0.001
    batch.jitter_max = 0.002
    dispatcher.save_batch(batch)

    result = dispatcher.execute_batch(batch.batch_id)

    assert result.status == "PARTIAL_FAILURE"
    assert result.recipients[0].status == "SENT"
    assert result.recipients[0].message_id == "gw_msg_001"
    assert result.recipients[1].status == "FAILED"
    assert "SIM carrier rejected" in result.recipients[1].error
    assert result.recipients[2].status == "SENT"
    assert result.recipients[2].message_id == "gw_msg_003"


def test_crash_recovery_skips_completed(temp_store_dir):
    mock_transceiver = MagicMock()
    mock_transceiver.send_sms.return_value = {
        "success": True,
        "msg_id": "gw_msg_resume",
        "response_body": '{"id":"gw_msg_resume"}',
    }

    dispatcher = BatchSmsDispatcher(transceiver=mock_transceiver, store_dir=temp_store_dir)
    batch = dispatcher.create_batch(
        template="Alert",
        recipients_data=["+111", "+222", "+333"],
        pacing_seconds=0.01,
    )
    batch.jitter_min = 0.001
    batch.jitter_max = 0.002

    # Simulate that +111 was already sent before crash
    batch.recipients[0].status = "SENT"
    batch.recipients[0].message_id = "pre_crash_msg_id"
    dispatcher.save_batch(batch)

    result = dispatcher.execute_batch(batch.batch_id)

    assert result.status == "COMPLETED"
    assert result.recipients[0].message_id == "pre_crash_msg_id"
    # mock_transceiver should only be called twice (for +222 and +333)
    assert mock_transceiver.send_sms.call_count == 2
