import express from 'express';
import { describe, expect, it } from 'vitest';
import {
  DEFAULT_FABRIC_NODE,
  createHubFabricRouter,
  probeFabric,
  resolveFabricNode,
} from './hubFabric';

const stubProbe = async (_host: string, port: number) => ({
  reachable: port !== 8642,
  rtt_ms: port === 8642 ? null : 7,
});

describe('VPS Hub fabric', () => {
  it('defaults to the VPS Hub, not localhost', () => {
    const node = resolveFabricNode();
    expect(node.id).toBe(DEFAULT_FABRIC_NODE);
    expect(node.scope).toBe('VPS_HUB');
    expect(node.host.length).toBeGreaterThan(0);
  });

  it('uses a named node only when explicitly requested', () => {
    const node = resolveFabricNode('cybertronia');
    expect(node.scope).toBe('NODE');
    expect(node.host).toBe('100.118.224.52');
  });

  it('rejects unknown nodes instead of guessing', () => {
    expect(() => resolveFabricNode('atlantis')).toThrow('UNKNOWN_NODE:atlantis');
  });

  it('aggregates all six hub legs', async () => {
    const status = await probeFabric(undefined, stubProbe);
    expect(status.total_legs).toBe(6);
    expect(status.up_count).toBe(5);
    expect(status.legs.map((leg) => leg.id)).toEqual([
      'hermes_dashboard',
      'hermes_agent',
      'bifrost',
      'mesh',
      'omni_router',
      'excalibur',
    ]);
    expect(status.legs.find((leg) => leg.id === 'hermes_agent')?.reachable).toBe(false);
    expect(status.legs.find((leg) => leg.id === 'omni_router')?.url).toContain(':20128');
  });

  it('serves hub status over HTTP and 400s an unknown node', async () => {
    const app = express();
    app.use(createHubFabricRouter(stubProbe));
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;

    try {
      const ok = await fetch(`http://127.0.0.1:${port}/status`);
      expect(ok.status).toBe(200);
      expect((await ok.json()).scope).toBe('VPS_HUB');

      const named = await fetch(`http://127.0.0.1:${port}/status?node=s26-ultra`);
      const namedBody = await named.json();
      expect(namedBody.scope).toBe('NODE');
      expect(namedBody.node.host).toBe('100.106.246.126');

      const bad = await fetch(`http://127.0.0.1:${port}/status?node=atlantis`);
      expect(bad.status).toBe(400);
      expect((await bad.json()).error).toBe('UNKNOWN_NODE');
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
