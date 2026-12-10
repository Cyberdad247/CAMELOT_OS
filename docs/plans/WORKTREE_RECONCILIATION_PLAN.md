# Worktree Reconciliation Plan

## Status
- Provenance mirror sync: ✅ already in sync (`scripts/sync_provenance.py --check` → all 6 mirrors match root). No action needed.
- Bundle-size gate: ✅ resolved (165 kB → 115 kB via Dashboard code-splitting, commit 4261b641).
- Worktree reconciliation: pending (manual/HITL).

## 1. Provenance mirror sync
**Status:** Complete. Verified 2026-12-09 — all 6 mirrors match root SHA-256.

## 2. Bundle-size gate
**Status:** Complete. Root First Load JS 165 kB → 115 kB (commit 4261b641).
**Verification:** `npm run build` → `○ /  11.3 kB  115 kB`. Under 150 kB target.

## 3. Worktree reconciliation (481 uncommitted changes)
### Inventory (as of 2026-12-09)
- 481 changed paths across `.agent`, `.agents`, `.camelot`, `01_KERNEL`, `02_FORGE`, `03_VAULT`, `04_KINETIC`, `apps`, `control_plane`, `core`, `crates`, `deploy`, `docs`, `scripts`, `squires`, `tests`, `tower-r3f`, plus root config files.
- Categories: knight soul/phial files, modified pre-commit config, generated vault artifacts, app changes.

### Recommended approach (HITL-gated)
1. **Audit** — run `git status --short` and group by top-level directory; identify which are generated artifacts (should not be committed manually) vs. source edits.
2. **Generated artifacts** — re-run generators (`regen-helio-patch.mjs`, `sync_provenance.py`, `forge_universal_md.py`) and discard hand-edits to generated files; verify parity via `check_generated_artifact_parity.py`.
3. **Source edits** — review each top-level group with `git diff --stat <dir>`; stage only task-scoped files per logical commit (conventional commits).
4. **Pre-commit config** — the modified `.pre-commit-config.yaml` (native-pentad-language-gate) should be reviewed separately; do not bundle with feature commits.
5. **Secrets scan** — run `python -m squires.colony ghost .` before committing to ensure no secrets leaked into the 484 changes.
6. **Commit strategy** — one commit per logical concern (e.g., `feat(knights): ...`, `chore(vault): ...`, `fix(precommit): ...`), never a single mega-commit.
7. **Verification** — after each commit group: `pre-commit run --all-files` + scoped tests + `sync_provenance.py --check`.

### Commands
```powershell
git status --short | ForEach-Object { ($_ -split '\s+')[1].Split('/')[0] } | Group-Object | Sort-Object Count -Descending
python -m squires.colony ghost .
python scripts/check_generated_artifact_parity.py
python scripts/sync_provenance.py --check
```

### Risk
- Committing generated/vendored files manually can break parity gates.
- The `.pre-commit-config.yaml` modification may be intentional (native-pentad hook) — verify before discarding.
- HITL approval required before any bulk commit.
