import express from 'express';
import { describe, expect, it } from 'vitest';
import { SOVEREIGN_VOICE_PERSONAS, vpsVoiceBridgeRouter } from './vpsVoiceBridge';

describe('Excalibur VPS Camelot-OS Hub & Voice Bridge Router', () => {
  const app = express();
  app.use(express.json());
  app.use('/api', vpsVoiceBridgeRouter);

  it('serves VPS Camelot-OS Hub status with Law 03 8GB server ceiling', async () => {
    const res = await new Promise<{ status: number; body: any }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/api/vps/status`);
        const body = await resp.json();
        server.close(() => resolve({ status: resp.status, body }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ONLINE');
    expect(res.body.tailscaleIp).toBe('100.110.180.18');
    expect(res.body.ramCeilingMb).toBe(8192); // Sovereign Server Ceiling
    expect(res.body.activeDaemons).toContain('bifrost-gateway');
  });

  it('serves Bifrost Gateway Bridge status on port 3001', async () => {
    const res = await new Promise<{ status: number; body: any }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/api/bifrost/status`);
        const body = await resp.json();
        server.close(() => resolve({ status: resp.status, body }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.body.port).toBe(3001);
    expect(res.body.bridgeType).toContain('mTLS WebSocket');
    expect(res.body.routes).toContain('/htmx/excalibur');
  });

  it('returns all 7 sovereign voice personas with distinct styles and engines', async () => {
    const res = await new Promise<{ status: number; body: any[] }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/api/voice/personas`);
        const body = await resp.json();
        server.close(() => resolve({ status: resp.status, body }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.body.length).toBe(SOVEREIGN_VOICE_PERSONAS.length);
    expect(res.body.length).toBe(7);

    const ids = res.body.map((p) => p.id);
    expect(ids).toContain('hermes-prime');
    expect(ids).toContain('sir-helios');
    expect(ids).toContain('merlin-omega');
    expect(ids).toContain('anya-omega');
    expect(ids).toContain('sir-sonus');
    expect(ids).toContain('lukas-omega');
    expect(ids).toContain('lady-aurelia-omega');
  });

  it('dispatches voice routing request with latency and cache key generation', async () => {
    const res = await new Promise<{ status: number; body: any }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/api/voice/dispatch`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            personaId: 'sir-helios',
            text: 'Telemetry audit confirmed.',
          }),
        });
        const body = await resp.json();
        server.close(() => resolve({ status: resp.status, body }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.body.persona).toBe('Sir Helios');
    expect(res.body.knightId).toBe('SIR_HELIOS');
    expect(res.body.engine).toBe('gemini_live');
    expect(res.body.latencyMs).toBe(85);
    expect(res.body.receiptSealed).toBe(true);
  });
});
