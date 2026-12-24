# Antigravity APK Patch and Rebuild

- **Date:** 2026-12-15
- **Source repo:** `.camelot/staging/repos/antigravity-android`
- **Base commit:** `b315e3cf4627de66743ddb5d363a7d56b58d6ade`
- **Output APK:** `.camelot/staging/repos/antigravity-android/dist/antigravity.apk`
- **Version:** `com.agy` `2.4.1` / versionCode `17`
- **SHA-256:** `cf3d619107121b57ca4ee0e9928cdd9106b7779bd29c6377df4fe59fd511ec3d`
- **Size:** 103,485,701 bytes
- **Signer:** `CN=Camelot Antigravity Patch, OU=Sovereign, O=Camelot-OS, C=US`
- **Signer cert SHA-256:** `756cf148da9f2e1089c25f2236646eb4fb09a724784ced72092f553d575c6834`
- **Build result:** PASS (`build.sh --no-bypass` exited 0)

## Changes applied

### 1. Gateway token authentication

File: `app/src/main/java/com/agy/gateway/SystemGatewayServer.java`

- Generates a 32-byte random URL-safe token on first run using `SecureRandom`.
- Stores it in app-private `files/logs/gateway.token` with owner-only permissions.
- Requires `X-Antigravity-Gateway-Token` or `Authorization: Bearer <token>` on every request.
- Rejects missing or wrong tokens with HTTP `401` before reading the request body.
- Uses constant-time `MessageDigest.isEqual` comparison.
- Server startup fails closed if the token cannot be initialized.

### 2. Disable shell and clipboard commands by default

File: `app/src/main/java/com/agy/gateway/GatewayDispatcher.java`

- `exec` always returns `{"ok":false,"error":"command disabled: exec"}` in this build.
- `clipboard` and `clipboard_set` return `{"ok":false,"error":"command disabled: clipboard"}`.
- Re-enabling requires a source change (`ALLOW_EXEC` / `ALLOW_CLIPBOARD`) and rebuild.

### 3. Update Python gateway clients

Files:
- `modules/env/bridge/client.py`
- `modules/env/cli/agy_logs.py`

- Read the token from `AGY_GATEWAY_TOKEN` or `logs/gateway.token` beside `gateway.port`.
- Send `X-Antigravity-Gateway-Token` on gateway requests.
- Python compile check passed. Token file and environment resolution test passed.

### 4. Builder and signing support

Files:
- `modules/builder/03_compile_java.sh` and `modules/builder/04_dex.sh`: Windows path handling for arg files.
- `modules/builder/05_stage_assets.py`: Windows Git Bash resolution.
- `modules/builder/08_sign.sh`: keystore, alias, and password environment overrides.
- `modules/builder/build_apk.sh`: passes signing environment overrides.

A new private PKCS#12 keystore was generated at `.camelot/staging/keys/antigravity-release.p12` with its password in `.camelot/staging/keys/antigravity-release.pass`. These files are outside the project source tree and must not be committed or shared.

## Verification done

- APK Signature Scheme v2 and v3 verify; signer cert is the new key, not the public debug key.
- ZIP CRC test passed.
- Runtime manifest: all 32 file hashes match packaged bytes.
- Bytecode contains the token header, `gateway.token`, `unauthorized`, and `command disabled: ` strings.
- `javap` confirms:
  - `handleClient` calls `isAuthorized` before proceeding to the request body.
  - `GatewayDispatcher` routes `exec` and `clipboard` to `disabled`.
- Full clean `build.sh --no-bypass` completed with exit code 0.

## S26 install and runtime check (2026-12-15)

- Old `com.agy` 2.4.1 uninstalled from S26 `R3GL2009ZCH` (app data and stored login token deleted).
- Patched APK installed with `adb install` (`Success`) and launched (`com.agy/.ui.launcher.LauncherDarkActivity`).
- App process running (`pidof com.agy` → PID present).
- `GET http://127.0.0.1:45160/gateway/status` without a token returned HTTP `401` with body `{"ok":false,"error":"unauthorized"}`.
- Wrong token via `X-Antigravity-Gateway-Token` returned HTTP `401`.
- Wrong token via `Authorization: Bearer` returned HTTP `401`.
- `POST /gateway` with `exec` and no token returned HTTP `401` (rejected before body processing).
- Authenticated status and `exec` disabled checks could not run from ADB: the package is not debuggable, `run-as` is refused, and the phone has no root. These paths are verified by `javap` only.

## Install note

The original `com.agy` install on S26 is signed with the upstream debug key. The patched APK has a different signing key, so Android will reject an in-place update. Installing it requires uninstalling the current `com.agy` first, which deletes Antigravity app data and its stored login token. That action needs explicit user approval.

## Remaining post-install checks

1. Open the app and log in again (old app data was deleted).
2. From the app's own environment layer, confirm authenticated status with the token from app-private `files/logs/gateway.token` returns ok.
3. Confirm `POST /gateway` with `exec` returns `command disabled: exec` even with a valid token.
