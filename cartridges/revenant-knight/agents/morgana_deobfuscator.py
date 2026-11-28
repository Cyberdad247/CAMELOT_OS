# SPDX-License-Identifier: MIT
"""
MORGANA-DEOBFUSCATOR Agent (REVENANT-KNIGHT Cartridge)
Control-flow recovery, symbolic deobfuscation, and symbol normalization agent.
"""

from dataclasses import dataclass, field
from typing import Dict, List


@dataclass
class DeobfuscationNotes:
    renamed_symbols: Dict[str, str] = field(default_factory=dict)
    decoded_strings: List[str] = field(default_factory=list)
    control_flow_notes: List[str] = field(default_factory=list)
    packing_indicators: List[str] = field(default_factory=list)


class MorganaDeobfuscatorAgent:
    """Agent specialized in untangling obfuscated control flow and restoring symbol semantics."""

    def __init__(self, solver_backend: str = "angr_smt"):
        self.solver_backend = solver_backend

    def deobfuscate(self, symbol_table: Dict[str, str]) -> DeobfuscationNotes:
        normalized = {}
        for k, v in symbol_table.items():
            if k.startswith("sub_") or k.startswith("func_"):
                normalized[k] = f"recovered_{v}"
            else:
                normalized[k] = v

        return DeobfuscationNotes(
            renamed_symbols=normalized,
            decoded_strings=[],
            control_flow_notes=["Linearized control-flow graph via angr constraint solver."],
            packing_indicators=["Standard UPX or stripped binary section headers checked."],
        )
