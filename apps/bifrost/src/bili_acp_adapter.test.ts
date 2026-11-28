// SPDX-License-Identifier: MIT
import express from 'express';
import { beforeEach, describe, expect, it } from 'vitest';
import { ACP_TOOLS, BiliACPProxyEngine, createBiliAcpRouter } from './bili_acp_adapter';

describe('BiliACPProxyEngine & Bifrost Adapter', () => {
  let engine: BiliACPProxyEngine;
  let app: express.Express;
  const testToken = 'test-sovereign-token-12345';

  beforeEach(() => {
    engine = new BiliACPProxyEngine(testToken);
    app = express();
    app.use(express.json());
    app.use(createBiliAcpRouter(engine));
  });

  it('declares the 4 canonical ACP tool definitions', () => {
    const names = ACP_TOOLS.map((t) => t.name);
    expect(names).toContain('compress');
    expect(names).toContain('decompress');
    expect(names).toContain('search_context');
    expect(names).toContain('acp_status');
  });

  it('validates authentication tokens correctly', () => {
    expect(engine.validateToken(`Bearer ${testToken}`)).toBe(true);
    expect(engine.validateToken(testToken)).toBe(true);
    expect(engine.validateToken('Bearer invalid')).toBe(false);
    expect(engine.validateToken(undefined)).toBe(false);
  });

  it('enforces loopback and tailnet IP boundaries', () => {
    expect(engine.isLoopbackOrTailnet('127.0.0.1', 'localhost:8787')).toBe(true);
    expect(engine.isLoopbackOrTailnet('::ffff:127.0.0.1', '127.0.0.1:8787')).toBe(true);
    expect(engine.isLoopbackOrTailnet('100.118.224.52', 'cybertronia')).toBe(true);
    expect(engine.isLoopbackOrTailnet('192.168.1.50', 'external-host')).toBe(false);
  });

  it('compresses historical turns and records telemetry', () => {
    const chunk = engine.compressChunk(
      'session_alpha',
      'chunk_001',
      'Hello sovereign realm, here is a long conversation that should be compressed.',
      'Initial sovereign greeting and dialogue outline.',
    );

    expect(chunk.chunkHash).toBeDefined();
    expect(chunk.isPinned).toBe(true);
    expect(chunk.tokenCount).toBeGreaterThan(0);

    const telemetry = engine.getSessionTelemetry('session_alpha');
    expect(telemetry).not.toBeNull();
    expect(telemetry?.activeChunksCount).toBe(1);
    expect(telemetry?.tokensSaved).toBeGreaterThan(0);
  });

  it('decompresses previously compressed chunks', () => {
    engine.compressChunk('session_beta', 'chunk_002', 'Raw text content', 'Summary content');

    const chunk = engine.decompressChunk('session_beta', 'chunk_002');
    expect(chunk).not.toBeNull();
    expect(chunk?.rawText).toBe('Raw text content');

    const missing = engine.decompressChunk('session_beta', 'non_existent');
    expect(missing).toBeNull();
  });

  it('performs semantic search over session chunks', () => {
    engine.compressChunk('session_gamma', 'c1', 'Z3 Theorem Prover SAT proof', 'Z3 proof');
    engine.compressChunk('session_gamma', 'c2', 'Tailscale Wireguard Mesh', 'Mesh transport');

    const matches = engine.searchContext('session_gamma', 'Theorem');
    expect(matches.length).toBe(1);
    expect(matches[0].chunkId).toBe('c1');
  });

  it('rejects unauthenticated HTTP requests with 401 via fetch', async () => {
    const res = await new Promise<{ status: number; body: any }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/__bili/stats`);
        const json = await resp.json();
        server.close(() => resolve({ status: resp.status, body: json }));
      });
    });

    expect(res.status).toBe(401);
    expect(res.body.error).toContain('UNAUTHORIZED');
  });

  it('allows authenticated HTTP requests with valid Bearer token via fetch', async () => {
    const res = await new Promise<{ status: number; body: any }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/__bili/stats`, {
          headers: { Authorization: `Bearer ${testToken}` },
        });
        const json = await resp.json();
        server.close(() => resolve({ status: resp.status, body: json }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('OK');
    expect(res.body.stats.securityStatus).toBe('HARDENED_LOOPBACK_BEARER_AUTH');
  });
});
