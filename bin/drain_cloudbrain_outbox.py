#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""
Drain CloudBrain Outbox Buffer
==============================
Flushes all buffered notes, sources, and Graphify triplets from
03_VAULT/runtime_state/cloudbrain_outbox.jsonl into Google NotebookLM.
"""

import asyncio
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))
sys.path.insert(0, str(ROOT / "vfs"))

from vfs.cloudbrain_outbox import CloudBrainOutbox


async def main():
    outbox = CloudBrainOutbox()
    pending = outbox.pending_count()
    print(f"==================================================")
    print(f"📦 CLOUDBRAIN RESILIENT OUTBOX FLUSH")
    print(f"• Pending Items in Buffer: {pending}")
    print(f"==================================================")

    if pending == 0:
        print("Outbox is empty. Nothing to flush.")
        return

    print("Flushing pending payloads to NotebookLM...")
    result = await outbox.flush()
    print(f"\nResult:")
    print(f"• Status    : {result.get('status')}")
    print(f"• Processed : {result.get('processed')}")
    print(f"• Succeeded : {result.get('succeeded')}")
    print(f"• Failed    : {result.get('failed')}")
    print(f"• Remaining : {outbox.pending_count()}")
    print(f"==================================================")


if __name__ == "__main__":
    asyncio.run(main())
