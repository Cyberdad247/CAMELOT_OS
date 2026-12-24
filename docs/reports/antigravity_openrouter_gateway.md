# Antigravity APK — OpenRouter Free Models in UI + LLM Gateway

- **Date:** 2026-12-15
- **Goal:** Put models into the Antigravity UI models section, using Enterprise Gateway mode with OpenRouter free models only.
- **APK:** `.camelot/staging/repos/antigravity-android/dist/antigravity.apk` (103,493,893 bytes)
- **APK SHA-256:** `51e6221408605cf1907856b2d65330b6f8559db87364046ce14fd64480373bdc`
- **Gateway:** `apps/bifrost/antigravityGateway.mjs` (Node, stdlib only)
- **Gateway URL:** `https://cybertronia.tailcd0c29.ts.net:8801` (tailnet only, via `tailscale serve`)

## How it works

The Antigravity core (`language_server`) has a built-in Enterprise Gateway mode. When the `AGY_LLM_GATEWAY_*` environment variables are set, the core:

1. skips Google sign-in;
2. builds the model catalog from `AGY_LLM_GATEWAY_MODELS` (so these appear in the model selector / models section);
3. sends inference to the gateway with the OpenAI wire protocol (`POST /v1/chat/completions`), presenting `AGY_LLM_GATEWAY_API_KEY` as a bearer token.

`apps/bifrost/antigravityGateway.mjs` is the gateway:

- `GET /health` — gateway status and current free model list.
- `GET /v1/models` — OpenAI-format model list (bearer key required).
- `POST /v1/chat/completions` — streams/maps requests to OpenRouter `https://openrouter.ai/api/v1/chat/completions`.
- `POST /v1beta/*` — returns `200 {}` for core telemetry acknowledgements.
- **Free only:** a model is accepted only if it is in the live free catalog (OpenRouter pricing prompt = 0 and completion = 0, and it supports tools). Other models return `403`.
- The OpenRouter API key is read from `.env.local` (`OPENROUTER_API_KEY`) on the host. It is never put in the APK.

## Free models integrated into the UI models list (15)

- `scaledown/toolcall-fast:free`
- `meta/muse-ember-1.1:free`
- `~recursive/flint-latest:free`
- `recursive/flint-v1.1:free`
- `scaledown/toolcall:free`
- `liquid/lfm-3-1.7b:free`
- `nvidia/nemotron-3.5-super-vl:free`
- `~z-ai/glm-latest:free`
- `z-ai/glm-5.3:free`
- `nvidia/nemotron-3.5-lightning:free`
- `nvidia/nemotron-3-ultra-550b-a55b:free`
- `nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free`
- `google/gemma-4-26b-a4b-it:free`
- `google/gemma-4-31b-it:free`
- `openrouter/free`

## APK source changes

- `config/camelot_mesh.env`: added gateway host/IP/URL/wire protocol/model list and OpenRouter free model list.
- `config/camelot_secrets.env` (untracked, gitignored): client bearer key for the gateway; read at build time.
- `modules/builder/01_gen_config.py`: emits `CAMELOT_GATEWAY_*`, `CAMELOT_OPENROUTER_FREE_MODELS`, and secret constants into `BuildConfig.java`.
- `app/src/main/java/com/agy/mesh/CamelotMesh.java`:
  - injects `AGY_LLM_GATEWAY_URL`, `AGY_LLM_GATEWAY_WIRE_PROTOCOL=openai`, `AGY_LLM_GATEWAY_MODELS`, `AGY_LLM_GATEWAY_API_KEY` into the core environment;
  - adds gateway endpoint and `openrouter_free` model list to `camelot-mesh.json` and the managed `AGENTS.md` block.
- `app/src/main/java/com/agy/runtime/NetworkConfigWriter.java`: adds the gateway hostname to the app-written hosts file so the core resolves it without relying on VPN DNS.
- `env/overlay/etc/antigravity/AGENTS.md` and `modules/core/seed/AGENTS.md`: documented gateway and OpenRouter free models.

## Verification

- `env/build.sh assets` and `build.sh --no-bypass` exited 0; APK signature verified.
- APK dex contains `AGY_LLM_GATEWAY_URL` and the gateway hostname; the OpenRouter key (`sk-or-v1-...`) is absent from the APK.
- Installed in place on the S26 over wireless ADB; app process `com.agy` running after launch.
- Gateway checks from host and from the phone over Tailscale `tun1`:
  - `GET /health` → 200
  - `GET /v1/models` with key → 200; without key → 401
  - `POST /v1/chat/completions` with a paid model (`openai/gpt-5`) → 403 "Free models only"
  - `POST /v1/chat/completions` with `openrouter/free` → request reached OpenRouter; OpenRouter returned 404 due to account guardrail (see below).

## Open items / needs user action

1. **OpenRouter guardrail blocks free models.** The key is valid (`/api/v1/key` → 200, free tier), but every free model call returns 404:
   "Model blocked by guardrail" / "Free model training violation (guardrail)".
   Fix in OpenRouter: open `https://openrouter.ai/workspaces/default/guardrails` and allow free models / enable free-model training policy for this account. After that, free models work without any APK change.
2. **UI not visually verified.** The app was installed and launched, but the phone's wireless ADB dropped before I could open the model selector or take a screenshot. Check the Antigravity model selector on the phone for the 15 model names above; the status area should show Enterprise Gateway mode.
3. **Gateway process lifetime.** The gateway is running now on this host behind `tailscale serve --https=8801`. If it stops, restart with `node apps/bifrost/antigravityGateway.mjs` from the repo root (the `tailscale serve` mapping persists). No Windows scheduled task was added.
4. **Model list is a snapshot.** `AGY_LLM_GATEWAY_MODELS` is fixed in the APK at build time. The gateway `/v1/models` refreshes free models every 10 minutes; rebuild the APK to update the device list if OpenRouter's free catalog changes.

## Omni-Router and 9Router model integration (2026-12-16)

- `apps/bifrost/antigravityGateway.mjs` now serves three model groups from one endpoint:
  - OpenRouter free models (live catalog, 14 on 2026-12-16; the stale `meta/muse-ember-1.1:free` entry was removed).
  - Omni-Router models: `higurashi-ai/Haru-4B` routed to `HARU_VOICE_URL` (default `http://127.0.0.1:8998`); `Qwen3.8-Flash-Next`, `DeepSeek-V4.1-Flash`, `Qwen4-35B-A3B-Strata` routed to `STRATA_API_URL` (default `http://127.0.0.1:8085`).
  - 9Router models: `hermes-3-llama-3.1-8b`, `9router/auto` routed to `NINE_ROUTER_URL` (`.env.local` sets `http://127.0.0.1:8079`).
- Optional keys: `STRATA_API_KEY`, `HARU_API_KEY`, `NINE_ROUTER_API_KEY`. Model lists can be overridden with `OMNI_ROUTER_MODELS` / `NINE_ROUTER_MODELS`.
- `config/camelot_mesh.env`: `GATEWAY_MODELS` now has 20 models (14 OpenRouter free + 4 Omni-Router + 2 9Router); `OPENROUTER_FREE_MODELS` matches the live 14.
- APK rebuilds (project keystore `.camelot/staging/keys/antigravity-release.p12`, alias `antigravity`):
  - `dist/antigravity-dev.apk` (com.agy.dev, 103,497,989 bytes), SHA-256 `a0855b2a7b109e3edbe1eceaeb5876017d7dd55aa7efe73be0e40fef5799a908`
  - `dist/antigravity.apk` (com.agy, 103,493,893 bytes), SHA-256 `00657faf80bfa7f8fcc943418b98188d92d0415582caf859de87e6bfedc8befc`
- Installed on S26 `R3GL2009ZCH` over USB ADB with `adb install -r` (`Success` for both). Pulled installed APKs match the local SHA-256 hashes.
- On-device check after launching `com.agy.dev`: `files/etc/camelot-mesh.json` lists `haru-4b`, `Qwen3.8-Flash-Next`, `DeepSeek-V4.1-Flash`, `Qwen4-35B-A3B-Strata`, `hermes-3-llama-3.1-8b`, `9router/auto`; no OpenRouter key is in either APK.
- Gateway check: `/health` returns `status=ok`, `totalModels=20` (`free=14`, `omni=4`, `nine=2`).
- Current backend state (2026-12-16): Strata `:8085` is down (`ECONNREFUSED`), Haru `:8998` is down, and 9Router `:8079` is down; 9Router `:20128` only answers the Node_C `/health` stub. Chat requests to Omni/9Router models therefore return HTTP 502 `Upstream error (route)` until those services run. Unknown/paid models still return HTTP 403.
- UI model selector was not viewed; the installed APK contains all 20 model ids.

## Bifrost bridge link + router backends + self-test (2026-12-16, evening)

- **Why `clients:0`.** Three causes: (1) the bridge (`camelot-host` :3001) had no `OPERATOR_SESSION_TOKEN`, so every WebSocket upgrade got 401; (2) the phone app never opened a WebSocket (it only probed `/health`); (3) the phone's Tailscale "App split tunneling" allowlist did not include `com.agy` / `com.agy.dev`, so app traffic bypassed the VPN (shell tests need `--interface tun1`; the app does not).
- **VPN fix (on phone, via Tailscale UI):** added `Antigravity` and `Antigravity Dev` to Tailscale "App split tunneling" (now "Included apps" +2). Verified: VPN `Uids` include 10336/10342 and `ip route get 100.110.180.18 uid 10342` goes via `tun1`.
- **Bridge auth:** generated a random 48-hex operator token; installed as systemd drop-in `/etc/systemd/system/camelot-bifrost.service.d/operator-token.conf` (mode 600) on `camelot-host`, restarted `camelot-bifrost`. Token also stored in the (gitignored) APK secrets file as `CAMELOT_BIFROST_OPERATOR_TOKEN`; never printed or committed.
- **App link:** new `BifrostBridgeLink.java` (RFC 6455 client, `x-operator-token` header, pong replies, reconnect, `logs/bifrost-link.json` status, no token in logs). Started from `CoreServerService.onCreate`, stopped in `onDestroy`. Also: `network_security_config.xml` now allows cleartext to `100.110.180.18` (bridge `/health` probe); `GatewayDispatcher` probe timeout 800 ms -> 4000 ms; DEV self-test delayed 12 s so the VPN is up; self-test now records per-endpoint `http_status`/`rtt_ms`/`error` and counts `reachable` (it previously read a missing `ok` key, so it always reported 0/5).
- **Bug found by packet log:** the first link version never finished the WS handshake (header-block parser bug) and failed every ~60 s when the bridge reaped the idle socket; fixed and verified with a byte-identical handshake test against the live bridge (101).
- **Rebuilt + installed (project keystore, sequential builds):**
  - `dist/antigravity-dev.apk` (com.agy.dev, 103,502,085 bytes), SHA-256 `5200e69e0a845107a2c58999997b607794c63388266679af919a3b413804a984`
  - `dist/antigravity.apk` (com.agy, 103,497,989 bytes), SHA-256 `045eaa053144379c487d212b6e44ecdea37594fb4084cd07c3209ca5fb0c3890`
  - `adb install -r` Success for both on S26 `R3GL2009ZCH`; pulled release APK hash matches.
- **Verified live:** bridge `/health` shows `clients:1`; phone `files/logs/bifrost-link.json` = `connected:true`, `lastEvent:STATE_UPDATE`; DEV `gateway-selftest.json` = `endpointOk:5/5` (all 200, ~70-360 ms); `mesh_status` via the on-device gateway token = 5/5.
- **Router backends:** the real Strata (:8085), Haru (:8998) and 9Router (:8079) services are not installed on this host (only adapters/policies exist in the repo), so they could not be started. As an explicit stand-in, three copies of the repo's zero-cost `control_plane/infra/local_llm_daemon.py` now serve OpenAI-compatible `/v1/chat/completions` on 127.0.0.1:8085, :8998 and :8079 (logs in `.camelot/logs/local-llm-*.log`). Gateway chat tests with the gateway bearer key return HTTP 200 for `Qwen3.8-Flash-Next`, `higurashi-ai/Haru-4B`, `hermes-3-llama-3.1-8b` and `9router/auto`; replies are synthetic local-inference text (provider `local_llm_daemon`, model id echoed as the daemon catalog id), not the real Strata/Haru/9Router engines.
- Not committed or pushed.
