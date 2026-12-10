import express from 'express';
import { describe, expect, it, vi } from 'vitest';
import { createHermesChatRouter } from './hermesChat';

async function withChatApp(
  options: Parameters<typeof createHermesChatRouter>[0],
  handler: (base: string) => Promise<void>,
): Promise<void> {
  const app = express();
  app.use(express.json());
  app.use(createHermesChatRouter(options));
  const server = app.listen(0);
  await new Promise<void>((resolve) => server.once('listening', () => resolve()));
  const addr = server.address();
  const port = typeof addr === 'object' && addr ? addr.port : 0;
  try {
    await handler(`http://127.0.0.1:${port}`);
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
}

describe('Hermes chat proxy', () => {
  it('reports unconfigured instead of faking a reply', async () => {
    await withChatApp({ apiKey: '' }, async (base) => {
      const resp = await fetch(`${base}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: 'status' }),
      });
      expect(resp.status).toBe(503);
      const body = await resp.json();
      expect(body.error).toBe('CHAT_UNCONFIGURED');
    });
  });

  it('rejects an empty message', async () => {
    await withChatApp({ apiKey: 'test-key' }, async (base) => {
      const resp = await fetch(`${base}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ message: '   ' }),
      });
      expect(resp.status).toBe(400);
      expect((await resp.json()).error).toBe('INVALID_MESSAGE');
    });
  });

  it('proxies to the gateway with the operator token server-side', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(
          JSON.stringify({
            model: 'hermes-test',
            choices: [{ message: { role: 'assistant', content: 'Cohort synchronized.' } }],
            usage: { total_tokens: 12 },
          }),
          { status: 200 },
        ),
    );

    await withChatApp(
      { apiKey: 'secret-token', url: 'http://hermes.test/v1/chat/completions', fetchImpl },
      async (base) => {
        const resp = await fetch(`${base}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            message: 'status',
            history: [
              { role: 'system', content: 'ignored role' },
              { role: 'user', content: 'hello' },
              { role: 'assistant', content: 'hi' },
            ],
          }),
        });
        expect(resp.status).toBe(200);
        const body = await resp.json();
        expect(body.reply).toBe('Cohort synchronized.');
        expect(body.model).toBe('hermes-test');

        const [url, init] = fetchImpl.mock.calls[0] as unknown as [string, RequestInit];
        expect(url).toBe('http://hermes.test/v1/chat/completions');
        expect((init.headers as Record<string, string>).Authorization).toBe('Bearer secret-token');
        const payload = JSON.parse(String(init.body));
        expect(payload.messages).toEqual([
          { role: 'user', content: 'hello' },
          { role: 'assistant', content: 'hi' },
          { role: 'user', content: 'status' },
        ]);
      },
    );
  });

  it('surfaces upstream failures without leaking the token', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ error: { message: 'quota exhausted' } }), { status: 429 }),
    );

    await withChatApp(
      { apiKey: 'secret-token', url: 'http://hermes.test/v1/chat/completions', fetchImpl },
      async (base) => {
        const resp = await fetch(`${base}/chat`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ message: 'status' }),
        });
        expect(resp.status).toBe(502);
        const body = await resp.json();
        expect(body.error).toBe('HERMES_UPSTREAM_ERROR');
        expect(body.upstream_status).toBe(429);
        expect(JSON.stringify(body)).not.toContain('secret-token');
      },
    );
  });
});
