# Antigravity APK Triage

- **Date:** 2026-12-15
- **Artifact:** `.camelot/staging/downloads/antigravity-v2.4.1.apk`
- **Package:** `com.agy`
- **Version:** `2.4.1` / versionCode `17`
- **SHA-256:** `75db64a7c3e1e6a98c950369a4bfcc747d15380de44e12b492fe8431be8df99d`
- **Size:** 103,469,317 bytes (244,861,274 bytes uncompressed)
- **Verdict:** **HIGH RISK — REMEDIATE BEFORE USE**
- **Risk score:** 85 / 100 (HITL required)
- **Device status:** Installed on S26 `R3GL2009ZCH`; local gateway confirmed live on port `45160`.

## Critical finding: unauthenticated local command gateway

The app starts `SystemGatewayServer` from `CoreServerService` on `127.0.0.1:45160` (dev port `45161`).

- The server is plain HTTP and has **no authentication check**.
- Any local Android app with `INTERNET` can connect to `127.0.0.1` on the same device.
- `POST /gateway` with `{"command":"exec","payload":{"cmd":"..."}}` reaches `ExecHandler`.
- `ExecHandler` runs the supplied string through `/system/bin/sh -c` (or `rish -c`) as the `com.agy` app user.
- Other unauthenticated endpoints expose logs, command history, crash data, clipboard read/write, notifications, URL open, toasts, vibration, and device info.
- **Live check:** after ADB port forwarding, `GET http://127.0.0.1:45160/gateway/status` returned `{"ok":true,"status":"online","port":45160}`. No state-changing command was sent.

Impact: a malicious app on the same phone can run shell commands as the Antigravity app, read its files and stored OAuth token, and use its network access. This is a local privilege boundary break.

## Signing and authenticity

- APK signature verifies with APK Signature Scheme v2 and v3.
- Signer: `CN=Android Debug, O=Android, C=US`.
- Certificate SHA-256: `dc94104620d7ca6f8f2c4000ec159c7ae50b39038ff51130957cdbdcb5771a12`.
- This matches the public debug keystore tracked in the upstream repository. Anyone can sign updates with the same key.
- Verdict: do not use APK signature as an authenticity control. Pin SHA-256 hashes or rebuild and sign with a private key.

## Platform and permissions

- `minSdkVersion=24`, `targetSdkVersion=28`, `compileSdkVersion=33`.
- Old target SDK triggers the Play Protect warning seen on S26.
- Permissions:
  - `INTERNET`, `ACCESS_NETWORK_STATE`
  - `READ_EXTERNAL_STORAGE`, `WRITE_EXTERNAL_STORAGE`, `MANAGE_EXTERNAL_STORAGE`
  - `FOREGROUND_SERVICE`, `WAKE_LOCK`, `POST_NOTIFICATIONS`
  - `REQUEST_IGNORE_BATTERY_OPTIMIZATIONS`, `RECEIVE_BOOT_COMPLETED`, `CAMERA`
- `requestLegacyExternalStorage=true` and `largeHeap=true`.
- `allowBackup=false` is set.
- Exported components: only the two launcher activities (`LauncherDarkActivity`, `LauncherLightActivity`). `MainActivity`, `TorchReceiver`, `CoreServerService`, and `AppFileProvider` are not exported. This part is clean.

## Network behavior

- Manifest sets `usesCleartextTraffic=true`, but `network_security_config.xml` sets the base config to cleartext `false`.
- Cleartext is allowed only for `127.0.0.1` and `localhost`, with a bundled local certificate.
- No unknown remote command-and-control host was found in the manifest, `classes.dex`, or primary bridge script.
- Web UI strings reference normal services such as Google login, GitHub API, Open VSX, fonts, and Google feedback.
- The UI has an optional feedback path that can send text, email, and a screenshot to `feedback-pa.googleapis.com` when a user submits feedback.
- A Google API client key is visible in the web bundle; this is common for browser APIs, but it is public and can be quota-abused.

## Local TLS key

- `assets/runtime/bin/liblanguage_server.so` embeds a 2048-bit RSA private key.
- The key matches `res/raw/agy_core_cert.pem` (`CN=localhost`, `OU=bundled on purpose`).
- This is a deliberately public loopback certificate key, not a remote credential.
- Consequence: loopback TLS gives transport framing and cert pinning, but not authentication against a local attacker.

## Embedded runtime and daemon

- The APK includes a Termux-style bootstrap: 3,388 files, Python 3.14, Git, libraries, and shell tools.
- Runtime manifest lists 32 files; all 32 hashes match the actual APK contents. ZIP CRC check passed.
- Overlay includes `agy-daemon`, which loads scheduled tasks from app-private JSON and runs `command` with `shell=True`.
- `triggers.py` supports authenticated local webhooks bound to `127.0.0.1` with HMAC/token comparison, plus GitHub polling over HTTPS.
- Bootstrap package repositories point to Termux mirrors over HTTPS.
- No remote credential or private key for an external service was found. The main embedded private key is the localhost cert key above.
- The execution capability is intentional for an agent, but it makes the unauthenticated gateway critical.

## Squire ghost

`python -m squires.colony ghost .camelot/staging/downloads/antigravity-v2.4.1.apk --json` returned 0 findings because the scanner did not inspect the compressed binary APK. Manual triage was required.

## Recommendation

1. **On the S26 now:** force-stop Antigravity and remove it until the local gateway is fixed. The gateway was live during this triage.
2. **Fix upstream:** require a random per-install token on every `/gateway` request, reject missing/invalid tokens before reading the body, bind only while needed, and disable `exec`/clipboard by default.
3. **Rebuild with our key:** apply the fix and sign with a private release key, not the public debug keystore.
4. **Install only with approval:** keep Play Protect and device-user approval in the loop. Do not bypass verification.
5. **Re-test after fix:** confirm unauthenticated `POST /gateway` returns 401/403 and that no shell command runs.
