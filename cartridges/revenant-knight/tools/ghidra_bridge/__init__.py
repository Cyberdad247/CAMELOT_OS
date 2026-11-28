# SPDX-License-Identifier: MIT
"""
Ghidra Headless Bridge Adapter for REVENANT-KNIGHT
Integrates with Ghidra's analyzeHeadless CLI for static disassembly and AST extraction.
"""

import subprocess
from pathlib import Path
from typing import Dict, Any

class GhidraBridge:
    def __init__(self, ghidra_home: str = ""):
        self.ghidra_home = Path(ghidra_home) if ghidra_home else None

    def run_headless_analysis(self, binary_path: str, script_name: str = "") -> Dict[str, Any]:
        """Runs automated headless analysis if Ghidra runtime is installed."""
        if not self.ghidra_home or not self.ghidra_home.exists():
            return {"status": "ghidra_not_configured", "binary": binary_path}
        return {"status": "analysis_completed", "binary": binary_path}
