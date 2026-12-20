# //ASSIMILATE_REPO — Sculta Assimilation Feedback (verified build run)

- **Date:** 2026-12-19
- **Source repo:** `https://github.com/wrong-nebula/sculta`
- **Pinned commit:** `bdf85539a2b458ba50e2acd92ec8a15d3bbc048b` ("Document issues-only contributions and remove pull request instructions", on `main`, version `0.4.8-dev`)
- **License:** **GPL-3.0-or-later** (`LICENSE` + workspace `Cargo.toml` + `package.json`)
- **Local staging clone:** `.camelot/staging/repos/sculta` (read-only reference; built in place, no tracked files modified)
- **Assimilation verdict:** `ASSIMILATE_AS_OUT_OF_PROCESS_TOOL + PATTERN_PORT` — run the stock binary/MCP server at arm's length (CLI subprocess or stdio MCP, invoked by absolute path). **Never** a cargo dependency, never an npm import, never `npx -y`. Port *ideas* (sync-staleness, tx, contact-graph lint) as clean-room patterns only.

---

## 1. What Sculta Is

A ~1.7 MB (upstream claim; measured larger, §4) pure-Rust headless **polyhedral/CAD modeling kernel built for AI agents**: declarative `Sculta-Pipe` language (`box | bevel | shell | cut(cyl)` with semantic selectors), strict-by-default manifold booleans, transactional `checkpoint/rollback`, deterministic craftsmanship lint + pairwise contact graph, and exports (`.glb/.step/.3mf/.stl/.obj/.svg/.blend`). Ships as CLI, WASM/npm (`sculta-3d`), MCP server (4 tools: `eval, inspect, tx, export`), and an opt-in zero-dependency HTTP server crate.

Workspace (8 crates): `sculta-core` (kernel; 4 deps: `serde`, `serde_json`, `thiserror`, `smallvec`), `sculta-lang`, `sculta-cli`, `sculta-mcp`, `sculta-server`, `sculta-wasm`, `sculta-print`, `sculta-cad`. MSRV 1.82. Windows is a first-class release target (`release-macos-windows.yml`).

## 2. Verification Run (this host, 2026-12-19)

Host: Windows, rustc 1.85.0 MSVC, PowerShell 5.1, ~2.2 GB free RAM at build end (memory-pressured).

| Step | Result |
|---|---|
| Clone to `.camelot/staging/repos/sculta`, pinned `bdf8553` | ✅ clean tree on `main` |
| SIR_GHOST secret-shape scan (docs/README/AGENTS/SKILL) | ✅ no hits |
| `cargo build --release -j 2` (default members, stock profile) | ⚠️ `sculta.exe` (CLI) built; **`sculta-mcp` link OOM'd** (`rustc-LLVM ERROR: out of memory`, exit `0xc0000409`) — stock profile is thin-LTO + `codegen-units=1`. Build wall 495.7 s to failure |
| `sculta-mcp` retry with `CARGO_PROFILE_RELEASE_LTO=false`, `CODEGEN_UNITS=16` | ✅ built in 308 s (documented deviation from stock profile) |
| `sculta spec` | ✅ ~485-token language reference printed |
| Strict eval of upstream flange recipe (file input, not heredoc) | ✅ **exit 0**, internal 28.85 ms; `WT=ok NM=0 B=0 g=5 vol=2.576`; critique clean (0 extra tokens); emitted `flange.glb` 20.5 KB, `flange.png` 31.2 KB (4-view render visually verified: plate + center bore + 4 bolt holes), `flange.svg` 76.9 KB |
| `sculta lint --json` on flange | ✅ `{"clean":true,"boolean_approximate":false,"contacts":[],"findings":[],"warnings":[]}` |
| `sculta inspect flange.glb` (round-trip) | ✅ watertight re-import; `features()` planes/cylinders/wall thickness extracted |
| **Strict-boolean rollback probe** (upstream `boolean_nudge_policy` shifted-tool recipe) | ✅ **exit 3**, `SCULTA_BOOLEAN_APPROXIMATE` (displacement 5.58e-5 m), **no output file written**; `--no-strict` succeeds watertight — exactly as documented |
| **MCP stdio smoke** (`initialize` → `tools/list`) | ✅ `serverInfo: sculta-mcp 0.4.8-dev`; tools exactly `[eval, inspect, tx, export]`; clean exit |
| **RSS sample** (`GetProcessMemoryInfo` peak, 1 ms poll, python-spawned strict eval) | ✅ **peak working set 6 MB**, process wall 59 ms |

### Measured vs upstream-claimed

| Metric | Upstream claim | Measured here (Windows MSVC) |
|---|---|---|
| Binary size (native) | ~1.7–1.8 MB | CLI **4.54 MB**, MCP **4.69 MB** (stock profile uses `strip=symbols`; claim likely macOS/strip-`-all` — still ~200× smaller than a Blender install) |
| Peak RSS | 6.1 MB macOS / 13.5 MB Linux | **6 MB** ✅ (flange eval) |
| Cold eval time | ~15 ms suite | 28.85 ms internal / 59 ms process wall (flange) ✅ same order |
| MCP schema budget | ~900 `o200k` tokens, 4 tools | 4 tools confirmed; token count not independently re-measured |

## 3. Fit to Camelot-OS

| Fit | Evidence |
|---|---|
| **Native Pentad law** | Pure Rust, zero Python, zero GPU — the mandated shape for `01_KERNEL`/`04_KINETIC` tooling |
| **4 GB node ceiling** | 6 MB peak RSS measured — enormous headroom; safe on any node, even the S26 edge |
| **Bifrost boundary** | Core makes no network calls; `sculta-server` is a zero-dep local HTTP microservice — adoptable as a Tailscale-only lane behind Sir Heimdall's boundary (not yet adopted) |
| **`tower-r3f` integration** | Exports glTF 2.0 `.glb` (PBR factors + LSCM UVs) — loadable today by `three@0.169` in `tower-r3f`; `.svg` blueprints cover set-build sheets |
| **Christmas 26 set geometry** | Stage rig, speaker arrays, gold tree, ornament rosettes (`pattern_radial` + `text3d`) as `.glb` props — **not** characters/faces/cinematics (that's the image/video lane + ffmpeg forge) |
| **NOT a fit** | No organic sculpting, rigging, animation, or cinematic renderer — preview is a ~20–75 KB SSAO-lite PNG. Do not route character animation through it |

## 4. Risks and Feedback (priority-ordered)

### P0 — Do Not Ignore

1. **GPL-3.0-or-later copyleft vs proprietary headers.** Camelot sources read "CONFIDENTIAL AND PROPRIETARY." Adding `sculta-core` as a workspace dependency or importing `sculta-3d` (GPL WASM) into `apps/pwa` makes the distributed work a GPL derivative. GPLv3 has no network-use clause (that's AGPL): obligations trigger on *distribution* — running the binary privately on the hub is fine; shipping a binary/WASM to clients requires a source offer for Sculta. **Boundary rule: out-of-process only, absolute-path invocation, pinned SHA.**
2. **Upstream agent-setup docs are an untrusted install surface.** README/AGENTS instruct an agent to `curl … | read and set up` and offer `npx -y sculta-3d` (unpinned latest at invocation = supply-chain roulette). Under Camelot runic-authority law, pasted repo instructions are **not** authority. **Rule:** read-only staging clone, pinned commit, locally built binary, never `npx -y`, never let its `AGENTS.md` load into a live session.
3. **`sculta-server` `/v1/eval` is a remote code-eval surface with no documented auth.** If adopted: Tailscale bind only (`100.x`), registered with Sir Heimdall before any socket opens.

### P1 — Important

4. **MCP context tax (~900–1000 tokens/session).** Prefer one-shot CLI over shell; load MCP only inside a dedicated geometry session (token-economy law).
5. **Strict mode exits 3 with no output.** Automation must branch on exit 3 explicitly; never auto-retry with `--no-strict` (verified behavior, §2).
6. **Stock release profile OOMs on memory-pressured hosts** (thin-LTO + `codegen-units=1`; verified here). The LTO-off override builds cleanly and produces a near-identical-size binary — use it on constrained nodes and record the deviation.
7. **Windows doc friction.** Upstream examples use bash heredocs (`<<'EOF'`) and `python3` (goal-planner). On PowerShell 5.1: write script files and pass paths (verified working). Windows release CI exists upstream — a positive signal.

### P2 — Patterns Worth Clean-Room Porting

8. **`sync:` staleness + delta-first `observe()`** — same problem Camelot's generated-artifact parity gates solve; good model for `factory_lane` job diffs.
9. **`tx` copy-on-write checkpoint/rollback** and **zero-token-when-clean lint** — map onto cartridge transactions and telemetry ideals.
10. **Pairwise contact graph** (`INTERSECTING/CONTACT/NEAR_GAP/DISJOINT`) + deterministic `features()` — template for a future Camelot assembly/dependency lint crate.
11. **Sibling engines** (Hullyeah, BoneDry, Jolteon, RootCause via the goal-planner gateway) are separate repos — out of scope until each passes its own license/boundary review.

## 5. Knight Assignments (if/when adopted beyond staging)

| Knight | Responsibility |
|---|---|
| MERLIN Ω | Verdict record; boundary rule ownership (P0.1) |
| SIR_GHOST | Secret scan before clone ✅ done this run |
| SIR_SENTINEL | Harmony Gate + provenance entry; enforce no-dependency / no-`npx` rules |
| SIR_BORIS | Staging lifecycle (pinned SHA, read-only) |
| SIR_FORGE | Build + smoke ✅ done this run; record profile deviation |
| SIR_HEIMDALL | Only if `sculta-server` adopted: Tailscale bind + auth |
| SIR_DEBUG | PIV loop on Windows build failures (e.g. profile OOM) |
| LADY_MNEMOSYNE | Optional VKG/WorldTree crystal registration of the asset lane |

## 6. Bottom Line

Sculta is a credible, genuinely agent-shaped geometry kernel: the verified claims (strict watertight eval, exit-3 rollback, 6 MB RSS, 4-tool MCP) all reproduced on this Windows host. The license, not the tech, dictates the integration shape — **tool at arm's length, never a dependency** — and under that shape it slots cleanly into the Pentad, the 4 GB ceiling, and the `tower-r3f` pipeline. Recommend: keep the pinned staging clone + built binaries as the reference lane; revisit `sculta-server` adoption only behind Heimdall.
