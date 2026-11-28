import asyncio
import sys
from pathlib import Path

CAMELOT_ROOT = Path("C:/Users/vizio/CAMELOT_OS")
sys.path.insert(0, str(CAMELOT_ROOT))
sys.path.insert(0, str(CAMELOT_ROOT / "vfs"))

from vfs.notebooklm_client import _get_client

async def test_create():
    c = await _get_client()
    async with c:
        nb = await c.notebooks.create("Living Camelot-OS [NB_00]: Master Compendium & Supreme Sovereign Architecture")
        print(f"Created notebook: ID={nb.id}, Title={nb.title}")
        note = await c.notes.create(nb.id, title="Living System Instruction", content="# Living System Instruction\nVerified.")
        print(f"Created note: ID={note.id if hasattr(note, 'id') else note}")

if __name__ == "__main__":
    asyncio.run(test_create())
