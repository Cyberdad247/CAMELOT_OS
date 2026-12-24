// SPDX-License-Identifier: MIT
// Excalibur V2 Mobile Edge — allowlisted ADB/QtScrcpy control for Android agents on S26.
import { execFile } from 'node:child_process';
import express, { type Router } from 'express';

export type MobileEdgeAppId = 'jarvis' | 'leostryx' | 'antigravity';
export type MobileEdgeAction = 'launch' | 'assist';

export interface MobileEdgeAppDefinition {
  id: MobileEdgeAppId;
  label: string;
  description: string;
  packages: string[];
  activity: string | null;
  resolveLauncher: boolean;
  supportsAssist: boolean;
}

export const MOBILE_EDGE_APPS: readonly MobileEdgeAppDefinition[] = [
  {
    id: 'jarvis',
    label: 'J2 Jarvis',
    description: 'Android voice assistant / Handoff surface',
    packages: ['com.jarvis.assistant'],
    activity: '.MainActivity',
    resolveLauncher: false,
    supportsAssist: true,
  },
  {
    id: 'leostryx',
    label: 'Leostryx',
    description: 'Native Android agent forge (standard com.agyru.t2 / bypass com.agyru.bp)',
    packages: ['com.agyru.t2', 'com.agyru.bp'],
    // MainActivity is not exported; resolve the currently enabled launcher alias instead.
    activity: null,
    resolveLauncher: true,
    supportsAssist: false,
  },
  {
    id: 'antigravity',
    label: 'Antigravity',
    description: 'Upstream Antigravity Android agent (com.agy)',
    packages: ['com.agy'],
    // MainActivity is not exported; resolve the enabled theme launcher instead.
    activity: null,
    resolveLauncher: true,
    supportsAssist: false,
  },
];

export interface AdbResult {
  ok: boolean;
  stdout: string;
  stderr: string;
  error?: string;
}

export type AdbRunner = (args: string[], timeoutMs?: number) => Promise<AdbResult>;

export interface MobileEdgeDevice {
  serial: string;
  state: string;
  model: string | null;
}

export interface MobileEdgeAppStatus {
  id: MobileEdgeAppId;
  label: string;
  description: string;
  installed: boolean;
  package: string | null;
  versionName: string | null;
  versionCode: string | null;
  candidatePackages: string[];
  supportsAssist: boolean;
}

export interface MobileEdgeStatus {
  ok: boolean;
  connected: boolean;
  adb_available: boolean;
  serial: string | null;
  device: { serial: string; model: string | null; android: string | null; state: string } | null;
  apps: MobileEdgeAppStatus[];
  checkedAtUtc: string;
  error?: string;
}

export interface MobileEdgeOptions {
  adb?: AdbRunner;
  serial?: string;
  apps?: readonly MobileEdgeAppDefinition[];
}

export interface MobileEdgeLaunchResult {
  ok: boolean;
  httpStatus: number;
  app?: MobileEdgeAppId;
  action?: MobileEdgeAction;
  package?: string;
  serial?: string | null;
  stdout?: string;
  stderr?: string;
  error?: string;
}

function defaultAdbRunner(args: string[], timeoutMs = 5000): Promise<AdbResult> {
  const bin = process.env.EXCALIBUR_ADB_BIN || 'adb';
  return new Promise((resolve) => {
    execFile(
      bin,
      args,
      { timeout: timeoutMs, windowsHide: true, maxBuffer: 2 * 1024 * 1024 },
      (error, stdout, stderr) => {
        const errCode = error ? String((error as NodeJS.ErrnoException).code || error.message) : undefined;
        resolve({
          ok: !error,
          stdout: String(stdout ?? ''),
          stderr: String(stderr ?? ''),
          error: errCode,
        });
      },
    );
  });
}

export function parseAdbDevices(stdout: string): MobileEdgeDevice[] {
  const devices: MobileEdgeDevice[] = [];
  for (const rawLine of stdout.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('List of devices') || line.startsWith('*')) continue;
    const parts = line.split(/\s+/);
    if (parts.length < 2) continue;
    const serial = parts[0];
    const state = parts[1];
    const modelMatch = line.match(/(?:^|\s)model:([^\s]+)/);
    devices.push({ serial, state, model: modelMatch ? modelMatch[1] : null });
  }
  return devices;
}

function serialArgs(serial: string | null): string[] {
  return serial ? ['-s', serial] : [];
}

function parseVersionInfo(dumpsys: string): { versionName: string | null; versionCode: string | null } {
  const versionName = dumpsys.match(/versionName=([^\s]+)/)?.[1] ?? null;
  const versionCode = dumpsys.match(/versionCode=(\d+)/)?.[1] ?? null;
  return { versionName, versionCode };
}

function resolveSerial(options: MobileEdgeOptions): string | null {
  if (options.serial && options.serial.trim()) return options.serial.trim();
  const envSerial = process.env.EXCALIBUR_ADB_SERIAL;
  return envSerial && envSerial.trim() ? envSerial.trim() : null;
}

function emptyAppStatuses(apps: readonly MobileEdgeAppDefinition[]): MobileEdgeAppStatus[] {
  return apps.map((app) => ({
    id: app.id,
    label: app.label,
    description: app.description,
    installed: false,
    package: null,
    versionName: null,
    versionCode: null,
    candidatePackages: [...app.packages],
    supportsAssist: app.supportsAssist,
  }));
}

function unavailableStatus(
  apps: readonly MobileEdgeAppDefinition[],
  error: string,
  adbAvailable: boolean,
  serial: string | null = null,
): MobileEdgeStatus {
  return {
    ok: false,
    connected: false,
    adb_available: adbAvailable,
    serial,
    device: null,
    apps: emptyAppStatuses(apps),
    checkedAtUtc: new Date().toISOString(),
    error,
  };
}

export async function getMobileEdgeStatus(options: MobileEdgeOptions = {}): Promise<MobileEdgeStatus> {
  const apps = options.apps ?? MOBILE_EDGE_APPS;
  const adb = options.adb ?? defaultAdbRunner;
  const wantedSerial = resolveSerial(options);

  const devicesResult = await adb(['devices', '-l'], 5000);
  if (!devicesResult.ok) {
    const missingBinary =
      devicesResult.error === 'ENOENT' ||
      /ENOENT|not found|not recognized/i.test(`${devicesResult.error ?? ''} ${devicesResult.stderr}`);
    return unavailableStatus(apps, missingBinary ? 'ADB_NOT_FOUND' : 'ADB_UNAVAILABLE', !missingBinary, wantedSerial);
  }

  const devices = parseAdbDevices(devicesResult.stdout);
  const target = wantedSerial
    ? devices.find((d) => d.serial === wantedSerial && d.state === 'device')
    : devices.find((d) => d.state === 'device');

  if (!target) {
    const error = devices.length === 0 ? 'NO_DEVICE' : wantedSerial ? 'DEVICE_OFFLINE' : 'NO_ONLINE_DEVICE';
    return unavailableStatus(apps, error, true, wantedSerial);
  }

  const base = serialArgs(target.serial);
  const [packageResult, modelResult, androidResult] = await Promise.all([
    adb([...base, 'shell', 'pm', 'list', 'packages'], 6000),
    adb([...base, 'shell', 'getprop', 'ro.product.model'], 4000),
    adb([...base, 'shell', 'getprop', 'ro.build.version.release'], 4000),
  ]);

  if (!packageResult.ok) {
    return {
      ok: false,
      connected: true,
      adb_available: true,
      serial: target.serial,
      device: {
        serial: target.serial,
        model: modelResult.ok ? modelResult.stdout.trim() || target.model : target.model,
        android: androidResult.ok ? androidResult.stdout.trim() || null : null,
        state: target.state,
      },
      apps: emptyAppStatuses(apps),
      checkedAtUtc: new Date().toISOString(),
      error: 'PACKAGE_QUERY_FAILED',
    };
  }

  const installedPackages = new Set<string>();
  for (const line of packageResult.stdout.split(/\r?\n/)) {
    const pkg = line.trim().replace(/^package:/, '');
    if (pkg) installedPackages.add(pkg);
  }

  const appStatuses = await Promise.all(
    apps.map(async (app): Promise<MobileEdgeAppStatus> => {
      const installedPackage = app.packages.find((pkg) => installedPackages.has(pkg)) ?? null;
      let versionName: string | null = null;
      let versionCode: string | null = null;
      if (installedPackage) {
        const info = await adb([...base, 'shell', 'dumpsys', 'package', installedPackage], 6000);
        if (info.ok) {
          const parsed = parseVersionInfo(info.stdout);
          versionName = parsed.versionName;
          versionCode = parsed.versionCode;
        }
      }
      return {
        id: app.id,
        label: app.label,
        description: app.description,
        installed: Boolean(installedPackage),
        package: installedPackage,
        versionName,
        versionCode,
        candidatePackages: [...app.packages],
        supportsAssist: app.supportsAssist,
      };
    }),
  );

  return {
    ok: true,
    connected: true,
    adb_available: true,
    serial: target.serial,
    device: {
      serial: target.serial,
      model: modelResult.ok ? modelResult.stdout.trim() || target.model : target.model,
      android: androidResult.ok ? androidResult.stdout.trim() || null : null,
      state: target.state,
    },
    apps: appStatuses,
    checkedAtUtc: new Date().toISOString(),
  };
}

export async function launchMobileEdgeApp(
  rawAppId: unknown,
  actionInput: unknown = 'launch',
  options: MobileEdgeOptions = {},
): Promise<MobileEdgeLaunchResult> {
  const apps = options.apps ?? MOBILE_EDGE_APPS;
  const app = apps.find((item) => item.id === rawAppId);
  if (!app) {
    return {
      ok: false,
      httpStatus: 400,
      error: 'UNKNOWN_APP',
    };
  }

  const action = actionInput === undefined || actionInput === null || actionInput === '' ? 'launch' : actionInput;
  if (action !== 'launch' && action !== 'assist') {
    return { ok: false, httpStatus: 400, error: 'INVALID_ACTION' };
  }
  if (action === 'assist' && !app.supportsAssist) {
    return { ok: false, httpStatus: 400, error: 'ACTION_UNSUPPORTED' };
  }

  const status = await getMobileEdgeStatus(options);
  if (!status.connected || !status.device) {
    return {
      ok: false,
      httpStatus: 503,
      app: app.id,
      action,
      error: status.error || 'NO_DEVICE',
    };
  }

  const appStatus = status.apps.find((item) => item.id === app.id);
  if (!appStatus?.installed || !appStatus.package) {
    return {
      ok: false,
      httpStatus: 409,
      app: app.id,
      action,
      serial: status.serial,
      error: 'APP_NOT_INSTALLED',
    };
  }

  const adb = options.adb ?? defaultAdbRunner;
  const base = serialArgs(status.serial);
  let component: string;
  if (action !== 'assist' && app.resolveLauncher) {
    const resolved = await adb(
      [...base, 'shell', 'cmd', 'package', 'resolve-activity', '--brief', '-c', 'android.intent.category.LAUNCHER', appStatus.package],
      6000,
    );
    const lines = resolved.stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const candidate = lines[lines.length - 1] ?? '';
    if (!resolved.ok || !/^[A-Za-z0-9_.]+\/[A-Za-z0-9_.$]+$/.test(candidate)) {
      return {
        ok: false,
        httpStatus: 502,
        app: app.id,
        action,
        package: appStatus.package,
        serial: status.serial,
        stdout: resolved.stdout.trim().slice(0, 1000),
        stderr: resolved.stderr.trim().slice(0, 1000),
        error: 'LAUNCHER_NOT_FOUND',
      };
    }
    component = candidate;
  } else {
    if (!app.activity) {
      return { ok: false, httpStatus: 400, app: app.id, action, error: 'ACTION_UNSUPPORTED' };
    }
    component = `${appStatus.package}/${app.activity}`;
  }
  const remoteArgs =
    action === 'assist'
      ? ['shell', 'am', 'start', '-W', '-a', 'android.intent.action.ASSIST', '-n', component]
      : ['shell', 'am', 'start', '-W', '-n', component];

  const started = await adb([...base, ...remoteArgs], 8000);
  const combined = `${started.stdout}\n${started.stderr}`;
  const failedText = /(^|\n)\s*(Error|Exception|SecurityException)[:\s]/i.test(combined) ||
    /does not exist|unable to resolve intent/i.test(combined);
  const ok = started.ok && !failedText;

  return {
    ok,
    httpStatus: ok ? 200 : 502,
    app: app.id,
    action,
    package: appStatus.package,
    serial: status.serial,
    stdout: started.stdout.trim().slice(0, 1000),
    stderr: started.stderr.trim().slice(0, 1000),
    error: ok ? undefined : started.error || 'LAUNCH_FAILED',
  };
}

export function createMobileEdgeRouter(options: MobileEdgeOptions = {}): Router {
  const router = express.Router();

  router.get('/status', async (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    const status = await getMobileEdgeStatus(options);
    res.status(200).json(status);
  });

  router.post('/launch', async (req, res) => {
    const body = (req.body ?? {}) as { app?: unknown; action?: unknown };
    const result = await launchMobileEdgeApp(body.app, body.action, options);
    res.status(result.httpStatus).json(result);
  });

  return router;
}
