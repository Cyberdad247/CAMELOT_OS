import express from 'express';
import { describe, expect, it } from 'vitest';
import {
  TAILNET_SSH_PORT,
  createTailnetRouter,
  detectTopologyDrift,
  fleetProbePorts,
  parseServeStatus,
} from './tailnet';

// Captured shape of `tailscale serve status` on cybertronia.
const SERVE_STATUS = `https://cybertronia.tailcd0c29.ts.net:3010 (tailnet only)
|-- / proxy http://127.0.0.1:3010

https://cybertronia.tailcd0c29.ts.net (tailnet only)
|-- / proxy http://localhost:7800
`;

describe('tailnet topology', () => {
  it('derives probe ports from the fabric legs plus ssh', () => {
    const ports = fleetProbePorts();
    expect(ports).toContain(TAILNET_SSH_PORT);
    expect(ports).toContain(3010);
    // The Omni-Router was unreachable through the old hardcoded probe list.
    expect(ports).toContain(20128);
    // :8022 was a stale literal that matched no declared service.
    expect(ports).not.toContain(8022);
    expect(new Set(ports).size).toBe(ports.length);
    expect(ports).toEqual([...ports].sort((a, b) => a - b));
  });

  it('parses serve routes from tailscale serve status', () => {
    const routes = parseServeStatus(SERVE_STATUS);
    expect(routes).toHaveLength(2);
    expect(routes[0]).toEqual({
      listen: 'https://cybertronia.tailcd0c29.ts.net:3010',
      proxy: 'http://127.0.0.1:3010',
      upstream_port: 3010,
    });
    expect(routes[1].upstream_port).toBe(7800);
  });

  it('keeps a route that has no proxy line instead of inventing one', () => {
    const routes = parseServeStatus('https://nohost.ts.net:8443 (tailnet only)\n');
    expect(routes).toEqual([
      { listen: 'https://nohost.ts.net:8443', proxy: '', upstream_port: null },
    ]);
  });

  it('flags an upstream port that no fabric leg declares', () => {
    const drift = detectTopologyDrift(parseServeStatus(SERVE_STATUS));
    const unmapped = drift.filter((d) => d.kind === 'unmapped_upstream');
    expect(unmapped).toHaveLength(1);
    expect(unmapped[0].detail).toContain(':7800');
  });

  it('does not flag the Excalibur route, which is a declared leg', () => {
    const drift = detectTopologyDrift(parseServeStatus(SERVE_STATUS));
    expect(drift.some((d) => d.detail.includes(':3010'))).toBe(false);
  });

  it('serves the aggregated topology over HTTP', async () => {
    const app = express();
    app.use(
      createTailnetRouter({
        peers: async () => [
          {
            id: 'cybertronia',
            hostname: 'cybertronia',
            dns_name: 'cybertronia.tailcd0c29.ts.net',
            ip: '100.118.224.52',
            os: 'windows',
            online: true,
            is_self: true,
            exit_node_option: false,
            last_seen: null,
            platform_hint: 'windows',
          },
          {
            id: 'camelot-host',
            hostname: 'camelot-host',
            dns_name: 'camelot-host.tailcd0c29.ts.net',
            ip: '100.110.180.18',
            os: 'linux',
            online: false,
            is_self: false,
            exit_node_option: false,
            last_seen: '2026-12-09T00:00:00Z',
            platform_hint: 'linux',
          },
        ],
        serve: async () => parseServeStatus(SERVE_STATUS),
      }),
    );
    const server = app.listen(0);
    await new Promise<void>((resolve) => server.once('listening', () => resolve()));
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;

    try {
      const res = await fetch(`http://127.0.0.1:${port}/topology`);
      expect(res.status).toBe(200);
      const body = await res.json();
      expect(body.ok).toBe(true);
      expect(body.total).toBe(2);
      expect(body.online).toBe(1);
      expect(body.self.hostname).toBe('cybertronia');
      expect(body.serve_routes).toHaveLength(2);
      expect(body.drift.map((d: { detail: string }) => d.detail)).toEqual([
        expect.stringContaining(':7800'),
      ]);
      expect(body.services.length).toBe(6);

      const ports = await fetch(`http://127.0.0.1:${port}/ports`);
      expect(ports.status).toBe(200);
      expect((await ports.json()).probe_ports).toContain(20128);
    } finally {
      await new Promise<void>((resolve) => server.close(() => resolve()));
    }
  });
});
