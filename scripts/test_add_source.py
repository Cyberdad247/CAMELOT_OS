import asyncio
import sys
from pathlib import Path

CAMELOT_ROOT = Path("C:/Users/vizio/CAMELOT_OS")
sys.path.insert(0, str(CAMELOT_ROOT))
sys.path.insert(0, str(CAMELOT_ROOT / "vfs"))

from vfs.notebooklm_client import _get_client

async def test_add():
    c = await _get_client()
    nb_id = "c330e90e-74de-4f1c-b578-9431f219273e"
    sys_file = CAMELOT_ROOT / "03_VAULT" / "runtime_state" / "open_notebook" / "cartridges" / "nb_00_compendium" / "system_instruction.md"
    content = sys_file.read_text(encoding="utf-8")
    async with c:
        src = await c.sources.add_text(nb_id, title="00_LIVING_CARTRIDGE_SYSTEM_INSTRUCTIONS.md", content=content, wait=False)
        print("Successfully added source:", src.id if hasattr(src, "id") else src)

if __name__ == "__main__":
    asyncio.run(test_add())
