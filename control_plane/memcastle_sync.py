#!/usr/bin/env python3
# SPDX-License-Identifier: MIT
"""Compatibility shim — canonical implementation lives in control_plane/infra/memcastle_sync.py."""
from __future__ import annotations

from pathlib import Path

_CANONICAL = Path(__file__).resolve().parent / "infra" / "memcastle_sync.py"
__file__ = str(_CANONICAL)
exec(compile(_CANONICAL.read_text(encoding="utf-8"), str(_CANONICAL), "exec"), globals())
