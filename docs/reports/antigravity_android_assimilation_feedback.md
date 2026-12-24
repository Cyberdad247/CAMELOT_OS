# Antigravity-Android Assimilation Feedback for Camelot-OS / Excalibur V2

- **Upstream target:** `https://github.com/werdio325-png/antigravity-android.git`
- **Inspected commit:** `b315e3cf4627de66743ddb5d363a7d56b58d6ade` (`main`, "docs: add notice about temporary suspension")
- **Latest release:** `v2.4.1` (APK size 103,469,317 bytes; SHA-256 `75db64a7c3e1e6a98c950369a4bfcc747d15380de44e12b492fe8431be8df99d` matches release `SHA256SUMS.txt`)
- **License:** Apache-2.0 (`LICENSE`)
- **Local staging clone:** `.camelot/staging/repos/antigravity-android`
- **Date:** 2026-12-15
- **Assimilation verdict:** `ACCEPT_AS_UPSTREAM_BASELINE` — use as the canonical source baseline and selective module/reference source for Camelot-OS edge work. Do not treat its APK signature as an authenticity guarantee, and do not ship the region-bypass edition in a managed fleet.

---

## 1. What Upstream Is

Antigravity for Android is a genuine source repository for an autonomous coding agent that runs directly in Android userspace (Bionic/ARM64), with no PRoot, chroot, or VM. Unlike Leostryx-fix (an unpacked APK repack) and the Leostryx 3.1.11 source zip, upstream contains the Android app source, web UI source, runtime environment pieces, patch/core modules, tests, and a Gradle-free APK builder.

| Property | Upstream v2.4.1 | Installed Leostryx on S26 |
|---|---|---|
| Package | `com.agy` | `com.agyru.t2` |
| Version / code | `2.4.1` / `17` | `3.1.11` / `37` |
| minSdk / targetSdk | `24` / `28` | `24` / `28` |
| Runtime port | `45157` (loopback HTTPS core) | `48155` (loopback HTTPS core) |
| APK signer certificate | `CN=Android Debug, O=Android, C=US`, SHA-256 `dc94104620d7ca6f8f2c4000ec159c7ae50b39038ff51130957cdbdcb5771a12` | `CN=Antigravity, OU=Dev, O=AGR, C=US`, SHA-256 `7360d9349c7d1e9af564d32c4d0392fcb4effe211567c8f3dadec640efbcfa53` |
| UI / extras | Base UI, English/Russian README, web terminal/PTY, Shizuku, `pkg`, `agy-daemon` | Added Russian UI, Vosk voice models, subagents, MCP/UTCP configs, notifications, extra branding |

Because the packages differ (`com.agy` vs `com.agyru.t2`), both apps can coexist on the S26. Upstream cannot update the installed Leostryx app, and Leostryx cannot update upstream.

Upstream structure:

- `app/` — Android host app source (`com.agy`, Java/WebView, manifest, resources).
- `web/` — local web frontend.
- `config/` — `AGENTS.md`, environment/path/tool config.
- `modules/core` — core unpacking, glibc loader, shims, SHA-256 manifest; includes `modules/core/pristine/language_server.tar.gz` (52.6 MB compressed).
- `modules/patches` — binary patch engine (syscall emulation, resolver, SIGILL, PTY shell).
- `modules/io` — event broker, FIFO pipes, sockets.
- `modules/env` — path resolver, diagnostics, Flight Recorder, CLI.
- `modules/builder` — Gradle-free APK builder (Gradle-free `javac`/D8/`aapt`/`zipalign`/`apksigner` flow).
- `modules/runner` — runtime preparation and E2E test.
- `env/` — bootstrap archives (106 MB), Termux overlay, `liblse_compat` for ARMv8.0 CPUs, package manager.
- `tools/` — `android.jar`, `r8.jar`, `debug.keystore`, helper tools.
- `test_all_modules.sh` — runs six module test groups (individual pytest/shell test files exist under `modules/*/tests/`).

Release artifacts from `v2.4.1`:

| Asset | Size | SHA-256 |
|---|---:|---|
| `antigravity.apk` | 103,469,317 | `75db64a7c3e1e6a98c950369a4bfcc747d15380de44e12b492fe8431be8df99d` |
| `antigravity-region-bypass.apk` | 103,469,317 | `c43b4adbc20050619dc441522385cd78500d3b8fd00a525b3d15f0ee258411b8` |

Only `antigravity.apk` was downloaded and verified locally during this review; the bypass checksum is copied from the official `SHA256SUMS.txt`.

---

## 2. Strengths We Can Utilize

1. **Source-first and auditable.** Java host app, JS web UI, Python/shell build and runtime modules are present. This is easier to audit than Leostryx's prebuilt dex/native repack.
2. **Cleaner licensing.** Apache-2.0 with full `LICENSE`; attribution can be carried into `NOTICE` if we reuse code or patches.
3. **Modular runtime.** The six modules map well to Camelot-OS edge needs: SHA-256 manifest/validation, binary patches, event bus/FIFO/socket I/O, diagnostics, Gradle-free builder, and runner tests.
4. **Useful edge capabilities already in the design.** `agy-daemon` (claimed <10 MB RAM), package manager, Shizuku-assisted ADB-level operations, native ARMv8.0 compatibility via `liblse_compat`, and a loopback HTTPS core on port 45157.
5. **Security improvements over older builds.** Release `AndroidManifest.xml` has `allowBackup=false`; `MainActivity` is `exported=false`; launcher activities are exported; `CoreServerService`, `TorchReceiver`, and `AppFileProvider` are not exported; network security config pins the loopback core certificate (`@raw/agy_core_cert`); release notes state `android:debuggable="true"` was removed from release builds.
6. **Tests exist.** `test_all_modules.sh` plus pytest/shell suites cover core, patches, io, env, builder, and runner; this gives us a concrete quality gate before adopting code.

---

## 3. Risks and Feedback (Priority Ordered)

### P0 — Do Not Ignore

1. **Release APK is signed with a public test keystore.**
   - `tools/debug.keystore` is committed to the repo (alias `androiddebugkey`, password `android`), and the `v2.4.1` release APK certificate matches it (`dc941046…`).
   - CI also signs with this keystore (`modules/builder/08_sign.sh`; workflow `build-and-release.yml`).
   - This means anyone can sign a replacement APK with the same identity. Do not treat matching signature as proof of origin. For Camelot-OS, pin release SHA-256 values out of band, verify checksums, and build internal/edge variants with our own signing key.
   - If we adopt upstream code, add a signing/update policy: no auto-install without pinned hash and operator approval.

2. **Project is temporarily on hold.**
   - `README.md` warns the project is paused for several months due to developer workload.
   - Latest release is `v2.4.1`; main commit `b315e3c` only adds the suspension notice; the `dev` branch is behind `main` by 2 commits and ahead by 0.
   - Do not assume timely security fixes. Mirror the repo internally and track patches we need, or wait for maintainer resumption / fund a fork.

3. **CI supply chain is not fully pinned.**
   - `.github/workflows/build-and-release.yml` fetches `android.jar` from third-party mirrors (`Sable/android-platforms`, `iBotPeaches`) and `r8.jar` from Google's Maven URL without hash verification.
   - Optional `secrets.VENDOR_DOWNLOAD_URL` / `inputs.vendor_url` can replace vendor inputs (core, glibc, certs, seed, shims); this is flexible but weakens reproducibility.
   - GitHub Actions are referenced by tag, not commit SHA.
   - The workflow builds and publishes releases but does **not** run `test_all_modules.sh`.
   - For our adoption: build in a controlled runner, pin tool/action hashes, vendor the tool jars with checksums, and run tests before release.

4. **`targetSdkVersion=28` is a deliberate architectural constraint, not an oversight.**
   - Manifest comment explains Android 10+ W^X forbids executing binaries from app data unless the app targets API ≤ 28.
   - On the S26 (Android 17), this triggers Google Play Protect's "Unsafe app blocked / older version of Android" warning and required the device owner's approval/PIN for Leostryx install.
   - Future Android releases may remove this execution escape hatch. Keep this risk in the project risk register and avoid automated unattended installs/upgrades.

### P1 — Important

5. **Region-bypass edition modifies Google account eligibility checks.**
   - `antigravity-region-bypass.apk` bypasses account eligibility checks and requires a tunnel/VPN per release notes.
   - Do not deploy this variant in Camelot-OS managed nodes without explicit policy approval; prefer the standard edition and normal account requirements.

6. **Broad permissions and full-storage access.**
   - Manifest requests `MANAGE_EXTERNAL_STORAGE`, `READ/WRITE_EXTERNAL_STORAGE`, `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, `RECEIVE_BOOT_COMPLETED`, `FOREGROUND_SERVICE`, `CAMERA`, `POST_NOTIFICATIONS`, and `WAKE_LOCK`.
   - The app is intentionally a high-trust local agent. Treat it as a privileged node workload, not a low-trust chat app, and isolate it from secrets it does not need.

7. **Prebuilt pristine core still comes from upstream binary.**
   - `modules/core/pristine/language_server.tar.gz` (52.6 MB) is bundled rather than built from source in this repo.
   - Verify the core hash/manifest and pin the upstream release hash before deployment; do not assume repo source covers the Go/C++ core.

8. **Builder expects Unix-like tooling.**
   - `build.sh`/`build_apk.sh` require `python3`, Java 17, `aapt`, `javac`, `apksigner`, `zipalign`, and bash. Our Windows host has JDK 17 at `C:\java\jdk-17` and Android SDK tools, but a Windows-native build still needs Git Bash/WSL or CI. Do not assume `bash build.sh` runs cleanly from PowerShell without those tools in `PATH`.

### P2 — Operational Notes

9. **Feature gap vs Leostryx.** Upstream v2.4.1 lacks some Leostryx additions (Russian localization layer, Vosk voice models, subagents, notification reply, expanded MCP/UTCP configs, branding packs). Leostryx is also newer (`3.1.11` / Nov 16 vs upstream `2.4.1` / Nov 9). If those features are required on S26 now, keep Leostryx for that need; otherwise prefer upstream source baseline for security and auditability.

10. **No CI test step and no reproducible build attestation.** Add `test_all_modules.sh` to any internal build pipeline; generate SHA-256 manifests and store them in Camelot provenance records.

---

## 4. Feedback for Our Project (Camelot-OS / Excalibur V2)

### A. Adopt upstream as the reference baseline

- Record upstream `werdio325-png/antigravity-android` `v2.4.1` (`b315e3c`) as the canonical Android edge-agent baseline in Camelot-OS inventory.
- Keep Apache-2.0 `LICENSE` and add attribution in our `NOTICE`/assimilation record if we copy code or module ideas.
- Do not vendor the APK or binary core into the main repo. Pin the release SHA-256 (`75db64a7…`) and verify before install.
- For S26, keep the existing Leostryx `3.1.11` test-signed install for now if Russian UI/subagents are needed. Upstream `com.agy` v2.4.1 can be installed side by side after Play Protect approval if we want a clean source baseline; it will not overwrite Leostryx.

### B. Extend Excalibur V2 Mobile Edge for upstream package

Current Excalibur Mobile Edge (`apps/excalibur-cmd-1/src/server/mobileEdge.ts`) knows only:
- `jarvis` → `com.jarvis.assistant`
- `leostryx` → `com.agyru.t2` / `com.agyru.bp`

Recommended next change (not made in this analysis):
- Add `antigravity` app definition with package `com.agy` (optionally `com.agy.dev` only for dev builds).
- Use launcher resolution (`cmd package resolve-activity --brief -c android.intent.category.LAUNCHER com.agy`) because `MainActivity` is not exported; upstream exposes `LauncherDarkActivity`/`LauncherLightActivity`.
- Keep launch/status allowlisted only; do not expose arbitrary shell or prompt text through ADB.
- If the app is not installed, return clear status; do not auto-install or bypass Play Protect. Operator must approve on-device.
- Reuse the Leostryx `resolveLauncher` path already implemented in `mobileEdge.ts`.

### C. Reuse upstream modules selectively

- `modules/core` + `modules/env` patterns: SHA-256 runtime integrity checks, path resolution, diagnostics and Flight Recorder ideas fit Camelot-OS edge audit requirements.
- `modules/io`: event broker/FIFO/socket patterns can inform Excalibur mobile telemetry without adding a second protocol stack.
- `modules/patches` and `env/liblse_compat`: useful reference for ARMv8.0 edge devices, but keep any copied code out of Camelot hot paths unless it meets the Native Pentad/language law; treat upstream scripts as external build/reference tooling.
- `modules/builder`: Gradle-free APK builder is useful for offline edge builds; if we adopt it, pin `android.jar`/`r8.jar` hashes and run it in Linux CI/WSL, not as a runtime component on nodes.

### D. Integration and security gates for S26

1. Keep Excalibur Mobile Edge read-only status + allowlisted launcher actions.
2. Add `com.agy` to the allowlist and test with real S26 after operator installs upstream APK.
3. For task handoff, prefer shared storage (`/storage/emulated/0/Documents/...`) or app `AGENTS.md` seed instructions over opening a remote port; if a remote bridge is needed later, use an authenticated loopback/Tailnet bridge with pairing token and HITL.
4. Never enable region bypass, never store/echo the device PIN, and never auto-approve Play Protect.
5. Treat upstream release signature as non-authoritative (public debug key). Pin SHA-256 and use our own internal signing key for any Camelot-built APK.

### E. Test/assimilation checklist before any upstream code adoption

- Clone pinned commit; run `bash test_all_modules.sh` in Linux/WSL or CI.
- Verify release APK SHA-256 against release `SHA256SUMS.txt` and store the hash in provenance.
- Diff upstream modules against any Leostryx fork patches; keep only reviewed changes.
- Check `targetSdk=28` / W^X risk against future Android updates.
- Record the project-on-hold status and maintenance owner.

---

## 5. Bottom Line

Upstream `werdio325-png/antigravity-android` is a much cleaner reference and source baseline than the Leostryx-fix binary repack or the incomplete 3.1.11 zip: it has source, modular tests, Apache-2.0 licensing, and documented architecture. Its main weaknesses are the public debug signing key, paused maintenance, old `targetSdk=28` requirement, CI supply-chain looseness, and the policy-sensitive region-bypass variant. For Camelot-OS, accept it as the baseline/reference, add `com.agy` support to Excalibur Mobile Edge, pin and verify artifacts, and keep installs human-approved.
