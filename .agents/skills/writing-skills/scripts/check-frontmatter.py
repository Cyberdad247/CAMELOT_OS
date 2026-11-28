#!/usr/bin/env python3
"""Validate skill frontmatter against the Agent Skills spec.

Mechanical constraints belong in a validator, not in prose: name rules,
description limits, and directory naming are all regex-checkable, so this
script enforces them for every skill in the directory instead of relying on
an agent remembering a checklist.

Usage:
    python scripts/check-frontmatter.py <skill-dir> [<skill-dir> ...]
    python scripts/check-frontmatter.py --all          # every sibling skill dir
    python scripts/check-frontmatter.py --all --quiet  # only problems

Exit codes: 0 = all pass (warnings allowed), 1 = at least one error.

Checks (https://agentskills.io/specification):
  error  frontmatter block missing or unterminated
  error  `name` missing
  error  `name` not 1-64 chars of lowercase a-z/0-9/hyphens
  error  `name` starts/ends with hyphen or contains `--`
  error  `name` does not match the parent directory name
  error  `description` missing or over 1024 characters
  warn   `description` does not start with "Use when"
  warn   `description` looks like it summarizes a workflow
  warn   SKILL.md over 500 lines or 500 words
Standard library only — no PyYAML required.
"""

from __future__ import annotations

import argparse
import re
import sys
from pathlib import Path

NAME_RE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
MAX_NAME = 64
MAX_DESCRIPTION = 1024
MAX_LINES = 500
MAX_WORDS = 500

# Phrases that usually mean the description is narrating the process
# instead of stating triggers + purpose.
WORKFLOW_SMELLS = (
    " then ",
    "step 1",
    "steps:",
    "first,",
    "write test",
    "dispatches",
    "workflow:",
)

FOLDED = (">", ">-", ">+", "|", "|-", "|+")

# The directory that owns this script. Its SKILL.md is doctrine + workflow, so
# the single-technique word budget does not apply — the 500-line ceiling does.
SELF_DIR = Path(__file__).resolve().parents[1]


def split_frontmatter(text: str) -> tuple[str | None, str]:
    """Return (frontmatter block, body). Block is None when absent."""
    normalized = text.replace("\r\n", "\n")
    if not normalized.startswith("---\n"):
        return None, normalized
    end = normalized.find("\n---", 3)
    if end == -1:
        return None, normalized
    return normalized[4:end], normalized[end + 4 :]


def parse_top_level(block: str) -> dict[str, str]:
    """Minimal top-level YAML scalar reader (handles folded/literal blocks)."""
    data: dict[str, str] = {}
    lines = block.split("\n")
    i = 0
    while i < len(lines):
        line = lines[i]
        if not line.strip() or line[0] in " \t#" or ":" not in line:
            i += 1
            continue
        key, _, value = line.partition(":")
        key = key.strip()
        value = value.strip()
        if value in FOLDED:
            parts = []
            i += 1
            while i < len(lines) and (not lines[i].strip() or lines[i][0] in " \t"):
                parts.append(lines[i].strip())
                i += 1
            data[key] = " ".join(p for p in parts if p)
            continue
        data[key] = value.strip("\"'")
        i += 1
    return data


def check(skill_dir: Path) -> tuple[list[str], list[str], dict[str, str]]:
    errors: list[str] = []
    warnings: list[str] = []
    meta: dict[str, str] = {}

    skill_file = skill_dir / "SKILL.md"
    if not skill_file.is_file():
        return [f"missing {skill_file.name}"], warnings, meta

    text = skill_file.read_text(encoding="utf-8", errors="replace")
    block, body = split_frontmatter(text)
    if block is None:
        return ["frontmatter block missing or unterminated (--- ... ---)"], warnings, meta

    fm = parse_top_level(block)
    name = fm.get("name", "").strip()
    description = fm.get("description", "").strip()

    if not name:
        errors.append("`name` missing")
    else:
        if len(name) > MAX_NAME:
            errors.append(f"`name` is {len(name)} chars (max {MAX_NAME})")
        if not NAME_RE.match(name):
            errors.append(
                "`name` must be lowercase a-z/0-9/hyphens, no leading/trailing "
                f"hyphen, no `--` (got {name!r})"
            )
        if name != skill_dir.name:
            errors.append(f"`name` {name!r} != directory name {skill_dir.name!r}")

    if not description:
        errors.append("`description` missing")
    else:
        if len(description) > MAX_DESCRIPTION:
            errors.append(f"`description` is {len(description)} chars (max {MAX_DESCRIPTION})")
        if not description.lower().startswith("use when"):
            warnings.append('`description` does not start with "Use when"')
        lowered = description.lower()
        hit = next((s for s in WORKFLOW_SMELLS if s in lowered), None)
        if hit:
            warnings.append(
                f"`description` may summarize a workflow (matched {hit.strip()!r}); "
                "state triggers + purpose instead"
            )

    body_lines = len(text.replace("\r\n", "\n").split("\n"))
    body_words = len(body.split())
    meta["lines"] = str(body_lines)
    meta["words"] = str(body_words)
    if body_lines > MAX_LINES:
        warnings.append(f"SKILL.md is {body_lines} lines (ceiling {MAX_LINES})")
    if body_words > MAX_WORDS and skill_dir.resolve() != SELF_DIR:
        warnings.append(
            f"SKILL.md is {body_words} words (single-technique budget {MAX_WORDS})"
        )

    return errors, warnings, meta


def discover(root: Path) -> list[Path]:
    return sorted(p.parent for p in root.glob("*/SKILL.md"))


def main() -> int:
    parser = argparse.ArgumentParser(
        description="Validate skill frontmatter against the Agent Skills spec."
    )
    parser.add_argument("skill_dirs", nargs="*", help="skill directories to check")
    parser.add_argument(
        "--all",
        action="store_true",
        help="check every sibling skill directory containing a SKILL.md",
    )
    parser.add_argument("--quiet", action="store_true", help="print problems only")
    args = parser.parse_args()

    targets = [Path(p).resolve() for p in args.skill_dirs]
    if args.all:
        # scripts/check-frontmatter.py -> <skill>/scripts -> skills root
        root = SELF_DIR.parent
        targets.extend(discover(root))

    if not targets:
        parser.error("no skill directories given (use --all or pass paths)")

    failed = 0
    width = max(len(t.name) for t in targets)

    for skill_dir in targets:
        errors, warnings, meta = check(skill_dir)
        if errors:
            failed += 1
            status = "FAIL"
        elif warnings:
            status = "warn"
        else:
            status = "ok"
        if not args.quiet or errors or warnings:
            detail = ""
            if meta:
                detail = f"  ({meta['lines']} lines, {meta['words']} words)"
            print(f"{skill_dir.name:<{width}}  {status}{detail}")
            for message in errors:
                print(f"    error: {message}")
            for message in warnings:
                print(f"    warn:  {message}")

    total = len(targets)
    print(f"\n{total} skill(s) checked, {failed} failed.")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
