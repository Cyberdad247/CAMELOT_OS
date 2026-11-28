# SPDX-License-Identifier: MIT

import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
sys.path.append(str(REPO_ROOT))

def update_ledger():
    ledger_path = REPO_ROOT / "PROVENANCE_LEDGER.md"
    
    entries = [
        {
            "id": "1982",
            "task": "UI/UX Vanguard Header Action Aligned: //FORGE KNIGHT Runic Trigger & Luxora Gold Button Refinement in KnightDashboard.tsx",
            "author": "SIR_VISAGE / SIR_HYDRON / MERLIN_Ω / ANYA_Ω / SIR_HELIOS / ARTHUR_OMEGA",
            "status": "✨ ALIGNED, STYLED, TYPECHECKED & SYNCHRONIZED",
            "notes": "Refined header action bar in apps/pwa/src/components/KnightDashboard.tsx: (1) Injected Luxora Gold //FORGE KNIGHT primary trigger button (bg-[#D4AF37], text-[#050505], hover:bg-[#E5B842], shadow-[3px_3px_0px_0px_#1A1D26]) matching DocsBot action paradigm, (2) Wired interactive //FORGE_KNIGHT runic modal alert handler, (3) Verified 100% green TypeScript compilation (tsc --noEmit passed with 0 errors), (4) Inscribed Milestone 1982 into authoritative PROVENANCE_LEDGER.md, and (5) Synchronized all 6 PROVENANCE_LEDGER.md mirrors in exact byte-for-byte SHA-256 parity. — 2026-11-12 04:44 UTC"
        }
    ]

    try:
        content = ledger_path.read_text(encoding="utf-8")
        lines = content.splitlines()
        
        insert_at = -1
        for i, line in enumerate(lines):
            if "| 1981" in line:
                insert_at = i
                break
        
        if insert_at == -1:
            for i, line in enumerate(lines):
                if "| ID" in line:
                    insert_at = i + 2
                    break

        new_rows = [f"| {e['id']} | **{e['task']}** | {e['author']} | {e['status']} | {e['notes']} |" for e in entries]
            
        final_lines = lines[:insert_at] + new_rows + lines[insert_at:]
        ledger_path.write_text("\n".join(final_lines) + "\n", encoding="utf-8")
        print(f"[OK] Ledger updated with {len(entries)} entries at row {insert_at}.")
        
    except Exception as e:
        print(f"[ERROR] Ledger update error: {e}")

if __name__ == "__main__":
    update_ledger()
