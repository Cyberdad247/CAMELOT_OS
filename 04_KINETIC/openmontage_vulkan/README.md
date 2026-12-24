# OpenMontage Vulkan Compute Port (`04_KINETIC/openmontage_vulkan`)

Vulkan compute port of the OpenMontage cost ledger (`tools/cost_tracker.py` budget snapshot + reserve gate).
The WGSL shaders run on the Vulkan backend through `wgpu`. Original code, no upstream Python copied. License: `AGPL-3.0-only` (upstream `OpenMontageInc/OpenMontage`, commit `5e978c76`).

## Files

- `openmontage_cost.wgsl` — four compute entry points:
  - `reduce_main`: sums `actual_usd` (completed/failed) and `reserved_usd` (reserved) in micro-dollar integer units with atomics.
  - `snapshot_main`: computes `spent`, `reserved`, `remaining`, `usable` (with reserve holdback), rounded to 4 decimals.
  - `gate_main`: per-entry reserve decision on one fixed snapshot (invalid state, single-action approval, new-tool approval, budget warn/cap).
  - `batch_main`: serialized reservation in one invocation. Walks entries in order, commits each OK/warn reserve to the running reserved total, writes decisions and the post-reservation snapshot. Entries cannot oversubscribe the budget together.
- `run_vulkan.py` — harness that selects the Vulkan adapter and checks GPU results against expected values.

## Run (Windows)

```powershell
.venv\Scripts\python.exe -m pip install wgpu numpy
.venv\Scripts\python.exe 04_KINETIC\openmontage_vulkan\run_vulkan.py
```

Verified on NVIDIA GeForce RTX 2050 (DiscreteGPU, Vulkan) with wgpu 0.33.0: `VULKAN SELF-TEST: PASS (all GPU assertions on Vulkan)` (18 checks).

## Notes

- `gate_main` is a parallel pre-check on one snapshot (all entries see the same usable budget). Use `batch_main` when reservations must be serialized: four 0.45 entries under 0.90 usable give `OK, OK, CAP, CAP` with `batch_main`, but `OK, OK, OK, OK` with `gate_main`.
- `batch_main` still keeps the budget math in f32/micro-dollars; keep totals under about 4,294 USD per reduction or move to u64/two-pass.
- The cost ledger is tiny (one workgroup). Spend Vulkan budget on real media work; keep governance on the Rust/Go/Mojo CPU ports.
