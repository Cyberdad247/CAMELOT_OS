// @vitest-environment jsdom

import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('console-os init() smoke', () => {
  beforeEach(() => {
    vi.resetModules();

    const html = readFileSync(
      resolve(process.cwd(), 'apps/excalibur-cmd-1/public/console/index.html'),
      'utf8',
    );
    const match = html.match(/<body[^>]*>([\s\S]*)<\/body>/i);
    document.body.innerHTML = match ? match[1] : '';

    class StubAudioContext {
      state = 'running';
      currentTime = 0;
      destination = {};
      createOscillator() {
        return {
          type: 'sine',
          frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
          connect() {},
          start() {},
          stop() {},
        };
      }
      createGain() {
        return { gain: { setValueAtTime() {}, exponentialRampToValueAtTime() {} }, connect() {} };
      }
      resume() {
        return Promise.resolve();
      }
    }
    // @ts-expect-error - stub
    window.AudioContext = StubAudioContext;
    // @ts-expect-error - stub
    window.webkitAudioContext = StubAudioContext;

    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation((url: string) => {
        if (String(url).includes('/api/console/cartridges')) {
          return Promise.resolve({ ok: true, json: async () => ({ cartridges: [] }) });
        }
        if (String(url).includes('/api/console/profile')) {
          return Promise.resolve({ ok: true, json: async () => ({ ok: true, profile: null }) });
        }
        return Promise.resolve({ ok: false, json: async () => ({}) });
      }),
    );
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    document.body.innerHTML = '';
  });

  it('boots init() without throwing and resolves its exposed promise', async () => {
    const src = readFileSync(
      resolve(process.cwd(), 'apps/excalibur-cmd-1/public/console/console-os.js'),
      'utf8',
    );
    // Execute the bundle in global scope; it auto-runs init() and stores the promise.
    new Function(src)();
    const initPromise = (window as unknown as { __camelotConsoleInit?: Promise<unknown> })
      .__camelotConsoleInit;
    expect(initPromise).toBeDefined();
    await expect(initPromise).resolves.toBeUndefined();
    expect(document.getElementById('cinematic-canvas')).not.toBeNull();
    expect(document.getElementById('portal-video-overlay')).not.toBeNull();
  });
});
