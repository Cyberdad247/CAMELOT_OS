import { describe, expect, it } from 'vitest';
import { createExcaliburApiApp } from './apiApp';
import { type AdbResult, type AdbRunner, parseAdbDevices } from './mobileEdge';

const SERIAL = 'R3GL2009ZCH';

interface FakeAdbOptions {
  devices?: string;
  devicesFailure?: AdbResult;
  packages?: string[];
  dumpsys?: Record<string, string>;
  launchResponse?: AdbResult;
  launcherResponse?: AdbResult;
  model?: string;
  android?: string;
}

function makeFakeAdb(options: FakeAdbOptions = {}): { adb: AdbRunner; calls: string[][] } {
  const calls: string[][] = [];
  const packages = options.packages ?? ['com.jarvis.assistant', 'com.agyru.t2'];
  const devices =
    options.devices ?? `List of devices attached\n${SERIAL}\tdevice model:SM_S948U product:m3qsqw\n`;

  const adb: AdbRunner = async (args) => {
    calls.push(args);
    if (args[0] === 'devices') {
      return options.devicesFailure ?? { ok: true, stdout: devices, stderr: '' };
    }
    if (args.includes('pm') && args.includes('list')) {
      return {
        ok: true,
        stdout: packages.map((pkg) => `package:${pkg}`).join('\n'),
        stderr: '',
      };
    }
    if (args.includes('getprop')) {
      const key = args[args.indexOf('getprop') + 1];
      if (key === 'ro.product.model') {
        return { ok: true, stdout: `${options.model ?? 'SM_S948U'}\n`, stderr: '' };
      }
      if (key === 'ro.build.version.release') {
        return { ok: true, stdout: `${options.android ?? '17'}\n`, stderr: '' };
      }
    }
    if (args.includes('dumpsys')) {
      const pkg = args[args.length - 1];
      return {
        ok: true,
        stdout:
          options.dumpsys?.[pkg] ??
          (pkg === 'com.jarvis.assistant'
            ? 'versionName=1.0.6\nversionCode=7 minSdk=26 targetSdk=35\n'
            : 'versionName=3.1.12\nversionCode=38 minSdk=24 targetSdk=28\n'),
        stderr: '',
      };
    }
    if (args.includes('resolve-activity')) {
      const pkg = args[args.length - 1];
      return (
        options.launcherResponse ?? {
          ok: true,
          stdout: `priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=true\n${pkg}/com.agy.ui.launcher.LauncherLynx\n`,
          stderr: '',
        }
      );
    }
    if (args.includes('am')) {
      return (
        options.launchResponse ?? {
          ok: true,
          stdout: 'Starting: Intent { cmp=com.test/.MainActivity }\nStatus: ok\n',
          stderr: '',
        }
      );
    }
    return { ok: false, stdout: '', stderr: `unexpected args: ${args.join(' ')}`, error: 'UNEXPECTED' };
  };

  return { adb, calls };
}

function makeRequest(app: ReturnType<typeof createExcaliburApiApp>) {
  return function requestJson(routePath: string, init?: RequestInit): Promise<{ status: number; body: any }> {
    return new Promise((resolve, reject) => {
      const server = app.listen(0, async () => {
        try {
          const addr = server.address();
          const port = typeof addr === 'object' && addr ? addr.port : 0;
          const resp = await fetch(`http://127.0.0.1:${port}${routePath}`, init);
          const body = await resp.json();
          server.close(() => resolve({ status: resp.status, body }));
        } catch (err) {
          server.close(() => reject(err));
        }
      });
    });
  };
}

function postJson(body: unknown): RequestInit {
  return {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  };
}

describe('Excalibur V2 Mobile Edge API', () => {
  it('parses adb devices -l output', () => {
    const devices = parseAdbDevices(
      `* daemon started *\nList of devices attached\n${SERIAL}\tdevice model:SM_S948U product:m3qsqw\nOFFLINE1\toffline\n`,
    );
    expect(devices).toEqual([
      { serial: SERIAL, state: 'device', model: 'SM_S948U' },
      { serial: 'OFFLINE1', state: 'offline', model: null },
    ]);
  });

  it('reports S26 device and installed Jarvis + Leostryx versions', async () => {
    const { adb } = makeFakeAdb();
    const app = createExcaliburApiApp({ mobileEdge: { adb, serial: SERIAL } });
    const requestJson = makeRequest(app);

    const { status, body } = await requestJson('/api/mobile/edge/status');
    expect(status).toBe(200);
    expect(body).toMatchObject({
      ok: true,
      connected: true,
      adb_available: true,
      serial: SERIAL,
      device: { serial: SERIAL, model: 'SM_S948U', android: '17', state: 'device' },
    });
    const jarvis = body.apps.find((a: any) => a.id === 'jarvis');
    expect(jarvis).toMatchObject({
      installed: true,
      package: 'com.jarvis.assistant',
      versionName: '1.0.6',
      versionCode: '7',
    });
    const leostryx = body.apps.find((a: any) => a.id === 'leostryx');
    expect(leostryx).toMatchObject({
      installed: true,
      package: 'com.agyru.t2',
      versionName: '3.1.12',
      versionCode: '38',
    });
  });

  it('rejects unknown apps and unsupported actions without touching adb', async () => {
    const { adb, calls } = makeFakeAdb();
    const app = createExcaliburApiApp({ mobileEdge: { adb, serial: SERIAL } });
    const requestJson = makeRequest(app);

    const unknown = await requestJson('/api/mobile/edge/launch', postJson({ app: 'settings' }));
    expect(unknown.status).toBe(400);
    expect(unknown.body.error).toBe('UNKNOWN_APP');

    const assist = await requestJson('/api/mobile/edge/launch', postJson({ app: 'leostryx', action: 'assist' }));
    expect(assist.status).toBe(400);
    expect(assist.body.error).toBe('ACTION_UNSUPPORTED');

    const badAction = await requestJson('/api/mobile/edge/launch', postJson({ app: 'jarvis', action: 'shell' }));
    expect(badAction.status).toBe(400);
    expect(badAction.body.error).toBe('INVALID_ACTION');
    expect(calls).toHaveLength(0);
  });

  it('launches Leostryx via allowlisted component and supports bypass package fallback', async () => {
    const first = makeFakeAdb();
    const app = createExcaliburApiApp({ mobileEdge: { adb: first.adb, serial: SERIAL } });
    const response = await makeRequest(app)('/api/mobile/edge/launch', postJson({ app: 'leostryx' }));
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({
      ok: true,
      app: 'leostryx',
      action: 'launch',
      package: 'com.agyru.t2',
      serial: SERIAL,
    });
    expect(first.calls).toContainEqual([
      '-s',
      SERIAL,
      'shell',
      'cmd',
      'package',
      'resolve-activity',
      '--brief',
      '-c',
      'android.intent.category.LAUNCHER',
      'com.agyru.t2',
    ]);
    expect(first.calls).toContainEqual([
      '-s',
      SERIAL,
      'shell',
      'am',
      'start',
      '-W',
      '-n',
      'com.agyru.t2/com.agy.ui.launcher.LauncherLynx',
    ]);

    const bypass = makeFakeAdb({ packages: ['com.agyru.bp'] });
    const bypassApp = createExcaliburApiApp({ mobileEdge: { adb: bypass.adb, serial: SERIAL } });
    const bypassResponse = await makeRequest(bypassApp)('/api/mobile/edge/launch', postJson({ app: 'leostryx' }));
    expect(bypassResponse.status).toBe(200);
    expect(bypassResponse.body.package).toBe('com.agyru.bp');
    expect(bypass.calls).toContainEqual([
      '-s',
      SERIAL,
      'shell',
      'am',
      'start',
      '-W',
      '-n',
      'com.agyru.bp/com.agy.ui.launcher.LauncherLynx',
    ]);
  });

  it('launches Antigravity via its resolved theme launcher', async () => {
    const antigravity = makeFakeAdb({
      packages: ['com.agy'],
      launcherResponse: {
        ok: true,
        stdout: 'priority=0 preferredOrder=0 match=0x108000 specificIndex=-1 isDefault=true\ncom.agy/com.agy.ui.launcher.LauncherDarkActivity\n',
        stderr: '',
      },
    });
    const app = createExcaliburApiApp({ mobileEdge: { adb: antigravity.adb, serial: SERIAL } });
    const requestJson = makeRequest(app);

    const status = await requestJson('/api/mobile/edge/status');
    const antigravityStatus = status.body.apps.find((a: any) => a.id === 'antigravity');
    expect(antigravityStatus).toMatchObject({
      label: 'Antigravity',
      installed: true,
      package: 'com.agy',
      candidatePackages: ['com.agy'],
      supportsAssist: false,
    });

    const launch = await requestJson('/api/mobile/edge/launch', postJson({ app: 'antigravity' }));
    expect(launch.status).toBe(200);
    expect(launch.body).toMatchObject({
      ok: true,
      app: 'antigravity',
      action: 'launch',
      package: 'com.agy',
      serial: SERIAL,
    });
    expect(antigravity.calls).toContainEqual([
      '-s',
      SERIAL,
      'shell',
      'cmd',
      'package',
      'resolve-activity',
      '--brief',
      '-c',
      'android.intent.category.LAUNCHER',
      'com.agy',
    ]);
    expect(antigravity.calls).toContainEqual([
      '-s',
      SERIAL,
      'shell',
      'am',
      'start',
      '-W',
      '-n',
      'com.agy/com.agy.ui.launcher.LauncherDarkActivity',
    ]);
  });

  it('assists with Jarvis through the allowlisted ASSIST intent', async () => {
    const { adb, calls } = makeFakeAdb();
    const app = createExcaliburApiApp({ mobileEdge: { adb, serial: SERIAL } });
    const response = await makeRequest(app)(
      '/api/mobile/edge/launch',
      postJson({ app: 'jarvis', action: 'assist' }),
    );
    expect(response.status).toBe(200);
    expect(response.body).toMatchObject({ ok: true, app: 'jarvis', action: 'assist' });
    expect(calls).toContainEqual([
      '-s',
      SERIAL,
      'shell',
      'am',
      'start',
      '-W',
      '-a',
      'android.intent.action.ASSIST',
      '-n',
      'com.jarvis.assistant/.MainActivity',
    ]);
  });

  it('reports 409 when the requested app is not installed', async () => {
    const { adb } = makeFakeAdb({ packages: [] });
    const app = createExcaliburApiApp({ mobileEdge: { adb, serial: SERIAL } });
    const requestJson = makeRequest(app);

    const status = await requestJson('/api/mobile/edge/status');
    expect(status.status).toBe(200);
    expect(status.body.ok).toBe(true);
    expect(status.body.apps.every((a: any) => !a.installed)).toBe(true);

    const launch = await requestJson('/api/mobile/edge/launch', postJson({ app: 'jarvis' }));
    expect(launch.status).toBe(409);
    expect(launch.body.error).toBe('APP_NOT_INSTALLED');
  });

  it('degrades cleanly when the device is offline or adb is missing', async () => {
    const offline = makeFakeAdb({ devices: 'List of devices attached\n' });
    const offlineApp = createExcaliburApiApp({ mobileEdge: { adb: offline.adb, serial: SERIAL } });
    const offlineReq = makeRequest(offlineApp);
    const offlineStatus = await offlineReq('/api/mobile/edge/status');
    expect(offlineStatus.status).toBe(200);
    expect(offlineStatus.body).toMatchObject({
      ok: false,
      connected: false,
      adb_available: true,
      error: 'NO_DEVICE',
    });
    const offlineLaunch = await offlineReq('/api/mobile/edge/launch', postJson({ app: 'jarvis' }));
    expect(offlineLaunch.status).toBe(503);
    expect(offlineLaunch.body.error).toBe('NO_DEVICE');

    const missing = makeFakeAdb({
      devicesFailure: { ok: false, stdout: '', stderr: 'spawn adb ENOENT', error: 'ENOENT' },
    });
    const missingApp = createExcaliburApiApp({ mobileEdge: { adb: missing.adb, serial: SERIAL } });
    const missingStatus = await makeRequest(missingApp)('/api/mobile/edge/status');
    expect(missingStatus.status).toBe(200);
    expect(missingStatus.body).toMatchObject({
      ok: false,
      connected: false,
      adb_available: false,
      error: 'ADB_NOT_FOUND',
    });
  });

  it('returns 502 when the Leostryx launcher alias cannot be resolved', async () => {
    const { adb } = makeFakeAdb({
      launcherResponse: { ok: true, stdout: 'No activity found\n', stderr: '' },
    });
    const app = createExcaliburApiApp({ mobileEdge: { adb, serial: SERIAL } });
    const response = await makeRequest(app)('/api/mobile/edge/launch', postJson({ app: 'leostryx' }));
    expect(response.status).toBe(502);
    expect(response.body.error).toBe('LAUNCHER_NOT_FOUND');
  });

  it('returns 502 when the device rejects the launch intent', async () => {
    const { adb } = makeFakeAdb({
      launchResponse: {
        ok: true,
        stdout: 'Starting: Intent { cmp=com.jarvis.assistant/.MainActivity }\nError: Activity class does not exist.\n',
        stderr: '',
      },
    });
    const app = createExcaliburApiApp({ mobileEdge: { adb, serial: SERIAL } });
    const response = await makeRequest(app)('/api/mobile/edge/launch', postJson({ app: 'jarvis' }));
    expect(response.status).toBe(502);
    expect(response.body.ok).toBe(false);
    expect(response.body.error).toBe('LAUNCH_FAILED');
  });
});
