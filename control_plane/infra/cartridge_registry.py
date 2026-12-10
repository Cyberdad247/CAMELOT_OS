"""Unified CartridgeRegistry across Camelot-OS's three cartridge trees.

Scans and indexes:
1. ``cartridges/<dir>`` (``tree="code"``, ignoring ``__pycache__``)
2. ``.camelot/cartridges/*.md`` (``tree="prompt"``)
3. ``03_VAULT/runtime_state/open_notebook/cartridges/nb_*`` (``tree="web5"``)
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path
from typing import Any, Optional

_SKIP_DIRS = frozenset({"__pycache__", "node_modules", ".git", ".venv", "venv"})


@dataclass
class CartridgeEntry:
    """Metadata record for a single discovered cartridge."""

    id: str
    name: str
    tree: str  # "code" | "prompt" | "web5"
    path: str
    has_blueprint: bool = False
    size_bytes: int = 0


def _dir_size_bytes(directory: Path) -> int:
    """Compute total byte size of regular files under *directory*."""
    total = 0
    try:
        for root_str, dirnames, filenames in os.walk(directory):
            dirnames[:] = [d for d in dirnames if d not in _SKIP_DIRS]
            for fname in filenames:
                try:
                    total += os.stat(os.path.join(root_str, fname)).st_size
                except OSError:
                    continue
    except OSError:
        return 0
    return total


class CartridgeRegistry:
    """Unified discovery and lookup registry for all 3 Camelot-OS cartridge trees."""

    def __init__(self, root: Path | None = None) -> None:
        self.root: Path = (
            Path(root) if root is not None else Path(__file__).resolve().parents[2]
        )

    def discover(self) -> list[CartridgeEntry]:
        """Scan all three cartridge trees and return discovered entries."""
        entries: list[CartridgeEntry] = []

        # 1. Code cartridges: cartridges/<subdir> (excluding __pycache__)
        code_dir = self.root / "cartridges"
        if code_dir.is_dir():
            for child in sorted(code_dir.iterdir(), key=lambda p: p.name.lower()):
                if not child.is_dir() or child.name == "__pycache__":
                    continue
                entries.append(
                    CartridgeEntry(
                        id=f"code:{child.name}",
                        name=child.name,
                        tree="code",
                        path=str(child),
                        has_blueprint=(child / "blueprint.md").exists(),
                        size_bytes=_dir_size_bytes(child),
                    )
                )

        # 2. Prompt cartridges: .camelot/cartridges/*.md
        prompt_dir = self.root / ".camelot" / "cartridges"
        if prompt_dir.is_dir():
            for md_file in sorted(prompt_dir.glob("*.md"), key=lambda p: p.name.lower()):
                if not md_file.is_file():
                    continue
                try:
                    size = md_file.stat().st_size
                except OSError:
                    size = 0
                entries.append(
                    CartridgeEntry(
                        id=f"prompt:{md_file.stem}",
                        name=md_file.stem,
                        tree="prompt",
                        path=str(md_file),
                        has_blueprint=False,
                        size_bytes=size,
                    )
                )

        # 3. Web5 / Open Notebook cartridges: 03_VAULT/runtime_state/open_notebook/cartridges/nb_*
        web5_dir = (
            self.root / "03_VAULT" / "runtime_state" / "open_notebook" / "cartridges"
        )
        if web5_dir.is_dir():
            for nb_dir in sorted(web5_dir.glob("nb_*"), key=lambda p: p.name.lower()):
                if not nb_dir.is_dir():
                    continue
                entries.append(
                    CartridgeEntry(
                        id=f"web5:{nb_dir.name}",
                        name=nb_dir.name,
                        tree="web5",
                        path=str(nb_dir),
                        has_blueprint=(nb_dir / "blueprint.md").exists(),
                        size_bytes=_dir_size_bytes(nb_dir),
                    )
                )

        return entries

    def get(self, cartridge_id: str) -> Optional[CartridgeEntry]:
        """Case-insensitive lookup by cartridge ``id`` or ``name``."""
        needle = cartridge_id.strip().lower()
        if not needle:
            return None
        for entry in self.discover():
            if entry.id.lower() == needle or entry.name.lower() == needle:
                return entry
        return None

    def search(self, query: str) -> list[CartridgeEntry]:
        """Case-insensitive substring search across ``id``, ``name``, and ``tree``."""
        needle = query.strip().lower()
        entries = self.discover()
        if not needle:
            return entries
        return [
            entry
            for entry in entries
            if needle in entry.id.lower()
            or needle in entry.name.lower()
            or needle in entry.tree.lower()
        ]

    def summary(self) -> dict[str, Any]:
        """Return total cartridge count and per-tree breakdown."""
        entries = self.discover()
        counts: dict[str, int] = {"code": 0, "prompt": 0, "web5": 0}
        for entry in entries:
            if entry.tree in counts:
                counts[entry.tree] += 1
        return {
            "total": len(entries),
            "code": counts["code"],
            "prompt": counts["prompt"],
            "web5": counts["web5"],
            "by_tree": dict(counts),
        }
