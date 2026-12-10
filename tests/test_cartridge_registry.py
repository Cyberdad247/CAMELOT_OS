"""Tests for control_plane.infra.cartridge_registry (Track W4C)."""

from __future__ import annotations

from pathlib import Path

from control_plane.infra.cartridge_registry import CartridgeEntry, CartridgeRegistry


def _build_synthetic_repo(tmp_path: Path) -> Path:
    """Create a synthetic Camelot-OS layout containing all 3 cartridge trees."""
    # 1. Code tree (plus __pycache__ which must be ignored)
    code_alpha = tmp_path / "cartridges" / "alpha_engine"
    code_alpha.mkdir(parents=True)
    (code_alpha / "main.py").write_text("print('alpha')\n", encoding="utf-8")

    pycache = tmp_path / "cartridges" / "__pycache__"
    pycache.mkdir(parents=True)
    (pycache / "dummy.pyc").write_bytes(b"\x00\x01")

    # 2. Prompt tree (plus a non-.md file which must be ignored)
    prompt_dir = tmp_path / ".camelot" / "cartridges"
    prompt_dir.mkdir(parents=True)
    (prompt_dir / "ENGINEER.md").write_text("# Engineer Cartridge\n", encoding="utf-8")
    (prompt_dir / "notes.txt").write_text("ignore me\n", encoding="utf-8")

    # 3. Web5 tree (one with blueprint.md, one without, plus non-nb_ dir ignored)
    web5_root = tmp_path / "03_VAULT" / "runtime_state" / "open_notebook" / "cartridges"
    nb_with_bp = web5_root / "nb_01_alpha"
    nb_with_bp.mkdir(parents=True)
    (nb_with_bp / "blueprint.md").write_text("# Blueprint\n", encoding="utf-8")

    nb_without_bp = web5_root / "nb_02_beta"
    nb_without_bp.mkdir(parents=True)
    (nb_without_bp / "task.md").write_text("# Task\n", encoding="utf-8")

    other_dir = web5_root / "misc_dir"
    other_dir.mkdir(parents=True)

    return tmp_path


def test_synthetic_discover_get_search_summary(tmp_path: Path) -> None:
    repo = _build_synthetic_repo(tmp_path)
    registry = CartridgeRegistry(root=repo)

    entries = registry.discover()
    assert len(entries) == 4
    assert all(isinstance(e, CartridgeEntry) for e in entries)

    by_id = {e.id: e for e in entries}
    assert set(by_id.keys()) == {
        "code:alpha_engine",
        "prompt:ENGINEER",
        "web5:nb_01_alpha",
        "web5:nb_02_beta",
    }

    assert by_id["code:alpha_engine"].tree == "code"
    assert by_id["code:alpha_engine"].size_bytes > 0
    assert by_id["code:alpha_engine"].has_blueprint is False

    assert by_id["prompt:ENGINEER"].tree == "prompt"
    assert by_id["prompt:ENGINEER"].size_bytes > 0
    assert by_id["prompt:ENGINEER"].has_blueprint is False

    assert by_id["web5:nb_01_alpha"].tree == "web5"
    assert by_id["web5:nb_01_alpha"].has_blueprint is True
    assert by_id["web5:nb_01_alpha"].size_bytes > 0

    assert by_id["web5:nb_02_beta"].tree == "web5"
    assert by_id["web5:nb_02_beta"].has_blueprint is False

    # get() case-insensitive lookup by id and by name
    assert registry.get("CODE:ALPHA_ENGINE") == by_id["code:alpha_engine"]
    assert registry.get("engineer") == by_id["prompt:ENGINEER"]
    assert registry.get("NB_01_ALPHA") == by_id["web5:nb_01_alpha"]
    assert registry.get("nonexistent") is None
    assert registry.get("   ") is None

    # search() case-insensitive substring match on id, name, or tree
    alpha_hits = registry.search("ALPHA")
    assert {e.id for e in alpha_hits} == {"code:alpha_engine", "web5:nb_01_alpha"}

    web5_hits = registry.search("web5")
    assert {e.id for e in web5_hits} == {"web5:nb_01_alpha", "web5:nb_02_beta"}

    prompt_hits = registry.search("prompt")
    assert [e.id for e in prompt_hits] == ["prompt:ENGINEER"]

    assert len(registry.search("")) == 4

    # summary()
    stats = registry.summary()
    assert stats["total"] == 4
    assert stats["code"] == 1
    assert stats["prompt"] == 1
    assert stats["web5"] == 2
    assert stats["by_tree"] == {"code": 1, "prompt": 1, "web5": 2}


def test_live_repo_smoke() -> None:
    live_root = Path(r"C:\Users\vizio\CAMELOT_OS")
    registry = CartridgeRegistry(root=live_root)

    # Default root should resolve to the same CAMELOT_OS root
    default_registry = CartridgeRegistry()
    assert default_registry.root.resolve() == live_root.resolve()

    stats = registry.summary()
    assert stats["code"] > 0
    assert stats["prompt"] > 0
    assert stats["web5"] >= 17
    assert stats["total"] == stats["code"] + stats["prompt"] + stats["web5"]

    web5_entries = registry.search("web5")
    assert len(web5_entries) >= 17
    assert any(e.has_blueprint for e in web5_entries)

    compendium = registry.get("nb_00_compendium")
    assert compendium is not None
    assert compendium.tree == "web5"
    assert compendium.has_blueprint is True
