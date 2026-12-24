# OpenMontage Mojo Port (`04_KINETIC/openmontage_mojo`)

Native Pentad (Mojo 1.2.x) port of the OpenMontage governance core.
Original Mojo code, no upstream Python copied. License: `AGPL-3.0-only` (upstream `OpenMontageInc/OpenMontage`, commit `5e978c76`).

## What it ports

- `lib/pipeline_loader.py` rules: manifest name/version/category/stability/policy validation, duplicate-stage rejection, stage order, gate defaults, extension policy (fail-closed `false` default).
- Manifest JSON loading: `load_manifest_json(path)` / `parse_manifest_json(text)` load the normalized fixtures in `manifests_json/` with the Python stdlib `json` module through Mojo Python interop. Fail-closed on missing keys; missing `extensions` loads as all `false`.
- `lib/checkpoint.py` rules: stage gate (`completed` requires approval), prerequisite chain, canonical artifact requirement, proposal approval rule, `in_progress` exemption, next-stage selection.
- `tools/cost_tracker.py` state machine: estimate, reserve, reconcile, refund, approve tool; `observe` / `warn` / `cap` modes; single-action threshold; new-paid-tool approval; reserve holdback; rounded snapshot.

## Manifest fixtures

`manifests_json/*.json` holds normalized copies of the 13 upstream `pipeline_defs/*.yaml` manifests (fields: name, version, category, stability, default_checkpoint_policy, extension flags, stages). Regenerate them from the read-only staging clone with:

```powershell
.venv\Scripts\python.exe scripts\export_openmontage_manifests.py
```

The export script is read-only against `.camelot/staging/repos/OpenMontage`; no upstream code is copied.

## Run (Linux / WSL2)

Mojo does not run natively on Windows. Use WSL2 Ubuntu with the Mojo package. Run from the repo root so the default fixtures path resolves:

```bash
# one-time setup
curl -LsSf https://astral.sh/uv/install.sh | sh
uv venv
uv pip install "mojo==1.2.0"

# run self-test (from repo root)
cd /mnt/c/Users/vizio/CAMELOT_OS
~/camelot_mojo/.venv/bin/mojo run 04_KINETIC/openmontage_mojo/openmontage_core.mojo

# or build a native binary
~/camelot_mojo/.venv/bin/mojo build 04_KINETIC/openmontage_mojo/openmontage_core.mojo -o ~/camelot_mojo/openmontage_core
~/camelot_mojo/openmontage_core
```

Set `OPENMONTAGE_MANIFESTS_DIR` to load fixtures from another directory.

Verified on Mojo 1.2.0 (2016d0cd) in WSL2 Ubuntu 24.04: `mojo run` and `mojo build` both print `SELF-TEST: PASS (all Mojo assertions)` (49 checks, including 13/13 exported manifests).

## Limits

Mojo stdlib has no YAML parser, so YAML loading stays in the Rust/Go ports or the export script. This port loads the normalized JSON fixtures through Mojo Python interop, which needs Python at runtime. It covers the governance state machine and budget logic, not full JSON Schema validation of artifacts.
