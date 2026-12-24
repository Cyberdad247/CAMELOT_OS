# J2 → Excalibur v2 Integration Feedback

- Target: `https://github.com/Cyberdad247/J2.git` (Octa-Jarvis, Android Kotlin app)
- Intake HEAD: `6019537` ("chore(site): publish Octa-Jarvis v1.0.6 update manifest [skip ci]")
- Method: read-only shallow clone into `.camelot/staging/repos/J2`; static review only. No dependencies installed. No repository code run. No commits or pushes.
- Integration target: Excalibur v2 surface in `apps/excalibur-cmd-1/public/v2/` (`v2-engine.js`, `index.html`) and the Express API in `apps/excalibur-cmd-1/src/server/apiApp.ts`.
- Generated UTC: 2026-12-15

## Verdict: ACCEPT as a separate Android edge app; do not merge into Excalibur v2

J2 is a strong private Android assistant: native Kotlin + Compose, 68 registered tools,
accessibility screen control, voice, memory, and on-device ARM64 GGUF inference. Its
security direction is good (encrypted keys, untrusted-text sanitizing, explicit stop
controls). But it has no network control API for a remote control plane, and several
fork/update/signing issues must be fixed before Excalibur v2 treats it as a managed
mobile node. Keep J2 as an independent APK and integrate through a narrow, signed bridge.

## What J2 Is

- Private sideloaded Kotlin app for Android 14+ (`minSdk 31`, `targetSdk 36`,
  `compileSdk 37`), package `com.jarvis.assistant` (`README.md:4`,
  `app/build.gradle.kts:50-63`). 179 files under `app/src/main`, 28 unit-test files.
- Capabilities from `README.md:10-18`: provider fallback (OpenAI-compatible, Gemini,
  Anthropic, and presets), Fish Audio/ElevenLabs streaming TTS, 68 phone tools,
  notification listening, accessibility screen automation, Room memory + FTS4,
  always-on listening with wake word, and on-device GGUF (`OnDeviceGgufEngine.kt`).
- Android integration hooks already present: `ACTION_ASSIST`, `ACTION_VOICE_COMMAND`,
  `ACTION_SEND`, `ACTION_SEND_MULTIPLE`, `ACTION_PROCESS_TEXT`, quick-settings tile,
  notification listener, and accessibility service
  (`app/src/main/AndroidManifest.xml:88-180`).
- The APK has no HTTP/WebSocket server. There is no `ServerSocket`/`HttpServer`/Ktor
  in `app/src/main/java`. `server.js` is a desktop companion page and APK download
  server, not a phone control endpoint (`server.js:462-530`).

## Integration Surface Map

| Excalibur v2 surface | Location | Use for J2 |
|---|---|---|
| Bifrost mesh node list | `apps/excalibur-cmd-1/public/v2/v2-engine.js:4-60` | Add a Jarvis node only when a real health/telemetry endpoint exists |
| Node rail rendering | `v2-engine.js:95-127`; `public/v2/index.html:279-303` | Show Jarvis status, device model, tailnet state |
| Rune dispatch | `v2-engine.js:344-361`; `src/server/runeHttpAdapter.ts:1-45` | Option: new allowlisted `//JARVIS` rune or a dedicated mobile route |
| Server route registration | `src/server/apiApp.ts:77-103` | Add `app.use('/api/mobile/jarvis', ...)` with its own auth gate |
| CORS allowlist | `src/server/apiApp.ts:37-46` | Extend only if the Jarvis bridge serves a separate origin |
| QR / pill onboarding | `src/server/qrPill.ts:13-18` | Platform type only allows `termux`, `linux`, `windows`; add `android` if Jarvis uses pills |
| Mobile stream gateway | `control_plane/mobile/excalibur_stream_gateway.py:115-184` | Already has ADB connect/tap/key; extend with explicit `am start` intent dispatch |
| Mobile dispatcher | `control_plane/dispatch/excalibur_mobile_dispatcher.py:115-157` | Currently simulated numbers (`ram_measured_mb = 245.8`, `tests_executed = 48`); do not present as real J2 telemetry |
| Hermes chat | `v2-engine.js:795-832`; `index.html:386-440` | Can route prompts, but keep J2's API keys on the phone |

## Prioritized Feedback

### P0 - Fork identity and update feed still point upstream

- `AppUpdateChecker.kt:88-94` hard-codes `sahilsahilimtiyaz-code/J2` for feed, Pages,
  and download page.
- `site/version.json:4-5` and `.github/workflows/release.yml:139-140` write the same
  upstream URLs.
- Risk: the fork auto-updates from upstream builds, not from `Cyberdad247/J2`. If the
  signing key differs, updates fail; if the upstream feed changes, the fork silently
  points somewhere else. Fix all three locations (or disable the updater in the fork),
  add an upstream attribution section, and add a `LICENSE` file (none exists; MIT is
  declared in `package.json`).

### P1 - Update verification and CI signing checks are too weak

- `UpdateManifest` parses `sha256` (`AppUpdateChecker.kt:26-30`) but the field is never
  checked; `openDownload` only opens a browser URL (`AppUpdateChecker.kt:149-160`).
  No hash verification exists in `app/src/main`. Android's signature check helps, but
  add explicit SHA-256 validation before offering install, and enforce
  `minSupportedVersionCode`.
- `.github/workflows/build.yml:90-91` runs `apksigner verify ... || true`. The `|| true`
  hides signature failures. Remove it and fail the build on bad signature.
- Release publishes a debug APK (`release.yml:108`, `:127`), signed with a stable key.
  Prefer a signed release variant with minify/shrink for the fork integration build.

### P1 - Backup setting contradicts the design decision

- `AndroidManifest.xml:79` has `android:allowBackup="true"`.
- `DECISIONS.md:26` says `android:allowBackup="false"` because encrypted DataStore cannot
  be restored without the Keystore key, and the app provides explicit JSON export.
- Set `allowBackup=false` or add backup rules. Otherwise Room memories/chat data and
  preferences may enter device cloud backup.

### P1 - No phone-side control endpoint; companion server is unauthenticated

- The Android app exposes no HTTP/WebSocket API (confirmed by source scan).
- `server.js:458-530` binds `0.0.0.0:3000` and serves `/health`, `/api/status`, and the
  APK download with no auth. Do not expose this as the Jarvis API. If used for setup,
  bind loopback or add a token and a clearly read-only status response.

### P1 - Version numbers disagree

- `package.json:3`, `server.js:451/464`, and README call it `3.1.0`.
- Android build computes `versionName = 1.0.<GITHUB_RUN_NUMBER>` and
  `versionCode = 100 + run` (`app/build.gradle.kts:18-19`, `:62-63`).
- `site/version.json:2-3` says `versionCode 106`, `versionName 1.0.6`.
- Use one source of truth and show the same version in site, server, About screen, and
  Excalibur node telemetry.

### P2 - CI does not run lint, though README claims it does

- `.github/workflows/build.yml:78` runs only
  `gradle testDebugUnitTest assembleDebug --no-daemon --stacktrace`.
- `README.md:8` says `lintDebug` is green and lists 206 unit tests across 27 suites; the
  repo has 28 test files and 219 `@Test` annotations. Add `lintDebug` to CI and refresh
  the test count from actual output.
- No instrumentation/on-device test job exists. Hardware behavior (accessibility,
  notification listener, calls, SMS) is only checked manually in README.

### P2 - Suggested Excalibur v2 integration design

Do not copy Kotlin code into the web app. Add three layers:

1. **Launch and handoff over existing mobile path (low risk, no new listener).**
   - Excalibur can send `ACTION_ASSIST` or `ACTION_PROCESS_TEXT` to
     `com.jarvis.assistant/.MainActivity` over ADB/Tailscale. `MainActivity.kt:40-102`
     already handles these actions.
   - Share/PROCESS_TEXT only stages the content and waits for the user to pick an
     action (`JarvisCore.kt:3562-3568`), so it is not an auto-run remote command.
2. **Opt-in Jarvis bridge in the app (real telemetry and structured tasks).**
   - Add a foreground service listening only on loopback or Tailnet TLS, default off.
   - Use a signed envelope with nonce and expiry, similar to the Hub edge envelope or
     `qrPill.ts` HMAC pattern. Include `android` platform support in `qrPill.ts` if a
     QR pill is used.
   - Allowlist only: `status`, `ask` (read-only prompt), `device_status`,
     `read_notifications` (already redacted), and explicit gated actions. Never expose
     raw shell. Every write action must pass J2's `ConfirmationGate`, log to
     `ActionLogStore`, and honor the STOP banner/receiver
     (`AndroidManifest.xml:185`, `README.md:16`).
3. **Excalibur v2 UI and API.**
   - Add node `jarvis-android` to `BIFROST_NODES` in `v2-engine.js:4-60` with its real
     Tailnet IP and a health URL.
   - Add a "Jarvis Edge" panel in `public/v2/index.html` and handlers in
     `v2-engine.js` next to `refreshHubFabric` / `refreshWatchtower`.
   - Add `/api/mobile/jarvis` routes in `apiApp.ts:77-103` with auth and tests in
     `src/server/excaliburServerRoutes.test.ts`. Show HITL approvals in the existing
     sign-off inbox instead of hidden auto-execution.
   - Replace simulated output in `excalibur_mobile_dispatcher.py` with real J2
     responses, or clearly label simulation and never mix it with live node data.

### P3 - Useful reuse and watch items

- **Offline inference:** `OnDeviceGgufEngine.kt` and `LocalAiModels.kt` (LFM2.5
  350M/1.2B, `llama-android:0.1.1`, `app/build.gradle.kts:161`) are a good reference
  for Excalibur's offline edge mode under the 4 GB node cap. Test battery/thermal cost
  before enabling by default.
- **Untrusted text handling:** `SecurityShield.kt:60-166` (prompt-injection patterns
  and OTP/API-key redaction) and `:237` (`inspectToolCall`) are good patterns for
  Excalibur inputs that come from notifications, screen text, or share intents.
- **Secret storage:** `SecretCipher.kt:38-55,73-166` uses Android Keystore AES-256-GCM.
  Keep J2's provider keys on the phone; never forward them to Excalibur or WorldTree.
- **Default screen control:** `SettingsModels.kt:221` defaults `screenControlEnabled` to
  `true` (effective once accessibility is enabled). For remote bridge sessions, require
  explicit opt-in and confirmation for calls, SMS, WhatsApp, and screen automation.

## What Is Already Strong

- Native Kotlin, Compose, Room, DataStore, coroutines/Flow; no WebView screens in the app.
- Hardware-backed key storage and HTTPS-only network config (plain HTTP only for
  localhost/127.0.0.1/10.0.2.2 in `network_security_config.xml`).
- Safety gates: `ConfirmationGate`, action log, STOP banner/notification, accessibility
  service protected by `BIND_ACCESSIBILITY_SERVICE` (`AndroidManifest.xml:172-181`).
- Real on-device inference path and many unit tests; honest "zero fake activity" rules.

## Checks Run

- Static source and file inspection only. No Gradle build, no APK install, no network
  calls to the app, no code changes to `J2` or Excalibur v2.
- Evidence paths are relative to the J2 clone unless prefixed with
  `apps/excalibur-cmd-1/` or `control_plane/`.
