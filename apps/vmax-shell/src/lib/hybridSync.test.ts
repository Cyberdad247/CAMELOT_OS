// SPDX-License-Identifier: MIT

import { describe, expect, it } from 'vitest';
import { probeHybridEndpoints } from './hybridSync';

describe('VMAX Hybrid Node Failover', () => {
  it('selects PRIMARY_CYBERTRONIA when local Bifrost responds healthy', async () => {
    const mockFetch = (async () => ({ ok: true })) as unknown as typeof fetch;
    const res = await probeHybridEndpoints(
      [
        { tier: 'PRIMARY_CYBERTRONIA', label: 'Cybertronia', baseUrl: 'http://127.0.0.1:3001' },
        { tier: 'FAILOVER_VPS_HUB', label: 'VPS Hub', baseUrl: 'http://100.110.180.18:3001' },
      ],
      mockFetch,
    );
    expect(res.tier).toBe('PRIMARY_CYBERTRONIA');
    expect(res.activeBaseUrl).toBe('http://127.0.0.1:3001');
  });

  it('fails over to FAILOVER_VPS_HUB when Cybertronia is offline', async () => {
    const mockFetch = (async (url: string) => {
      if (url.includes('127.0.0.1')) throw new Error('ECONNREFUSED');
      return { ok: true };
    }) as unknown as typeof fetch;
    const res = await probeHybridEndpoints(
      [
        { tier: 'PRIMARY_CYBERTRONIA', label: 'Cybertronia', baseUrl: 'http://127.0.0.1:3001' },
        { tier: 'FAILOVER_VPS_HUB', label: 'VPS Hub', baseUrl: 'http://100.110.180.18:3001' },
      ],
      mockFetch,
    );
    expect(res.tier).toBe('FAILOVER_VPS_HUB');
    expect(res.activeBaseUrl).toBe('http://100.110.180.18:3001');
  });

  it('falls back to OFFLINE_EDGE when both Cybertronia and VPS Hub are unreachable', async () => {
    const mockFetch = (async () => {
      throw new Error('OFFLINE');
    }) as unknown as typeof fetch;
    const res = await probeHybridEndpoints(
      [
        { tier: 'PRIMARY_CYBERTRONIA', label: 'Cybertronia', baseUrl: 'http://127.0.0.1:3001' },
        { tier: 'FAILOVER_VPS_HUB', label: 'VPS Hub', baseUrl: 'http://100.110.180.18:3001' },
      ],
      mockFetch,
    );
    expect(res.tier).toBe('OFFLINE_EDGE');
    expect(res.activeBaseUrl).toBeNull();
  });
});
