// SPDX-License-Identifier: MIT
import { afterEach, describe, expect, it, vi } from 'vitest';
import { POST } from '../../app/api/christmas-concert/codex-notes/route';

function postRequest(body: string): Request {
  return new Request('http://localhost/api/christmas-concert/codex-notes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body,
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('POST /api/christmas-concert/codex-notes', () => {
  it('returns the OpenCodex note when the proxy answers', async () => {
    const fetcher = vi.fn(
      async (_url: unknown, _init?: unknown) =>
        new Response(
          JSON.stringify({ choices: [{ message: { content: 'A sparkling opener.' } }] }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        ),
    );
    vi.stubGlobal('fetch', fetcher);

    const res = await POST(postRequest(JSON.stringify({ trackNumber: 1 })));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({ track: 1, source: 'opencodex', note: 'A sparkling opener.' });
    expect(body.model).toBeTruthy();
    const sentUrl = String(fetcher.mock.calls[0][0]);
    expect(sentUrl).toContain('/v1/chat/completions');
  });

  it('degrades to a fallback note (HTTP 200) when the proxy throws', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => {
        throw new Error('ECONNREFUSED');
      }),
    );

    const res = await POST(postRequest(JSON.stringify({ trackNumber: 4 })));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.source).toBe('fallback');
    expect(body.note).toContain('mr.grinch');
  });

  it('degrades to fallback on a proxy HTTP error', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => new Response('boom', { status: 502 })),
    );

    const res = await POST(postRequest(JSON.stringify({ trackNumber: 8 })));
    expect(res.status).toBe(200);
    expect((await res.json()).source).toBe('fallback');
  });

  it('rejects unknown tracks and malformed JSON', async () => {
    const fetcher = vi.fn();
    vi.stubGlobal('fetch', fetcher);

    const missing = await POST(postRequest(JSON.stringify({ trackNumber: 99 })));
    expect(missing.status).toBe(404);

    const malformed = await POST(postRequest('not-json'));
    expect(malformed.status).toBe(400);

    expect(fetcher).not.toHaveBeenCalled();
  });
});
