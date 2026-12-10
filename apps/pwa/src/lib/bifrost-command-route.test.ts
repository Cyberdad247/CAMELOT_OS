import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { forwardBifrostCommand } from './bifrost-command-route';

afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe('Bifrost command adapter', () => {
  it('does not turn an anonymous localhost request into upstream authority', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);
    const response = await forwardBifrostCommand(new NextRequest('http://localhost/api/bifrost/issue', { method: 'POST' }), 'issue');
    expect(response.status).toBe(401);
    expect(fetcher).not.toHaveBeenCalled();
  });
  it('forwards a paired same-origin command with server-only credentials', async () => {
    vi.stubEnv('CAMELOT_COCKPIT_TOKEN', 'paired-operator-token');
    vi.stubEnv('OPERATOR_SESSION_TOKEN', 'upstream-private-token');
    vi.stubEnv('BIFROST_HTTP_URL', 'http://127.0.0.1:3001');
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ ticket: 'ticket' }), { status: 200 }));
    vi.stubGlobal('fetch', fetcher);
    const request = new NextRequest('https://cockpit.example/api/bifrost/ws-ticket', {
      method: 'POST', headers: { origin: 'https://cockpit.example', 'x-operator-token': 'paired-operator-token' },
    });
    const response = await forwardBifrostCommand(request, 'ws-ticket');
    expect(response.status).toBe(200);
    expect(fetcher.mock.calls[0][1].headers['x-operator-token']).toBe('upstream-private-token');
    expect(fetcher.mock.calls[0][1].body).toBe(JSON.stringify({ origin: 'https://cockpit.example' }));
    expect(await response.text()).not.toContain('upstream-private-token');
  });
});
