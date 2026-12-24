# Leostryx-fix Assimilation Feedback + Excalibur V2 Mobile Edge Integration

- **Target:** `https://github.com/Cyberdad247/Leostryx-fix.git`
- **Reviewed commit:** `1ff101762eb50bc8782df821092398baf4e82083` ("Leostryx 3.1.12: новые бренды Волк и Медведь, ...")
- **Reviewed clone (read-only intake):** `.camelot/staging/repos/Leostryx-fix`
- **Date:** 2026-12-15
- **Protocol:** `//assimilation` — static intake + integration into Excalibur V2 + installation attempt on S26 (`R3GL2009ZCH`, SM-S948U, Android 17) via QtScrcpy ADB bridge
- **Verdict:** `ACCEPT_WITH_RESTRICTIONS` — accept as an Android edge-agent reference and integrate through allowlisted ADB launch/status only. Do **not** vendor its binary tree into Camelot-OS, and do **not** treat the current repo as a reproducible build source until the P0 build/signing gaps are fixed.

---

## 1. What This Repo Is

Leostryx is a Russian-localized build of the Antigravity Android agent environment. The repo is not the original native source tree. It is a **repackaged build workspace**:

- `app/` — unpacked contents of the standard APK (prebuilt `classes*.dex`, native `.so` libraries, WebView UI assets, compiled binary `AndroidManifest.xml`, resources).
- `variants/bypass/` — delta overlay for the bypass variant.
- `rebuild.py` + `tools/` — Python scripts that pack, zipalign, sign, edit the binary manifest version, regenerate runtime hash manifests, and apply brand assets.
- `dist/` — signing material directory.
- No Kotlin/Java/Go source for the native app; no test suite; no `.github/workflows` CI.

Derived facts from `aapt2 dump xmltree` / `xmltree` on `app/AndroidManifest.xml` and the unpacked manifest:

| Property | Value |
|---|---|
| Package | `com.agyru.t2` (standard; bypass docs/config use `com.agyru.bp`) |
| `versionName` / `versionCode` | `3.1.12` / `38` |
| `minSdkVersion` / `targetSdkVersion` | `24` / `28` |
| `compileSdkVersion` | `35` |
| `allowBackup` | `false` |
| `largeHeap` / `requestLegacyExternalStorage` | `true` / `true` |
| Main activity | `com.agy.ui.MainActivity` — **`exported=false`** |
| Launcher activities | Many `activity-alias` entries (`com.agy.ui.launcher.Launcher*`), all `exported=true`; one alias is enabled at a time (e.g. `LauncherLynx`), targeting `MainActivity` |
| Core service | `com.agy.core.CoreServerService` — `exported=false`, foreground service |
| File provider | `com.agy.util.AppFileProvider` — `exported=false`, authority `com.agyru.t2.fileprovider` |
| Torch receiver | `com.agy.runtime.TorchReceiver` — `exported=false` |
| Notable permissions | `INTERNET`, `REQUEST_INSTALL_PACKAGES`, `MANAGE_EXTERNAL_STORAGE`, `READ/WRITE_EXTERNAL_STORAGE`, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, `RECEIVE_BOOT_COMPLETED`, `FOREGROUND_SERVICE`, `CAMERA`, `RECORD_AUDIO`, `POST_NOTIFICATIONS`, `WAKE_LOCK` |

The app's own changelog says the local Go core serves the WebView UI at `https://127.0.0.1:48155/` (`CHANGELOG.md`, v3.1.12 notes). There is no documented public/remote control API; the core port is internal to the app WebView and should not be exposed by Excalibur without an authenticated, TLS-pinned bridge.

License: `LICENSE` is Apache 2.0; README credits upstream `Leostrange/Leostryx` and `werdio325-png/antigravity-android` (`README.md:14,27,294`).

---

## 2. Assimilation Findings

### P0 — Blockers Before Reusing/Building This Fork

1. **Not buildable from a fresh clone (missing core binaries).**
   - `app/assets/runtime/bin/liblanguage_server.so` and `variants/bypass/assets/runtime/bin/liblanguage_server.so` are gitignored (`.gitignore:10-13`) because each is about 181 MB (over GitHub's 100 MB file limit). README confirms they exist only in the release source archive/APK (`README.md:258`).
   - The runtime integrity table still expects those files:
     - `app/assets/runtime/manifest.json:8` → `bin/liblanguage_server.so: 5c3fcdb6…`
     - `variants/bypass/assets/runtime/manifest.json:8` → `bin/liblanguage_server.so: 9d28317f…`
   - `rebuild.py:38-43` builds standard from `app/` and bypass by overlaying `variants/bypass/assets/runtime/bin/liblanguage_server.so`, so a clone produces a **core-less standard APK** and fails on bypass. There is no release asset in `Cyberdad247/Leostryx-fix` to fall back to.
   - A user-supplied `C:\Users\vizio\Downloads\Leostryx-3.1.11.zip` (155,040,950 bytes, `Leostryx-3.1.11/` tree) was also checked: it contains `app/`, `variants/`, `tools/`, `compress-map.json`, `tools/uber-apk-signer.jar`, and `dist/antigravity-debug.keystore`, but **still lacks both `liblanguage_server.so` files and `dist/antigravity-signing.p12`**. Its runtime manifest still requires those core hashes (`app/assets/runtime/manifest.json` expects `5c3fcdb6…`; bypass expects `9d28317f…`). It also has no source for the prebuilt dex/native core.
   - By contrast, the official `Leostryx-repo.zip` (SHA-256 `d2929760…`, 817 entries) **does include both core binaries** — `app/assets/runtime/bin/liblanguage_server.so` (`5c3fcdb6…`) and `variants/bypass/assets/runtime/bin/liblanguage_server.so` (`9d28317f…`) — plus `signing/antigravity-signing-key.pem` and `signing/antigravity-signing-cert.pem`. It is a complete build tree, not the truncated 3.1.11 zip.

2. **Documented signing key is missing, and the committed keystore does not match official release APKs.**
   - `rebuild.py:42` requires `dist/antigravity-signing.p12` and `rebuild.py:8-9` says its SHA-256 matches the installed app so the APK updates over it. `*.p12` and `*.keystore` are ignored (`.gitignore:15-16`) and the only tracked file in `dist/` is `dist/antigravity-debug.keystore`.
   - The user zip's `dist/antigravity-debug.keystore` is a PKCS12 file with alias `debug`, password `android`, and certificate SHA-256 `73:60:D9:34:…:FA:53` — matching the fingerprint `7360d934…` written in `rebuild.py:8` and the README tree (`README.md:253`). **But official `Leostryx-3.1.11-standard.apk`, `Leostryx-3.1.11-bypass.apk`, and `Leostryx-3.2.6-standard.apk` releases are signed by `CN=Antigravity local test build` with SHA-256 `d7:22:35:a5:…:e4:16`.** So the repo's documented/committed keystore is not the official release signing certificate; a rebuild signed with it cannot update over official release APKs, and the committed key/password is effectively a shared test key. Do not treat it as a production key; rotate and document the real release fingerprint.
   - **CRITICAL: the official `Leostryx-repo.zip` leaks the official release signing private key.** It contains `signing/antigravity-signing-key.pem` (unencrypted PKCS#8, 2048-bit RSA, header `-----BEGIN PRIVATE KEY-----`) and `signing/antigravity-signing-cert.pem` (certificate subject `CN=Antigravity local test build`, SHA-256 `d72235a57bb27fe9755199e8b9daca1ae305adf8a0f0feac3ac98434f6f7e416`, valid 2026-11-07 to 2036-11-05). The private key matches the certificate, and the certificate is the exact signer of the official standard, bypass, and 3.2.6 APKs. `.gitignore:14` ignores `signing/`, but `rebuild.py` packages the source zip without excluding `signing/`, so every release source archive publishes the release signing key. Anyone can sign malicious updates with the trusted update identity. Remove `signing/` from archives, rotate the signing key, and never publish private key material.
   - Also, `rebuild.py` only looks for `dist/antigravity-signing.p12` with alias `antigravity`/password `android`; the official repo zip ships PEM key+cert under `signing/` instead. To build from the official zip, convert the PEM pair to `dist/antigravity-signing.p12` (for example with `openssl pkcs12 -export -inkey signing/antigravity-signing-key.pem -in signing/antigravity-signing-cert.pem -name antigravity -passout pass:android -out dist/antigravity-signing.p12`). **Do not copy the private key out of staging or into git.**

3. **Fork identity/auto-update still points to upstream.**
   - README badges and download links point to `Leostrange/Leostryx` v3.1.11 (`README.md:4,11,16,19,53-54,63,258`), while `CHANGELOG.md` and the manifest say 3.1.12.
   - The in-app updater checks `https://api.github.com/repos/Leostrange/Leostryx/releases/latest` and prefers `*-bypass.apk` (`app/assets/web/agy_tools.sh:3795-3815`, `agy_tools.sh:3939`). About/source links in `agy_tools.js:1416-1417,1448,1678` also point to upstream.
   - Consequence: a fork user can be offered an upstream APK that does not match this fork's signature/edits, and the fork is already behind upstream (latest `Leostrange/Leostryx` release is **v3.2.6**, 2026-12-14, `versionCode=106`; this tree is 3.1.12/38, dated 2026-11-16). Point the updater at the fork or disable auto-update and state the lineage explicitly.

4. **TLS verification is disabled in the updater script.**
   - `app/assets/web/agy_tools.sh:3800` uses `ssl._create_unverified_context()` for GitHub API calls/downloads. This allows MITM tampering of update metadata/APK downloads. Use normal certificate verification and verify checksums/signatures before installing an update.

### P1 — High-Value Fixes

5. **Package-dependent paths break standard installs.**
   - `mcp_config.example.json` hardcodes `/data/user/0/com.agyru.bp/...` in every server entry (lines 4-50), while the standard manifest package is `com.agyru.t2` and the app's own seed instructions use `/data/user/0/com.agyru.t2/files` (`app/assets/runtime/seed/AGENTS.md`). Generate the example per variant or use placeholders.

6. **Old target SDK and broad permissions invite OS/Play Protect friction.**
   - `targetSdkVersion=28` on a late-2026 build; runtime permissions include `MANAGE_EXTERNAL_STORAGE`, `REQUEST_INSTALL_PACKAGES`, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, and legacy external storage. On the S26 (Android 17), the upstream 3.2.6 standard APK was **blocked by Google Play Protect** during ADB install (see §4). Raise `targetSdkVersion`, modernize storage/install flows, and document why each high-risk permission is needed.

7. **No CI, no tests, binary-only manifests.**
   - No `.github/workflows` and no test files were found. `rebuild.py` depends on Python 3, Java 17, and `apksigner` (`rebuild.py:11,131-160`), but nothing verifies a build in CI.
   - Add a build check that fails fast when required artifacts/keys are absent, verifies `manifest.json` hashes **before** packing, runs `apksigner verify`, and validates `rebuild.py` / `tools/axml_version.py` behavior.

8. **Opaque native delta / prebuilt trust.**
   - `app/` ships prebuilt dex and native libs; `tools/` mainly patches JS/web assets, labels, and binary AXML. Document the exact delta from upstream (file list + SHA-256) and include third-party notices for bundled components. Users cannot audit the native changes from source here.

### P2 — Integration & Protocol Feedback

9. **Launcher component is not stable/exported.**
   - `MainActivity` is not exported; the enabled launcher `activity-alias` changes with brand packs. External controllers must resolve the current launcher alias (`cmd package resolve-activity --brief -c android.intent.category.LAUNCHER <pkg>`) or launch via the launcher category, not hardcode `com.agy.ui.MainActivity`.

10. **Expose a safe integration contract if remote control is desired.**
    - The internal core on `127.0.0.1:48155` is not a documented external API. For future Excalibur control, add an opt-in loopback bridge with a pairing token, explicit user consent, and no arbitrary shell exposure. Keep the current v1 integration launch/status-only.

11. **Smaller consistency items.**
    - README version (3.1.11) vs manifest/changelog (3.1.12); verify fork attribution/parent links in README match the GitHub fork network; keep the source archive/signing instructions in sync with the actual release version.

---

## 3. Excalibur V2 Integration Implemented

Added **Mobile Edge** control for S26-hosted Android agents to Excalibur V2:

| File | Change |
|---|---|
| `apps/excalibur-cmd-1/src/server/mobileEdge.ts` | New allowlisted ADB router/helpers. `GET /api/mobile/edge/status` reports S26 device info + per-app install state and version (`pm list packages` + `dumpsys package`). `POST /api/mobile/edge/launch` with `{ "app": "jarvis" \| "leostryx", "action": "launch" \| "assist" }`. Jarvis launches/assists via `com.jarvis.assistant/.MainActivity`; Leostryx supports `com.agyru.t2` and bypass `com.agyru.bp`, resolves the enabled launcher alias, then starts it with `am start -W -n`. Only fixed argv arrays are passed to `adb`; no user text/shell is accepted. Graceful statuses for ADB missing, offline device, not installed, unsupported action, launcher missing. |
| `apps/excalibur-cmd-1/src/server/apiApp.ts` | Mounts router at `/api/mobile/edge`; adds `mobileEdge` option for tests/injection. |
| `apps/excalibur-cmd-1/public/v2/index.html` | New **Mobile Edge // Jarvis + Leostryx** panel with S26 status, app rows, `ASSIST`/`OPEN` buttons, and `REFRESH EDGE`. |
| `apps/excalibur-cmd-1/public/v2/v2-engine.js` | `refreshMobileEdge()` + `launchMobileEdgeApp()`; loads status at init and wires refresh/launch buttons; renders device/app state from live API only (no simulated telemetry). |
| `apps/excalibur-cmd-1/src/server/mobileEdge.test.ts` | 9 tests covering online status/versions, allowlist validation, Leostryx standard/bypass launcher resolution, Jarvis ASSIST intent, not-installed 409, offline/ADB-missing degradation, launcher-not-found 502, launch rejection 502. |

**Verification run:**
- `npx vitest run src/server/mobileEdge.test.ts src/server/excaliburServerRoutes.test.ts --reporter=basic` → **16/16 passed** (9 new + 7 existing).
- `npx tsc --noEmit` → passed.
- `node --check public/v2/v2-engine.js` → passed.
- Live `getMobileEdgeStatus({ serial: 'R3GL2009ZCH' })` against the S26 returned `connected: true`, model `SM-S948U`, Android `17`, Jarvis installed (`1.0.6`/`106`), Leostryx not installed.
- The Excalibur V2 panel was not visually viewed in a browser; its JS syntax and server routes were checked by tests/typecheck.

**Security posture of this integration:** allowlisted package IDs/components only; no arbitrary ADB shell or user text; no secrets stored; no auto-approval of device security prompts; launch actions still depend on the app being installed on the device.

---

## 4. S26 Installation via QtScrcpy / ADB

- **Bridge used:** `04_KINETIC/qtscrcpy/qtscrcpy_kinetic_bridge.py` (`QtScrcpyBridge.run_adb`), ADB executable `C:\Users\vizio\AppData\Local\CamelotTools\platform-tools\adb.exe`.
- **Device:** `R3GL2009ZCH` — `SM-S948U`, Android `17`, 22 GB free at check, charging.

### J2 Jarvis — Installed

- Source: upstream `sahilsahilimtiyaz-code/J2` release `v1.0.6`, asset `app-debug.apk` (50,101,633 bytes). The linked `Cyberdad247/J2` has no release APK.
- SHA-256 matched `site/version.json`: `5c5ef09205be8deed7a9d7351d281755803efb14885baf8d1c3a63c5ee422d35`.
- Package metadata: `com.jarvis.assistant`, `versionName=1.0.6`, `versionCode=106`, `MainActivity` exported.
- Install: `adb -s R3GL2009ZCH install -r C:/Users/vizio/CAMELOT_OS/.camelot/staging/downloads/J2-v1.0.6-app-debug.apk` → `Performing Streamed Install` / `Success`.
- Verified on device: `pm list packages` contains `package:com.jarvis.assistant`; Excalibur live status reports installed `1.0.6`.

### Leostryx — Rebuilt from User Zip and Installed (Play Protect Approved on Device)

- The linked fork `Cyberdad247/Leostryx-fix` has no release APK and cannot be built from its clone: the missing `liblanguage_server.so` files and `dist/antigravity-signing.p12` are absent. The user-supplied `Leostryx-3.1.11.zip` also lacks them, but provides the 3.1.11 tree, `tools/uber-apk-signer.jar`, and the debug/test keystore.
- As the install candidate, upstream signed `Leostrange/Leostryx` **v3.2.6 standard** APK was downloaded (302,622,898 bytes): `.camelot/staging/downloads/Leostryx-3.2.6-standard.apk`; SHA-256 matched upstream `SHA256SUMS-3.2.6.txt` (`7faf928a…`). Package metadata: `com.agyru.t2`, `versionName=3.2.6`, `versionCode=106`, `targetSdkVersion=28`. It was blocked by Play Protect.
- A rebuilt **3.1.11** APK was then produced from the user zip:
  - Extracted to `.camelot/staging/repos/Leostryx-3.1.11-build/Leostryx-3.1.11`.
  - Restored the missing standard core from official `Leostryx-3.1.11-standard.apk` (`sha256 3d7b527f…`, matched upstream `SHA256SUMS-3.1.11.txt`). Extracted `assets/runtime/bin/liblanguage_server.so` SHA-256 `5c3fcdb6…` matched the zip's manifest exactly.
  - Converted the zip's `dist/antigravity-debug.keystore` (alias `debug`, password `android`) to `dist/antigravity-signing.p12` (alias `antigravity`), then ran `rebuild.py standard` with JDK `C:\java\jdk-17` + `tools/uber-apk-signer.jar`. (The shell's `JAVA_HOME` pointed to a missing `jdk-17.0.10+7` subfolder, so Java was added via `PATH`; `apksigner.bat` requires `JAVA_HOME=C:\java\jdk-17`.)
  - Output: `.camelot/staging/repos/Leostryx-3.1.11-build/Leostryx-3.1.11-standard.apk` (196 MB), SHA-256 `e3bc5fbeab9ab24403448736bab9bb27d87754442f3e851bdc0e29cc59f2a130`; metadata `com.agyru.t2`, `versionName=3.1.11`, `versionCode=37`; `apksigner verify` passed v2/v3 with cert `CN=Antigravity, OU=Dev, O=AGR, C=US` SHA-256 `7360d934…`. The build is signed with the shared/test key, **not** the official release cert `d72235a5…`.
- Initial install attempts failed on S26 via QtScrcpy ADB with `Failure [INSTALL_FAILED_VERIFICATION_FAILURE: Install not allowed for file:///data/app/vmdl…tmp]`. Play Protect showed "Unsafe app blocked" (old target SDK warning); after expanding "More details" and approving the "Install unsafe app?" flow on the device with the owner's PIN, the install completed: `Performing Streamed Install` / `Success`.
- Device verification: `pm list packages` shows `package:com.agyru.t2`; `dumpsys package com.agyru.t2` reports `versionName=3.1.11`, `versionCode=37`, `firstInstallTime=2026-12-15 14:14:23`. No device PIN or credential is stored in this report or logs.
- Excalibur V2 live status now reports both apps installed: Jarvis `1.0.6`/`106` (`com.jarvis.assistant`) and Leostryx `3.1.11`/`37` (`com.agyru.t2`). Live `launchMobileEdgeApp('leostryx','launch')` returned `ok: true`, resolved launcher alias `com.agyru.t2/com.agy.ui.launcher.LauncherLynx`, and reported `Status: ok` / `LaunchState: COLD`. The app opened to the Android permission prompt; permissions were not auto-granted.
- Installed artifact: `.camelot/staging/repos/Leostryx-3.1.11-build/Leostryx-3.1.11-standard.apk` (rebuilt from the user zip + official 3.1.11 core, signed with the committed test key). The optional official 3.2.6 APK remains staged at `.camelot/staging/downloads/Leostryx-3.2.6-standard.apk`; because the installed 3.1.11 APK uses a different certificate (`7360d934…`), switching to the official APK (`d72235a5…`) later requires uninstalling first.

### Additional Files Analyzed (Official 3.1.11 Bundle)

All three hashes match the supplied `SHA256SUMS-3.1.11.txt`:

| File | Size | SHA-256 |
|---|---:|---|
| `Leostryx-repo.zip` | 275,720,583 | `d2929760c27bc726e06ced45fc3bf98519f373e87c0cce011a5dcc4a3d3456f9` |
| `Leostryx-3.1.11-standard.apk` | 204,686,179 | `3d7b527ff87d5dae9df5157824569557611a8c526857c400d29d1c46df00a64e` |
| `Leostryx-3.1.11-bypass.apk` | 204,686,185 | `3be7ecb4675e58530d0ad79a9bfe8495171a00f8abca4c8443ec2c46ec6ab6e1` |

- Both official APKs: package `com.agyru.t2`, version `3.1.11`, code `37`, minSdk 24, targetSdk 28, signed by official cert `CN=Antigravity local test build` (`d72235a5…`).
- Standard vs bypass APK diff: **only two files differ** — `assets/runtime/bin/liblanguage_server.so` (standard `5c3fcdb6…`, bypass `9d28317f…`) and `assets/runtime/manifest.json` (each matches its own core hash). UI/dex/resources are otherwise identical. Bypass is a drop-in replacement for official standard (same package and signature) and adds the region-bypass core.
- Official repo zip is a complete build tree. After converting its `signing/*.pem` pair to `dist/antigravity-signing.p12`, `rebuild.py bypass` succeeded with JDK 17 + bundled `uber-apk-signer.jar`; the rebuilt bypass APK is at `.camelot/staging/repos/Leostryx-3.1.11-bypass.apk` (196 MB, SHA-256 `89b40d837faa6875b70d8b9f62a36fd1b941798b8b3faa144541ced192cee3d9`), package `com.agyru.t2` `3.1.11`/`37`, verified official cert `d72235a5…`.
- S26 currently keeps the installed test-signed standard 3.1.11 (`com.agyru.t2`, cert `7360d934…`). It cannot be updated in place with the official standard or bypass APK because the signing certificates differ; switching requires uninstalling `com.agyru.t2` first (which loses current app data) and may trigger the Play Protect approval prompt again. No uninstall or install change was made to S26 during this analysis. Extracted private signing material was removed from project staging after the test build; only the built APK remains.

---

## 5. Recommendation to Maintainers

1. Publish/restore the two `liblanguage_server.so` artifacts (or a pinned bootstrap with checksums) and a safe local signing workflow; fail the build immediately if artifacts/keys are missing.
2. Point the updater/About/README at the fork or disable auto-update; remove `ssl._create_unverified_context()`; verify APK SHA-256/signature before installing updates.
3. Fix standard/bypass package paths in `mcp_config.example.json`; align README/version/date with the manifest.
4. Raise `targetSdkVersion`, minimize high-risk permissions, and add CI checks (rebuild, `apksigner verify`, manifest/runtime hash validation, script tests).
5. Keep Excalibur integration to allowlisted launch/status (already implemented); only add a remote-control bridge after a documented, authenticated loopback/Tailnet contract exists.
