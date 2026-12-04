# SPDX-License-Identifier: MIT
"""Modular domain handlers extracted from control_plane.runes.runic_router."""

from __future__ import annotations

import os
import sys
from pathlib import Path

DEFAULT_CAMELOT_HOME = Path(os.environ.get("CAMELOT_HOME", Path(__file__).resolve().parents[3]))


def get_camelot_home() -> Path:
    """Resolve CAMELOT_HOME dynamically so monkeypatches on runic_router.CAMELOT_HOME propagate."""
    router = sys.modules.get("control_plane.runes.runic_router")
    if router is not None and hasattr(router, "CAMELOT_HOME"):
        return Path(router.CAMELOT_HOME)
    return DEFAULT_CAMELOT_HOME


def get_hub_tailnet_ip() -> str:
    """Resolve _hub_tailnet_ip dynamically from runic_router (or fallback)."""
    router = sys.modules.get("control_plane.runes.runic_router")
    if router is not None and hasattr(router, "_hub_tailnet_ip"):
        return str(router._hub_tailnet_ip())
    return os.environ.get("CAMELOT_HUB_TAILNET_IP", "100.110.180.18")
