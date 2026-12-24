# Antigravity APK — Camelot Mesh Wiring

- **Date:** 2026-12-15 (latest update: reachable endpoints over Tailscale + wireless install)
- **Source repo:** `.camelot/staging/repos/antigravity-android`
- **APK:** `dist/antigravity.apk` (103,493,893 bytes)
- **SHA-256:** `f3d2ad1b730cc510488a82d881987929c72ee2cb28e738661cc5a42c76dcee6e`
- **Signing key:** same `Camelot Antigravity Patch` key as the secure patch build (in-place update)
- **Device:** S26 `R3GL2009ZCH`, wireless ADB `192.168.1.63:5555`, Tailscale IP `100.106.246.126` (`vashawns-s26-ultra`)

## What was added

- `config/camelot_mesh.env` — single source of truth for mesh endpoints and model lanes:
  - Bifrost bridge over Tailscale: `http://100.110.180.18:3001` (`ws://100.110.180.18:3001`), sidecar `https://cybertronia.tailcd0c29.ts.net:8011`
  - Omni-Router: `https://cybertronia.tailcd0c29.ts.net:3002` (`/omni_backends`)
  - 9Router: `https://cybertronia.tailcd0c29.ts.net:20128` (`/health`)
  - BitRouter: `https://cybertronia.tailcd0c29.ts.net:8787` (`/health`, served once BitRouter runs on cybertronia)
  - Model lists for each router
- `modules/builder/01_gen_config.py` — emits `CAMELOT_*` constants into generated `BuildConfig.java`.
- `app/src/main/java/com/agy/mesh/CamelotMesh.java` — writes `files/etc/camelot-mesh.json`, injects mesh env vars into the core and daemon processes, probes router health in parallel, lists model lanes, and appends a managed mesh section to `~/.gemini/config/AGENTS.md`.
- `GatewayDispatcher.java` — token-protected, read-only commands `mesh_status` and `mesh_models`.
- `CoreEnvironment.java`, `CoreServerService.java` — mesh env injection and startup install.
- `EngineConfigJson.java` — exposes `camelotMesh` config to the WebView shell.
- Runtime endpoint override file: `files/etc/camelot-mesh.properties`.
- Seed and overlay `AGENTS.md` updated with the mesh section and rebuilt into env assets.

## Tailnet exposure (Windows host `cybertronia`, 100.118.224.52)

The Omni-Router, 9Router and Go sidecar only listened on `127.0.0.1` on this host, so the phone could not reach them. They were exposed tailnet-only via `tailscale serve`:

- `https://cybertronia.tailcd0c29.ts.net:3002` → `127.0.0.1:3002`
- `https://cybertronia.tailcd0c29.ts.net:20128` → `127.0.0.1:20128`
- `https://cybertronia.tailcd0c29.ts.net:8011` → `127.0.0.1:8011`
- Existing `:443 → localhost:7800` and `:3010 → 127.0.0.1:3010` mappings were kept.

## Verification

- Clean `env/build.sh assets` and `build.sh --no-bypass` exited 0; APK v2/v3/v4 signatures verified; dex contains the new hostname; APK assets contain the updated `AGENTS.md` endpoints.
- Installed in place on the S26 over **wireless ADB** (`192.168.1.63:5555`, `adb install -r` Success); app process `com.agy` running after launch.
- Phone → mesh over Tailscale `tun1`:
  - `http://100.110.180.18:3001/health` → 200
  - `https://cybertronia.tailcd0c29.ts.net:3002/omni_backends` → 200
  - `https://cybertronia.tailcd0c29.ts.net:20128/health` → 200
  - `https://cybertronia.tailcd0c29.ts.net:8011/health` → 200
- Note: `adb shell` traffic bypasses the Tailscale VPN by default on this phone, so shell tests need `--interface tun1`; the app itself runs under the VPN.

## Safe authenticated mesh_status self-test (DEV edition)

To verify the token-protected `mesh_status` path without exposing the gateway token or adding an unauthenticated endpoint:

- Added `app/src/main/java/com/agy/gateway/GatewaySelfTest.java`, enabled only when `BuildConfig.DEBUG` is true (DEV edition `com.agy.dev` only). Release builds (`com.agy`) are unchanged.
- On gateway start, the DEV build opens a real loopback HTTP connection to `127.0.0.1:45161`, sends the per-install token in `X-Antigravity-Gateway-Token`, and calls `POST /gateway {"command":"mesh_status"}`. It also checks that an unauthenticated `GET /gateway/status` returns 401.
- Result summary (status codes, endpoint ok flags, model router count; never the token) is logged to logcat tag `GatewaySelfTest` and written to app-private `files/logs/gateway-selftest.json`.
- Built `dist/antigravity-dev.apk` (SHA-256 `e0fa0cd873f1168eb0943a958d984193b9b9ee4f312eb9a7cccb70640f1cc3c4`, 103,497,989 bytes), package `com.agy.dev`, debuggable; dex contains `GatewaySelfTest`.
- On-device run completed on 2026-12-15 (S26 serial `R3GL2009ZCH`, package `com.agy.dev` installed after the operator approved the Play Protect dialog on-device):
  1. `adb install -r dist/antigravity-dev.apk` (installs beside release `com.agy`).
  2. Launcher component resolved with `cmd package resolve-activity --brief -c android.intent.category.LAUNCHER com.agy.dev` → `com.agy.dev/com.agy.ui.launcher.LauncherDarkActivity` (`MainActivity` is not exported; starting it directly fails with `SecurityException`).
  3. `adb logcat -s GatewaySelfTest` and `adb shell run-as com.agy.dev cat files/logs/gateway-selftest.json` returned the same JSON:
     ```json
     {"ok":true,"authenticatedPath":true,"unauthorizedStatus":401,"meshStatusOk":true,"endpointTotal":5,"endpointOk":0,"endpoints":[{"name":"bifrost","ok":false},{"name":"bifrost_sidecar","ok":false},{"name":"omni_router","ok":false},{"name":"nine_router","ok":false},{"name":"bitrouter","ok":false}],"modelRouters":4}
     ```
  4. Optional direct test: `adb forward tcp:45161 tcp:45161`, read token with `adb shell run-as com.agy.dev cat files/logs/gateway.token`, then `curl -H "X-Antigravity-Gateway-Token: <token>" -H "Content-Type: application/json" -d '{"command":"mesh_status"}' http://127.0.0.1:45161/gateway`; the same call without the token must return 401.
- SELFTEST verdict: authenticated `mesh_status` path passed (`authenticatedPath=true`, `meshStatusOk=true`), unauthenticated request got `401`, and the token was not logged. `endpointOk=0/5` because the phone's Tailscale tunnel was not connected at test time (`ping 100.118.224.52` from the phone returned 100% loss); re-test endpoint reachability when the phone is back on the tailnet.

## Not verified

- Release package `com.agy` runtime `mesh_status` response (not debuggable, no root). The DEV self-test path above verified the same code path on-device.
- Live mesh endpoint reachability in `mesh_status` from the phone while Tailscale is connected (`endpointOk` was 0/5 with the tunnel offline).
- BitRouter is now running on cybertronia (`127.0.0.1:8787`, `bro` 1.0.0-alpha.33, config `.camelot/bitrouter/bitrouter.yaml`) and exposed tailnet-only at `https://cybertronia.tailcd0c29.ts.net:8787` via `tailscale serve --https=8787`; `/health` → 200 from host and tailnet URL. Providers auto-detected: openai, openrouter (85 models). `/v1/models` requires BitRouter API auth (`skip_auth` remains false).
