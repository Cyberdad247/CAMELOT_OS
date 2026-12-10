# Copyright (c) 2026 Invisioned Marketing Inc. All rights reserved.
# Canonical re-export shim — single source of truth lives in 01_KERNEL/memory/hybrid_worldtree_architecture.py
"""Compatibility shim re-exporting HybridMemoryRouter from 01_KERNEL/memory."""

from __future__ import annotations

import importlib.util
from pathlib import Path

_CANONICAL_PATH = Path(__file__).resolve().parent.parent / "01_KERNEL" / "memory" / "hybrid_worldtree_architecture.py"
_spec = importlib.util.spec_from_file_location("_canonical_hybrid_worldtree_architecture", _CANONICAL_PATH)
assert _spec and _spec.loader
_mod = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_mod)

CAMELOT_ROOT = _mod.CAMELOT_ROOT
BoundedLRUCache = _mod.BoundedLRUCache
HybridMemoryRouter = _mod.HybridMemoryRouter

__all__ = ["CAMELOT_ROOT", "BoundedLRUCache", "HybridMemoryRouter"]
