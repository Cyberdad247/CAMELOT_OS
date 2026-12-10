import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { createExcaliburApiApp } from './apiApp';
import { EXCALIBUR_NOTEBOOK_UUID } from './excaliburCloudbrain';

describe('Excalibur Unified Express Control Plane API', () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'excalibur-api-test-'));
  const dispatchesPath = path.join(tmpDir, 'hermes_dispatches.json');
  const notesPath = path.join(tmpDir, 'excalibur_notes.json');

  const app = createExcaliburApiApp({
    hermes: {
      host: '127.0.0.1',
      probeTimeoutMs: 80,
      dispatchesPath,
    },
    cloudbrain: {
      notesPath,
    },
  });

  afterAll(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  async function requestJson(
    routePath: string,
    init?: RequestInit,
  ): Promise<{ status: number; body: any }> {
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
  }

  it('serves /api/health and /api/vps/hermes/status', async () => {
    const health = await requestJson('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.status).toBe('ok');

    const hermes = await requestJson('/api/vps/hermes/status');
    expect(hermes.status).toBe(200);
    expect(hermes.body).toHaveProperty('bifrost');
    expect(hermes.body).toHaveProperty('mesh');
    expect(hermes.body.agent).toMatchObject({ port: 8642, reachable: expect.any(Boolean) });
    expect(['ONLINE', 'STANDBY']).toContain(hermes.body.status);
  });

  async function requestText(
    routePath: string,
    init?: RequestInit,
  ): Promise<{ status: number; body: string; location: string | null }> {
    return new Promise((resolve, reject) => {
      const server = app.listen(0, async () => {
        try {
          const addr = server.address();
          const port = typeof addr === 'object' && addr ? addr.port : 0;
          const resp = await fetch(`http://127.0.0.1:${port}${routePath}`, init);
          const body = await resp.text();
          const location = resp.headers.get('location');
          server.close(() => resolve({ status: resp.status, body, location }));
        } catch (err) {
          server.close(() => reject(err));
        }
      });
    });
  }

  it('redirects the root route to the Excalibur V2 shell', async () => {
    const root = await requestText('/', { redirect: 'manual' });
    expect(root.status).toBe(302);
    expect(root.location).toBe('/v2/');

    const index = await requestText('/index.html', { redirect: 'manual' });
    expect(index.status).toBe(302);
    expect(index.location).toBe('/v2/');
  });

  it('points the Omni-Router at the hub, not at its own status URL', async () => {
    const omni = await requestJson('/api/omnirouter/status');
    expect(omni.status).toBe(200);
    expect(omni.body.fabric_scope).toBe('VPS_HUB');
    expect(omni.body.omniroute_hub_url).toContain(':20128');
    expect(omni.body.omniroute_hub_url).not.toContain('/api/omnirouter/status');
  });

  it('executes allowlisted runes through the HTMX card', async () => {
    const resp = await requestText('/api/htmx/rune', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'rune=%2F%2FHERMES',
    });
    expect(resp.status).toBe(200);
    expect(resp.body).toContain('Executed locally on this Excalibur node');
    expect(resp.body).not.toContain('RUNE_NOT_ALLOWLISTED');
  });

  it('serves the allowlisted rune HTTP adapter', async () => {
    const ok = await requestJson('/api/runes/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rune: '//STATUS' }),
    });
    expect(ok.status).toBe(200);
    expect(ok.body.status).toBe('LIVE');
    expect(ok.body.source).toBe('LOCAL');
    expect(ok.body.response.node.ram_cap_mb).toBe(4096);

    const blocked = await requestJson('/api/runes/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rune: '//RM_RF' }),
    });
    expect(blocked.status).toBe(400);
    expect(blocked.body.error).toBe('RUNE_NOT_ALLOWLISTED');
  });

  it('enforces S26 Ultra IP hardware gate on /api/cloudbrain/excalibur', async () => {
    const blocked = await requestJson('/api/cloudbrain/excalibur/status', {
      headers: { 'X-Forwarded-For': '192.168.1.45' },
    });
    expect(blocked.status).toBe(403);
    expect(blocked.body.error).toBe('S26_HARDWARE_GATE_LOCKED');

    const allowed = await requestJson('/api/cloudbrain/excalibur/status', {
      headers: { 'X-Forwarded-For': '100.106.246.126' },
    });
    expect(allowed.status).toBe(200);
    expect(allowed.body.status).toBe('LOCKED_ACTIVE');
    expect(allowed.body.notebook_uuid).toBe(EXCALIBUR_NOTEBOOK_UUID);
  });

  it('serves /api/cloudbrain/worldtree/status and blocks NB_09 queries from non-S26 callers', async () => {
    const statusRes = await requestJson('/api/cloudbrain/worldtree/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.status).toBe('ONLINE');
    expect(statusRes.body.total_notebooks).toBeGreaterThan(0);

    const nb09Blocked = await requestJson('/api/cloudbrain/worldtree/query', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Forwarded-For': '10.0.0.12',
      },
      body: JSON.stringify({
        question: 'Excalibur cockpit architecture',
        notebook_id: EXCALIBUR_NOTEBOOK_UUID,
      }),
    });
    expect(nb09Blocked.status).toBe(403);
    expect(nb09Blocked.body.error).toBe('S26_HARDWARE_GATE_LOCKED');

    const worldtreeOk = await requestJson('/api/cloudbrain/worldtree/query', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        question: 'Merlin sovereign workspace',
      }),
    });
    expect(worldtreeOk.status).toBe(200);
    expect(worldtreeOk.body.status).toBe('OK');
  });
});
