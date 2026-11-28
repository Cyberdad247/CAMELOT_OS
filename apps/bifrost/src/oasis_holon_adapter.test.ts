import express from 'express';
// SPDX-License-Identifier: MIT
import { beforeEach, describe, expect, it } from 'vitest';
import { OasisHolonEngine, createOasisRouter } from './oasis_holon_adapter';

describe('OASIS Bifrost Holon Adapter & Auto-Failover Engine', () => {
  let engine: OasisHolonEngine;
  let app: express.Express;

  beforeEach(() => {
    engine = new OasisHolonEngine();
    app = express();
    app.use(express.json());
    app.use('/v1/oasis', createOasisRouter(engine));
  });

  it('initializes registered providers with health metrics', () => {
    const providers = engine.getProviders();
    expect(providers.length).toBe(4);
    expect(providers.map((p) => p.type)).toEqual([
      'SQLLiteDBOASIS',
      'MongoDBOASIS',
      'IPFSOASIS',
      'SolanaOASIS',
    ]);
    expect(providers.every((p) => p.status === 'ONLINE')).toBe(true);
  });

  it('persists a Holon to the primary provider (SQLLiteDBOASIS) by default', async () => {
    const result = await engine.saveHolon({
      name: 'Arthurian State Vector',
      description: 'Living state crystal of Camelot King Arthur',
      holonType: 'AgentState',
      customData: { knight: 'arthur_omega', level: 99 },
    });

    expect(result.savedProvider).toBe('SQLLiteDBOASIS');
    expect(result.failoverAttempts).toBe(0);
    expect(result.holon.name).toBe('Arthurian State Vector');
    expect(result.holon.isSaved).toBe(true);
    expect(result.holon.activeProvider).toBe('SQLLiteDBOASIS');
  });

  it('transparently fails over to MongoDBOASIS when SQLLiteDBOASIS is OFFLINE', async () => {
    engine.setProviderStatus('SQLLiteDBOASIS', 'OFFLINE');

    const result = await engine.saveHolon({
      name: 'Failover Test Entity',
      holonType: 'TaskReceipt',
      customData: { test: true },
    });

    expect(result.savedProvider).toBe('MongoDBOASIS');
    expect(result.failoverAttempts).toBe(1);
    expect(result.holon.providerFailoverHistory).toEqual(['SQLLiteDBOASIS']);

    // Can read it back transparently
    const retrieved = await engine.getHolon(result.holon.id);
    expect(retrieved).not.toBeNull();
    expect(retrieved?.id).toBe(result.holon.id);
    expect(retrieved?.activeProvider).toBe('MongoDBOASIS');
  });

  it('cascades to IPFSOASIS when SQLite and Mongo are both OFFLINE', async () => {
    engine.setProviderStatus('SQLLiteDBOASIS', 'OFFLINE');
    engine.setProviderStatus('MongoDBOASIS', 'OFFLINE');

    const result = await engine.saveHolon({
      name: 'Decentralized IPFS Holon',
      holonType: 'MemoryNode',
    });

    expect(result.savedProvider).toBe('IPFSOASIS');
    expect(result.failoverAttempts).toBe(2);
    expect(result.holon.providerFailoverHistory).toEqual(['SQLLiteDBOASIS', 'MongoDBOASIS']);
  });

  it('throws when all providers in the chain fail', async () => {
    engine.setProviderStatus('SQLLiteDBOASIS', 'OFFLINE');
    engine.setProviderStatus('MongoDBOASIS', 'OFFLINE');
    engine.setProviderStatus('IPFSOASIS', 'OFFLINE');
    engine.setProviderStatus('SolanaOASIS', 'OFFLINE');

    await expect(engine.saveHolon({ name: 'Unreachable Holon' })).rejects.toThrow(
      'All OASIS storage providers in auto-failover chain failed to persist Holon.',
    );
  });

  describe('HTTP REST API Endpoints', () => {
    it('GET /v1/oasis/providers returns provider inventory', async () => {
      const res = await new Promise<{ status: number; body: any }>((resolve) => {
        const server = app.listen(0, async () => {
          const addr = server.address();
          const port = typeof addr === 'object' && addr ? addr.port : 0;
          const resp = await fetch(`http://127.0.0.1:${port}/v1/oasis/providers`);
          const body = await resp.json();
          server.close(() => resolve({ status: resp.status, body }));
        });
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);
      expect(res.body.protocol).toBe('OASIS_WEB4_HOLONET');
      expect(res.body.providers.length).toBe(4);
    });

    it('POST /v1/oasis/holon creates and stores holon', async () => {
      const res = await new Promise<{ status: number; body: any }>((resolve) => {
        const server = app.listen(0, async () => {
          const addr = server.address();
          const port = typeof addr === 'object' && addr ? addr.port : 0;
          const resp = await fetch(`http://127.0.0.1:${port}/v1/oasis/holon`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              name: 'Sir Helios Telemetry Holon',
              holonType: 'TelemetryBlock',
              customData: { cpu: '4.2%', ram: '2.1GB' },
            }),
          });
          const body = await resp.json();

          // Fetch by ID
          const getResp = await fetch(`http://127.0.0.1:${port}/v1/oasis/holon/${body.holon.id}`);
          const getBody = await getResp.json();

          server.close(() =>
            resolve({ status: resp.status, body: { ...body, retrieved: getBody } }),
          );
        });
      });

      expect(res.status).toBe(201);
      expect(res.body.success).toBe(true);
      expect(res.body.savedProvider).toBe('SQLLiteDBOASIS');
      expect(res.body.holon.name).toBe('Sir Helios Telemetry Holon');
      expect(res.body.retrieved.holon.id).toBe(res.body.holon.id);
    });

    it('POST /v1/oasis/simulate-outage toggles provider health', async () => {
      const res = await new Promise<{ status: number; body: any }>((resolve) => {
        const server = app.listen(0, async () => {
          const addr = server.address();
          const port = typeof addr === 'object' && addr ? addr.port : 0;
          const resp = await fetch(`http://127.0.0.1:${port}/v1/oasis/simulate-outage`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              provider: 'SQLLiteDBOASIS',
              status: 'OFFLINE',
            }),
          });
          const body = await resp.json();
          server.close(() => resolve({ status: resp.status, body }));
        });
      });

      expect(res.status).toBe(200);
      expect(res.body.success).toBe(true);

      const sqliteProvider = res.body.providers.find((p: any) => p.type === 'SQLLiteDBOASIS');
      expect(sqliteProvider.status).toBe('OFFLINE');
    });
  });
});
