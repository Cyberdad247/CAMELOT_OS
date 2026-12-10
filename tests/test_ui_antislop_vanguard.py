# SPDX-License-Identifier: MIT
"""Unit tests for Camelot Anti-Slop UI/UX Vanguard (Waves A, B, C)."""

from __future__ import annotations

import json
from pathlib import Path

from scripts import check_ui_antislop as antislop


def test_antislop_linter_catches_cliches_gradients_and_svg_viewbox() -> None:
    sample = """
    <section className="bg-gradient-to-r from-purple-500 to-pink-500">
      <h1>Revolutionize your workflow with AI</h1>
      <svg width="24" height="24"><circle cx="12" cy="12" r="10" /></svg>
      <img src="/hero.png" />
    </section>
    """
    findings = antislop.audit_text(sample, "demo.tsx")
    rules = {f["rule"] for f in findings}
    assert "ANTI_SLOP_COPY" in rules
    assert "ANTI_SLOP_GRADIENT" in rules
    assert "LOGO_SVG_VIEWBOX" in rules
    assert "A11Y_IMG_ALT" in rules


def test_excalibur_launch_reel_passes_antislop_with_zero_findings() -> None:
    reel = Path("apps/excalibur-s26-orb/public/motion/excalibur-launch-reel.html")
    assert reel.exists()
    res = antislop.scan_paths([reel])
    assert res["ok"] is True
    assert res["error_count"] == 0
    assert res["warning_count"] == 0


def test_vanguard_skill_and_awwwards_mcp_registered() -> None:
    skill = Path(".agents/skills/camelot-anti-slop-vanguard/SKILL.md")
    assert skill.exists()
    text = skill.read_text(encoding="utf-8")
    assert "Luxora Gold #D4AF37" in text
    assert "awwwards-mcp" in text

    mcp_cfg = Path(r"C:\Users\vizio\.gemini\config\mcp_config.json")
    if mcp_cfg.exists():
        data = json.loads(mcp_cfg.read_text(encoding="utf-8"))
        assert "awwwards-mcp" in data.get("mcpServers", {})


def test_root_design_md_and_excalibur_zero_warning_scan() -> None:
    design_md = Path("DESIGN.md")
    assert design_md.exists()
    text = design_md.read_text(encoding="utf-8")
    assert "#D4AF37" in text
    assert "#0A0A0B" in text
    assert "ANYA_HUMAN_GATE" in text

    res = antislop.scan_paths([Path("apps/excalibur-s26-orb"), Path("apps/excalibur-cmd-1/src")])
    assert res["ok"] is True
    assert res["design_md_present"] is True
    assert res["error_count"] == 0
    assert res["warning_count"] == 0

