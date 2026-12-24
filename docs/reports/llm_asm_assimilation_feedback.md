# llm.asm Assimilation Feedback

- Target: `https://github.com/Cyberdad247/llm.asm.git`
- Method: read-only intake (shallow clone into `.camelot/staging/repos/llm.asm`)
- Staged HEAD: `db1c051` ("fix(verify): reject failed Qwen3.5 emulator runs (#404)")
- Scope: static review only. No dependencies installed. No repository code run. No commits or pushes.
- Generated UTC: 2026-12-15

## What This Repo Is

A bare-metal AI operating system and GPU inference stack in pure x86-64 NASM and
hand-assembled NVIDIA SASS. It boots from UEFI on an RTX 3090 without Linux,
CUDA, an NVIDIA driver, or libc, runs Qwen4-35B-A3B, and lets the model write
and hot-reload Ring-0 C apps. It also holds seven phases: CPU inference, a
bare-metal CPU OS, a Mini-GPT trainer, a Ring -1 hypervisor, an eBPF guard,
a zero-app OS, and a SASS spec toolchain (1,054 files, ~20 MB, main branch tip
`db1c051`).

## Verdict: ACCEPT (as a fork source to learn from) with conditions

The engineering quality is high: static-binary verification, pinned SHA-256
downloads, a large QEMU/OVMF test matrix, and clear security boundaries. Do not
merge its code into Camelot-OS. Use it as a reference architecture and port
focused ideas. The conditions below are for the fork owner who wants to
enhance it.

## Prioritized Recommendations

### P1 - Fork identity and links still point to upstream

- `README.md:14`, `README.md:144`, `README.md:278` still use
  `alesha-pro/llm.asm` for the stars badge, the `git clone` quick start, and
  the star-history chart.
- `SECURITY.md:7` sends private vulnerability reports to the upstream
  `alesha-pro/llm.asm/security/advisories/new` form, not to this fork.
- Action: change clone URL and security link to the fork, keep an explicit
  upstream attribution section, and add a `CHANGELOG.md` that lists fork
  changes. This is the cheapest, highest-value fix.

### P2 - CI gaps: 3 of 7 phases are not built or tested in CI

- `.github/workflows/ci.yml` has jobs for `00-engine`, `01`, `02`, `03`, and
  `06-zero-app-os` (lines 22-623). No job builds or tests
  `04-ring1-kernel-surgeon`, `05-ebpf-jev`, or `07-spec-sass`.
- `.github/workflows/codeql.yml:24` scans only `python` and `actions`.
- Only one reference to `shellcheck` exists in the whole repo, and it is a
  disable comment (`buildusb-writeusb.sh:49`), so none of the 48 shell scripts
  are linted in CI.
- Action:
  - Add a `host-units` job for the 04, 05, and 07 host-side Python/Make tests.
  - Add `shellcheck` over `**/*.sh` and `actionlint` over workflows.
  - Add `nasm -w+all` and `python3 -m compileall` (or `ruff`) checks.
  - Keep heavy hardware tests as `workflow_dispatch` inputs, the same way
    `run_1_7b` already works (`.github/workflows/ci.yml:7-13`).

### P3 - Performance headroom from the repo's own numbers

- `README.md:38` and `README.md:74` state the 64K context uses an FP16 KV
  cache and reaches `22,398 / 24,576 MiB` VRAM.
- `README.md:79` states peak decode uses MTP `K=1` (153.5 tok/s).
- Action:
  - Add an optional Q8_0 KV cache path. That cuts KV VRAM and could either free
    memory for a larger context or leave headroom for other buffers. Validate
    against FP16 logits with the existing parity harness.
  - Extend MTP speculative depth beyond `K=1` (K=2/3) with an acceptance-rate
    report and fallback to K=1 when acceptance is low.
  - Add a decode step timing breakdown to `nvtop`/`/stats` so future wins are
    measured, not guessed.

### P4 - Hardware coverage debt

- `00-engine/kernels/gfx1032/README.md:112` marks Qwen4-35B-A3B on RX 6600
  (gfx1032) as "not yet".
- `00-engine/PORTING_SM89.md:78` says other AD10x SKUs are untested and some
  console/HUD/`/health` strings still hard-code "RTX 3090 GA102".
- Action:
  - Move the supported-device list into one machine-readable file (JSON) and
    have the HUD/`/health` strings read from a single build-time constant.
  - Implement the gfx1032 path for the flagship model, or clearly mark it as
    unsupported in the top-level README table.
  - Add per-SKU smoke rows to the README table with tested/unverified status.

### P5 - Windows host support is undocumented

- Quick start (`README.md:139-160`) assumes Linux (`sudo apt-get`, `make`,
  `bash`). There is no Windows path, even though make + NASM + QEMU work in
  WSL2.
- Action: add a short "Windows (WSL2)" section with the same commands, or
  state plainly that Windows is unsupported. This matters for Camelot-OS,
  which runs on a Windows host and can use WSL2 to build and boot test ISOs.

### P6 - Documentation density

- `README.md` is 278 lines and mixes marketing, benchmarks, architecture,
  quick start, all seven phases, and contributing in one file.
- Action: split into `docs/QUICKSTART.md`, `docs/ARCHITECTURE.md`,
  `docs/BENCHMARKS.md`, and keep a short README that links to them. Keep every
  performance claim tied to a command and hardware line.

## What Is Already Strong (keep these)

- **Pinned downloads:** `scripts/fetch_qwen4.sh:44-60` pins repo revision,
  sizes, and SHA-256; lines 97-99 fail closed on mismatch. Same pattern in
  `scripts/ci_fetch_model.sh:51-62`.
- **Safe USB writer:** `buildusb-writeusb.sh:87-120` refuses non-USB disks,
  disks over 64 GiB, partitions, and the running system disk, and asks for
  confirmation unless `--yes`.
- **Static-binary law:** `CONTRIBUTING.md` requires zero dynamic libraries
  checked by `make verify-static`, and the CI enforces it
  (`.github/workflows/ci.yml:110-130`).
- **Security boundary is written down:** `SECURITY.md` explains the plaintext
  HTTP :8080 console, bearer token at boot, `/httptools on` risk, and
  sandboxed `/apps` + `/preview`. Keep that text attached to the fork.
- **Memory of past failures:** CI pins Ubuntu 24.04 for the Westmere job with
  the reason in a comment (`.github/workflows/ci.yml:199-205`). This is good
  institutional memory.

## Suggested Camelot-OS Actions

1. Do not vendor or merge this repo. Keep reading it as a study source.
2. Borrow the SHA-256-pinned fetch pattern and the safe block-device guard for
   Camelot's own ISO/USB tooling.
3. Add a `shellcheck` + `actionlint` gate to Camelot's CI mirroring P2.
4. Watch the Q8 KV cache and MTP depth ideas for the edge nodes under the
   4 GB ceiling; a smaller KV cache directly helps edge memory budgets.
5. Use `//ASSIMILATE_REPO` again only for read-only intake; take one idea per
   PR into Camelot's own tree.
