import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import express from 'express';
import { afterAll, describe, expect, it } from 'vitest';
import { SIR_HERMES_UUID, createHermesKnightRouter } from './hermesKnight';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'hermes-knight-test-'));

fs.mkdirSync(path.join(tmpDir, 'open_notebook'), { recursive: true });
fs.writeFileSync(
  path.join(tmpDir, 'open_notebook', 'sir_hermes_tissue.json'),
  JSON.stringify([
    {
      knight_id: 'SIR_HERMES',
      evolution_generation: 4,
      sync_status: 'CLOUDBRAIN_COHORT_SYNCHRONIZED',
      updated_at: '2026-12-09T00:00:00.000000+00:00',
    },
  ]),
);
fs.writeFileSync(path.join(tmpDir, 'cloudbrain_outbox.jsonl'), '{"a":1}\n{"a":2}\n');
fs.writeFileSync(
  path.join(tmpDir, 'hermes_commander_fabric_latest.json'),
  JSON.stringify({
    commander_knight: 'sir_hermes',
    commander_role: 'COMMANDER_KNIGHT',
    target_count: 31,
    generated_utc: '2026-12-09T00:00:00+00:00',
  }),
);

const app = express();
app.use(createHermesKnightRouter({ stateDir: tmpDir }));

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

describe('Sir Hermes knight API', () => {
  it('serves the canonical commander identity', async () => {
    const { status, body } = await requestJson('/identity');
    expect(status).toBe(200);
    expect(body.knight_id).toBe('SIR_HERMES');
    expect(body.cloudbrain_uuid).toBe(SIR_HERMES_UUID);
    expect(body.rune).toBe('Omega_Hermes');
    expect(body.commander_role).toBe('COMMANDER_KNIGHT');
    expect(body.hermes_cohort.SIR_HERMES).toBe(SIR_HERMES_UUID);
  });

  it('reports cohort generation, outbox depth, and commander snapshot', async () => {
    const { status, body } = await requestJson('/cohort');
    expect(status).toBe(200);
    expect(body.total_nodes).toBe(9);
    expect(body.live_nodes).toBe(1);
    expect(body.evolution_generation).toBe(4);
    expect(body.outbox_pending).toBe(2);
    expect(body.sync_status).toBe('PARTIAL_COHORT');
    expect(body.commander.target_count).toBe(31);
    expect(body.nodes.find((node: { id: string }) => node.id === 'SIR_HERMES').tissue).toBe('live');
  });

  it('degrades safely when the state directory is absent', async () => {
    const missingApp = express();
    missingApp.use(createHermesKnightRouter({ stateDir: path.join(tmpDir, 'missing') }));
    const server = missingApp.listen(0);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    const resp = await fetch(`http://127.0.0.1:${port}/cohort`);
    const body = await resp.json();
    server.close();

    expect(resp.status).toBe(200);
    expect(body.live_nodes).toBe(0);
    expect(body.commander).toBeNull();
    expect(body.evolution_generation).toBeNull();
  });
});
