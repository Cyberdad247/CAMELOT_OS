// SPDX-License-Identifier: MIT
// Server-side chat proxy for Sir Hermes. The operator token never reaches the
// browser. Messages egress to the Hermes hub; nothing is persisted locally.
import express, { type Router } from 'express';

const DEFAULT_HOST = (process.env.HERMES_VPS_HOST || '100.110.180.18').trim();
const MAX_MESSAGE_CHARS = 4000;
const MAX_HISTORY = 8;

export const HERMES_CHAT_URL =
  process.env.HERMES_CHAT_URL || `http://${DEFAULT_HOST}/api/v1/chat/completions`;
export const HERMES_CHAT_MODEL = process.env.HERMES_CHAT_MODEL || 'hermes-3-llama-3.1-70b';

interface ChatMessage {
  role: 'user' | 'assistant';
  content: string;
}

export interface HermesChatOptions {
  url?: string;
  apiKey?: string;
  model?: string;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
}

function resolveApiKey(options: HermesChatOptions): string {
  return (
    options.apiKey ??
    process.env.HERMES_API_KEY ??
    process.env.HERMES_CHAT_TOKEN ??
    ''
  ).trim();
}

function cleanHistory(raw: unknown): ChatMessage[] {
  if (!Array.isArray(raw)) return [];
  const cleaned: ChatMessage[] = [];
  for (const entry of raw.slice(-MAX_HISTORY)) {
    if (!entry || typeof entry !== 'object') continue;
    const record = entry as Record<string, unknown>;
    const role = record.role;
    const content = record.content;
    if ((role !== 'user' && role !== 'assistant') || typeof content !== 'string') continue;
    const trimmed = content.trim();
    if (!trimmed) continue;
    cleaned.push({ role, content: trimmed.slice(0, MAX_MESSAGE_CHARS) });
  }
  return cleaned;
}

function extractReply(parsed: Record<string, unknown> | null): string | null {
  if (!parsed) return null;
  const choices = parsed.choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first = choices[0];
  if (!first || typeof first !== 'object') return null;
  const message = (first as Record<string, unknown>).message;
  if (!message || typeof message !== 'object') return null;
  const content = (message as Record<string, unknown>).content;
  return typeof content === 'string' && content.trim() ? content : null;
}

function upstreamError(parsed: Record<string, unknown> | null, status: number): string {
  const error = parsed?.error;
  if (typeof error === 'string') return error;
  if (error && typeof error === 'object') {
    const message = (error as Record<string, unknown>).message;
    if (typeof message === 'string' && message) return message;
  }
  return `Hermes gateway returned HTTP ${status}`;
}

export function createHermesChatRouter(options: HermesChatOptions = {}): Router {
  const router = express.Router();
  const model = options.model ?? HERMES_CHAT_MODEL;

  router.get('/chat/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      ok: true,
      configured: Boolean(resolveApiKey(options)),
      model,
      transport: 'openai-compatible',
    });
  });

  router.post('/chat', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const message = typeof body.message === 'string' ? body.message.trim() : '';

    if (!message) {
      res.status(400).json({ ok: false, error: 'INVALID_MESSAGE', message: 'message is required' });
      return;
    }
    if (message.length > MAX_MESSAGE_CHARS) {
      res.status(413).json({
        ok: false,
        error: 'MESSAGE_TOO_LONG',
        message: `message exceeds ${MAX_MESSAGE_CHARS} characters`,
      });
      return;
    }

    const apiKey = resolveApiKey(options);
    if (!apiKey) {
      res.status(503).json({
        ok: false,
        error: 'CHAT_UNCONFIGURED',
        message: 'Set HERMES_API_KEY on the Excalibur node to enable chat.',
      });
      return;
    }

    const url = options.url ?? HERMES_CHAT_URL;
    const messages = [...cleanHistory(body.history), { role: 'user', content: message }];
    const started = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 20_000);

    try {
      const resp = await (options.fetchImpl ?? fetch)(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model, messages, stream: false }),
        signal: controller.signal,
      });

      const text = await resp.text();
      let parsed: Record<string, unknown> | null = null;
      try {
        const candidate: unknown = JSON.parse(text);
        if (candidate && typeof candidate === 'object') {
          parsed = candidate as Record<string, unknown>;
        }
      } catch {
        // Non-JSON upstream body is reported as an error, never echoed verbatim.
      }

      if (!resp.ok) {
        res.status(502).json({
          ok: false,
          error: 'HERMES_UPSTREAM_ERROR',
          upstream_status: resp.status,
          message: upstreamError(parsed, resp.status),
        });
        return;
      }

      const reply = extractReply(parsed);
      if (!reply) {
        res.status(502).json({
          ok: false,
          error: 'HERMES_EMPTY_REPLY',
          message: 'Hermes returned no message content.',
        });
        return;
      }

      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        ok: true,
        reply,
        model: parsed?.model ?? model,
        usage: parsed?.usage ?? null,
        latency_ms: Date.now() - started,
      });
    } catch (err) {
      const aborted = err instanceof Error && err.name === 'AbortError';
      res.status(aborted ? 504 : 502).json({
        ok: false,
        error: aborted ? 'HERMES_CHAT_TIMEOUT' : 'HERMES_CHAT_UNREACHABLE',
        message: aborted
          ? 'Hermes gateway did not answer before the timeout.'
          : 'Could not reach the Hermes gateway.',
      });
    } finally {
      clearTimeout(timer);
    }
  });

  return router;
}

export const hermesChatRouter = createHermesChatRouter();
