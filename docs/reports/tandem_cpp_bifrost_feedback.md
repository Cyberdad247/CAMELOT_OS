# Assimilation Feedback — tandem.cpp → Bifrost Bridge Enhancement

- **Date:** 2026-12-15
- **Source repo:** `https://github.com/Cyberdad247/tandem.cpp.git` (v0.7.2, commit `8a4d351`, cloned to `.camelot/staging/repos/tandem.cpp`)
- **Upstream noted in README:** independent fork of `ggml-org/llama.cpp` (`0a069810e`), maintained at `ewhacc/tandem.cpp`; MIT license.
- **Bifrost surfaces reviewed:** `apps/bifrost/main.go`, `apps/bifrost/cache.go`, `apps/bifrost/src/router.ts`, `apps/bifrost/src/server.ts`, `docs/architecture/BIFROST_ROUTER_MESH.md`.
- **Nature:** analysis and recommendations only. No source changes made.

## What tandem.cpp is

An inference engine for MoE models larger than GPU VRAM and RAM. Experts live in host RAM/SSD, the most-used experts sit in a VRAM cache, and missed experts are split between CPU compute and PCIe uploads using a measured CPU/PCIe ratio. It adds:

- an OpenAI-compatible `llama-server` (`/v1`) and `tandem-run.py` hardware planner/calibrator;
- expert-cache placement and eviction (`--moe-cache-mib auto`, LRFU-style frequency rule);
- layer-major prompt execution for long prompts with little RAM;
- MTP/EAGLE3 speculative decoding;
- a large tuning surface (`LLAMA_MOE_*`, persisted share-tune file, calibration cache, warm-start hot lists).

This is a backend, not a router. The value for Bifrost is in its **operating model**: calibration, warm starts, slot discipline, memory margins, and slow-path handling.

## Recommendations for Bifrost

Priority: **P0** = do first, high impact / low risk; **P1** = next; **P2** = later.

### P0-1. Treat inference backends as single-slot; queue, do not fan out

tandem.cpp is built for one user at a time (`-np 1`, one conversation, one context). Concurrent requests work but gain less and can slow the whole batch.

- Add a per-model semaphore in Bifrost (default 1 slot for expert-cache backends, N for ordinary lanes).
- Queue excess requests with a bounded wait and return `429` plus an estimated wait when full.
- Validate `max_tokens + prompt_tokens` against the lane's configured context (`-c 16384`) before dispatch.
- Do not send swarm fan-out to a single-slot local lane.

### P0-2. Split routing metrics into first-token time and decode speed

tandem.cpp is much faster on decode when the model does not fit RAM, but Strata is faster on first token for long prompts. A single latency number hides this.

- Track per-lane, per-model: `ttft_ms`, `decode_tok_per_s`, `prompt_tokens`, queue depth.
- Route long prompts away from backends that are slow to prefill (or enable layer-major mode where available).
- Keep the `900 ms` budget in `src/router.ts` for interactive `LOCAL_TOOLS`/`REMOTE_MCP` classification only. Do not apply it to long generation calls, which legitimately take many seconds.

### P0-3. Warm-start router state like the expert hot list

tandem.cpp saves the hottest experts on exit and reloads them at start (`LLAMA_MOE_HOT_SAVE` / `LLAMA_MOE_HOT_LIST`).

- Persist Bifrost's hot route table: last-good lane per intent/model, recent endpoint health, and frequent memo entries (disk or Redis snapshot).
- Load it at startup so the first requests after a restart do not pay full discovery cost.
- Key by model + endpoint + quant so a changed backend invalidates stale warmth.

### P0-4. Calibrate lanes once and persist the result

`tandem-run.py` loads once, measures three short prompts per candidate draft count, keeps the fastest, and writes `~/.cache/tandem/<key>.json`. `LLAMA_MOE_SHARE_TUNE` then adjusts the CPU/GPU split by ±0.1 and saves offsets per model/GPU/cache/RAM/threads.

Bifrost currently uses static failover chains and fixed weights. Mirror this:

- On first sight of a lane (`endpoint + model + server build`), run a short calibration probe (e.g., 3 tiny prompts) and store `ttft_ms`, `decode_tok_per_s`, error rate.
- Route using the stored calibration plus a small online adjustment (exponential moving average), not just static priority.
- Re-calibrate when the lane's reported model/build hash changes, or on operator command.
- Store in a small TSV/JSON cache file, not in memory only.

### P0-5. Retry once with less memory pressure, then rezero

v0.7.2 releases cached buffers and retries once on GPU OOM instead of failing the server.

- In Bifrost, classify backend errors: `OOM / context-too-long / timeout` are pressure errors, not generic 5xx.
- On pressure error: release memo/scratch caches, lower parallel slots or context for that attempt, retry **once**.
- If the retry fails, execute `//REZERO` to the next lane and record the reason. Do not loop.

### P1-1. Make caches memory-aware (4 GB node / 8 GB server law)

tandem.cpp sizes the expert cache with a margin (`--moe-cache-margin-mib` 512 MiB) and reserves prompt memory (`LLAMA_MOE_PROMPT_RESERVE_MIB`). It also warns that llama-server's prompt cache can take up to 8 GiB and suggests `--cache-ram 0` on small-RAM machines.

- `MemoCache` in `cache.go` currently has a fixed 10-minute TTL and no size bound. Add a max entry count/byte cap and LRU eviction.
- Skip or shrink memo/prompt caching when free RAM is below a reserve (e.g., 512 MiB on nodes, 1 GiB on the server).
- Configure Redis `maxmemory` + eviction policy for the memo keyspace so it cannot push the host over budget.

### P1-2. Richer `/health` with a plan-style report

Bifrost `/health` returns `{status, clients, helios}` only. tandem's launcher prints a readable hardware/model/plan/calibration report.

- Add per-lane details: URL, model, quant, context size, slots, cache state, calibration timestamp, `rss_mb`, last error class.
- Keep it behind existing auth where required; never include tokens.
- This directly helps the Antigravity `mesh_status` probe and the mesh dashboard.

### P1-3. Add a tandem.cpp lane adapter and config template

- Add a `tandem_local` lane profile that targets `http://127.0.0.1:8080/v1` with the recommended flags (`-np 1 -c 16384 -ngl 99 -cmoe --moe-cache-mib auto -lm none`).
- Probe `/v1/models` and `/health`; mark the lane as single-slot.
- Note platform limits: `tandem-run.py` is Linux + NVIDIA only. On this Windows host (`cybertronia`) either build with MSVC + CUDA or run tandem.cpp on the Linux hub (`camelot-host`), which fits the current mesh split.
- Later, add the MTP/EAGLE3 draft profile (`--spec-type draft-mtp` / `draft-eagle3`) as a model-lane capability flag so the router prefers it for decode-heavy work.

### P1-4. Determinism flag for audits and provenance

tandem.cpp states greedy output is not repeatable with the expert cache, because cached experts and CPU/GPU split depend on timing, unless `LLAMA_MOE_CPU` is fixed. Accuracy is unchanged.

- For any verification, receipt, or hash-producing run, pin deterministic settings and record them in the receipt.
- For normal chat/agent lanes, accept non-determinism but record the backend build and quant.

### P2-1. Harden Bifrost bind and transport claims (`apps/bifrost/main.go`)

Observed in the Go service:

- If binding to the tailnet IP fails, it falls back to `0.0.0.0`. That widens exposure silently. Prefer failing closed, or fall back only to `127.0.0.1`.
- Logs say "mTLS Bridge" and "via Tailscale mTLS", but the WebSocket handler does not perform mTLS. Either add real mTLS or fix the log/message text.
- Origin check compares `RemoteAddr` host to the hub IP or `127.0.0.1`; behind Tailscale Serve or a proxy this sees the proxy address. Validate the `Tailscale-User-*`/proxy identity or use explicit `Origin` checks.

### P2-2. Admission for long prompts ("layer-major" equivalent)

tandem's biggest win on big models with little RAM is reading each expert once per prompt instead of once per batch. The routing analogue:

- Batch or serialize long-prompt prefill per lane instead of interleaving many long prompts.
- Expose a `long_prompt` hint in the route request so the lane can switch to a slow-but-steady mode and Bifrost can avoid promising interactive latency.

## Priority summary

| # | Change | Impact | Effort |
|---|---|---|---|
| P0-1 | Single-slot lanes + bounded queue + context check | High | Low |
| P0-2 | Separate TTFT / decode metrics; length-aware routing | High | Medium |
| P0-3 | Warm-start hot route/memo state | Medium | Low |
| P0-4 | One-shot lane calibration + persisted tuning | High | Medium |
| P0-5 | Pressure-error retry-once then rezero | Medium | Low |
| P1-1 | Bounded, RAM-aware caches | High (governance) | Low |
| P1-2 | Detailed `/health` per lane | Medium | Low |
| P1-3 | `tandem_local` lane adapter/template | High (new capability) | Medium |
| P1-4 | Determinism flag for audit runs | Medium | Low |
| P2-1 | Bind fail-closed + transport claim cleanup | High (security) | Low |
| P2-2 | Long-prompt admission control | Medium | Medium |

## Risks and cautions

- tandem.cpp is a third-party fork. Pin the commit, build from source on a reviewed machine, and do not auto-run `tandem-run.py` with untrusted model files. License is MIT; link back if code is reused.
- Its tuning environment has many `LLAMA_MOE_*` knobs. Treat defaults as measured baseline; change one knob at a time and record the benchmark.
- Windows support is limited (builds with MSVC + CUDA; launcher and fast SSD path are Linux only). Plan local inference on the Linux hub, not the Windows workstation, for production lanes.
- Do not expose `llama-server` beyond loopback/tailnet; Bifrost should be the only ingress and should keep token auth.

## Symbolect anchor

`|🧠⊗(⚡💬)⟩ 🧲[ASSIMILATE] ⇢ 🧪[CALIBRATE] ⇢ 🧩[SINGLE_SLOT] ⇢ 🏆[BIFROST] ⟨Omega:tandem.cpp|Bifrost|MoE_Cache|TTFT|WarmStart|REZERO|4GB_Node⟩`
