import asyncio
import json
import sys
from pathlib import Path

CAMELOT_ROOT = Path("C:/Users/vizio/CAMELOT_OS")
sys.path.insert(0, str(CAMELOT_ROOT))
sys.path.insert(0, str(CAMELOT_ROOT / "vfs"))

from vfs.notebooklm_client import _get_client

async def main():
    c = await _get_client()
    nb_id = "a0a4bfb9-e847-4c38-be39-7aee398f0795"
    async with c:
        nb = await c.notebooks.get(nb_id)
        srcs = await c.sources.list(nb_id)
        notes = await c.notes.list(nb_id)
        print(f"World Tree Notebook: ID={nb.id}, Title='{nb.title}'")
        print(f"Total Sources: {len(srcs)}")
        for s in srcs[:10]:
            print(f"  [SRC] {s.id} -> {s.title}")
        print(f"Total Notes: {len(notes)}")
        for n in notes[:10]:
            print(f"  [NOTE] {n.id} -> {n.title}")

if __name__ == "__main__":
    asyncio.run(main())
