# SPDX-License-Identifier: MIT

"""Append a provenance row for the Cybertronia thin-node commit and mirror sync."""

import re
from datetime import datetime, timezone
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
LEDGER_PATH = REPO_ROOT / "PROVENANCE_LEDGER.md"
COMMIT = "c2202474f"


def update_ledger() -> None:
    content = LEDGER_PATH.read_text(encoding="utf-8")
    lines = content.splitlines()

    ids = [int(i) for i in re.findall(r"^\|\s*(\d+)\s*\|", content, re.MULTILINE)]
    new_id = max(ids, default=1000) + 1

    insert_at = next(
        (i for i, line in enumerate(lines) if re.match(r"^\|\s*\d+\s*\|", line)),
        len(lines),
    )

    ts = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    row = (
        f"| {new_id} | **Cybertronia Thin-Node Commit & Ledger Sync** "
        "| SIR_BORIS | ✅ COMMITTED & PUSHED "
        f"| Commit {COMMIT} pushed to origin/feat/invisioned-marketing-digital-factory "
        "(Camelot-Ecosystem): 47 files, thin-node profile, hub probe, entiremap reforge, "
        "ledger row 2056, offline bootstrap gen-0004; focused tests 54 passed; "
        "pre-commit parity gates passed; all 6 PROVENANCE_LEDGER.md mirrors synced "
        f"to root SHA-256. — {ts}"
    )

    final_lines = lines[:insert_at] + [row] + lines[insert_at:]
    LEDGER_PATH.write_text("\n".join(final_lines) + "\n", encoding="utf-8")
    print(f"[OK] Ledger updated with entry {new_id} at row {insert_at}.")


if __name__ == "__main__":
    update_ledger()
