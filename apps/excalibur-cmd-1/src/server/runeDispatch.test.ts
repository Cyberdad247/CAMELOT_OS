import { describe, expect, it, vi } from 'vitest';
import { dispatchRune } from './runeDispatch';

describe('rune dispatch', () => {
  it('rejects runes outside the allowlist', async () => {
    const result = await dispatchRune('//RM_RF');
    expect(result.status).toBe('ERROR');
    expect(result.error).toBe('RUNE_NOT_ALLOWLISTED');
  });

  it('executes //STATUS locally with real node telemetry', async () => {
    const result = await dispatchRune('//STATUS', '', { local: true });
    expect(result.ok).toBe(true);
    expect(result.status).toBe('LIVE');
    expect(result.source).toBe('LOCAL');
    const response = result.response as Record<string, any>;
    expect(response.node.pid).toBe(process.pid);
    expect(response.node.ram_cap_mb).toBe(4096);
    expect(typeof response.hermes.total_nodes).toBe('number');
  });

  it('executes //HERMES locally against the real cohort', async () => {
    const result = await dispatchRune('//HERMES', 'status', { local: true });
    expect(result.ok).toBe(true);
    expect(result.source).toBe('LOCAL');
    const response = result.response as Record<string, any>;
    expect(response.identity.knight_id).toBe('SIR_HERMES');
    expect(response.cohort.total_nodes).toBe(9);
  });

  it('uses the remote adapter when configured', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ ok: true, rune: '//HERMES', status: 'LIVE' }), {
          status: 200,
        }),
    );
    const result = await dispatchRune('//HERMES', 'status', {
      url: 'http://127.0.0.1:9999/dispatch',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });

    expect(result.status).toBe('LIVE');
    expect(result.source).toBe('REMOTE');
    const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe('http://127.0.0.1:9999/dispatch');
    expect(JSON.parse(String(init.body))).toEqual({ rune: '//HERMES', task: 'status' });
  });

  it('reports ERROR when a configured adapter is unreachable', async () => {
    const fetchImpl = vi.fn(async () => {
      throw new Error('ECONNREFUSED');
    });
    const result = await dispatchRune('//STATUS', '', {
      url: 'http://127.0.0.1:9/dispatch',
      fetchImpl: fetchImpl as unknown as typeof fetch,
    });
    expect(result.ok).toBe(false);
    expect(result.status).toBe('ERROR');
    expect(result.source).toBe('REMOTE');
  });
});
