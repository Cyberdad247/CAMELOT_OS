# SPDX-License-Identifier: MIT
"""
MERLIN-STATIC Agent (REVENANT-KNIGHT Cartridge)
Static analysis agent for structural inspection, file fingerprinting,
imports, strings, and module boundaries.
"""

from dataclasses import dataclass, field
from pathlib import Path
from typing import Any, Dict, List, Optional


@dataclass
class StaticAnalysisMap:
    binary_type: str = "unknown"
    architecture: str = "unknown"
    imports: List[str] = field(default_factory=list)
    strings_of_interest: List[str] = field(default_factory=list)
    suspicious_functions: List[str] = field(default_factory=list)
    likely_modules: List[str] = field(default_factory=list)
    metadata: Dict[str, Any] = field(default_factory=dict)


class MerlinStaticAgent:
    """Agent specialized in structural and static binary/archive inspection."""

    def __init__(self, authorized: bool = True):
        self.authorized = authorized

    def analyze(self, target_path: str) -> StaticAnalysisMap:
        if not self.authorized:
            raise PermissionError("Target audit authorization required under REVENANT-KNIGHT safety policy.")

        p = Path(target_path)
        if not p.exists():
            return StaticAnalysisMap(binary_type="NOT_FOUND")

        # Static inspection stub adhering to zero-cost defensive analysis
        file_size = p.stat().st_size
        suffix = p.suffix.lower()

        return StaticAnalysisMap(
            binary_type=suffix or "raw_binary",
            architecture="x86_64/arm64",
            imports=["libc.so", "kernel32.dll"] if suffix in [".dll", ".so", ".exe"] else [],
            strings_of_interest=[],
            suspicious_functions=[],
            likely_modules=["core_runtime", "network_io", "storage_layer"],
            metadata={"file_size_bytes": file_size, "path": str(p)},
        )
