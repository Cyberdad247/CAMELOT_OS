// SPDX-License-Identifier: MIT
//
// antigravityGateway.mjs — OpenAI-compatible gateway for the Antigravity
// Enterprise Gateway mode (AGY_LLM_GATEWAY_*).
//
// Serves three model groups from one endpoint:
//   1. OpenRouter FREE models (pricing 0, tool-capable). The OpenRouter key
//      stays on this host (OPENROUTER_API_KEY in .env.local).
//   2. Omni-Router models: Strata MoE LLM (Qwen3.8-Flash-Next,
//      DeepSeek-V4.1-Flash, Qwen4-35B-A3B-Strata) on STRATA_API_URL
//      (default http://127.0.0.1:8085) and Haru-4B voice on HARU_VOICE_URL
//      (default http://127.0.0.1:8998).
//   3. 9Router models (hermes-3-llama-3.1-8b, 9router/auto) on
//      NINE_ROUTER_URL (default http://127.0.0.1:20128).
//
// Run:  node apps/bifrost/antigravityGateway.mjs
// Env:  CAMELOT_AGY_GATEWAY_KEY (bearer key the app must present),
//       OPENROUTER_API_KEY,
//       CAMELOT_ANTIGRAVITY_GATEWAY_PORT (default 8801),
//       CAMELOT_ANTIGRAVITY_GATEWAY_HOST (default 127.0.0.1),
//       OMNI_ROUTER_MODELS, STRATA_API_URL, STRATA_API_KEY,
//       HARU_VOICE_URL, HARU_API_KEY,
//       NINE_ROUTER_MODELS, NINE_ROUTER_URL, NINE_ROUTER_API_KEY.

import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_ROOT = path.resolve(HERE, '..', '..');

function loadDotEnv(file) {
  if (!fs.existsSync(file)) return;
  const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const m = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*)\s*$/.exec(line);
    if (!m || line.trim().startsWith('#')) continue;
    if (process.env[m[1]] === undefined) {
      process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
    }
  }
}

loadDotEnv(path.join(PROJECT_ROOT, '.env.local'));

const PORT = Number(process.env.CAMELOT_ANTIGRAVITY_GATEWAY_PORT || 8801);
const HOST = process.env.CAMELOT_ANTIGRAVITY_GATEWAY_HOST || '127.0.0.1';
const GATEWAY_KEY = process.env.CAMELOT_AGY_GATEWAY_KEY || '';
const OPENROUTER_KEY = process.env.OPENROUTER_API_KEY || '';
const OPENROUTER_BASE = 'https://openrouter.ai/api/v1';
const FREE_TTL_MS = 10 * 60 * 1000;

const OMNI_HARU_MODEL = 'higurashi-ai/Haru-4B';

function parseModelList(value, fallback) {
  const raw = typeof value === 'string' && value.trim() ? value : fallback;
  const seen = new Set();
  const out = [];
  for (const part of raw.split(',')) {
    const id = part.trim();
    if (id && !seen.has(id)) {
      seen.add(id);
      out.push(id);
    }
  }
  return out;
}

const OMNI_ROUTER_MODELS = parseModelList(
  process.env.OMNI_ROUTER_MODELS,
  'higurashi-ai/Haru-4B,Qwen3.8-Flash-Next,DeepSeek-V4.1-Flash,Qwen4-35B-A3B-Strata',
);
const NINE_ROUTER_MODELS = parseModelList(
  process.env.NINE_ROUTER_MODELS,
  'hermes-3-llama-3.1-8b,9router/auto',
);
const STRATA_BASE = process.env.STRATA_API_URL || 'http://127.0.0.1:8085';
const HARU_BASE = process.env.HARU_VOICE_URL || 'http://127.0.0.1:8998';
const NINE_BASE = process.env.NINE_ROUTER_URL || 'http://127.0.0.1:20128';

if (!GATEWAY_KEY) {
  console.error('[antigravity-gateway] CAMELOT_AGY_GATEWAY_KEY is not set; refusing to start.');
  process.exit(1);
}
if (!OPENROUTER_KEY) {
  console.error('[antigravity-gateway] OPENROUTER_API_KEY is not set; refusing to start.');
  process.exit(1);
}

let freeModels = [];
let freeModelsAt = 0;
let freeModelsError = null;

function getJson(url, headers = {}, timeoutMs = 20000) {
  return new Promise((resolve, reject) => {
    const req = https.request(url, { method: 'GET', headers }, (res) => {
      let body = '';
      res.setEncoding('utf8');
      res.on('data', (c) => {
        body += c;
      });
      res.on('end', () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
          reject(new Error(`HTTP ${res.statusCode}: ${body.slice(0, 200)}`));
          return;
        }
        try {
          resolve(JSON.parse(body));
        } catch (e) {
          reject(e);
        }
      });
    });
    req.setTimeout(timeoutMs, () => req.destroy(new Error('timeout')));
    req.on('error', reject);
    req.end();
  });
}

function isFreeModel(m) {
  const pricing = m && m.pricing ? m.pricing : {};
  const promptPrice = Number(pricing.prompt);
  const completionPrice = Number(pricing.completion);
  const zeroPrice = Number.isFinite(promptPrice) && promptPrice === 0 && Number.isFinite(completionPrice) && completionPrice === 0;
  const hasFreeId = typeof m.id === 'string' && m.id.endsWith(':free');
  const params = Array.isArray(m.supported_parameters) ? m.supported_parameters : [];
  const supportsTools = params.includes('tools');
  return supportsTools && (zeroPrice || hasFreeId);
}

async function refreshFreeModels(force = false) {
  const now = Date.now();
  if (!force && freeModels.length > 0 && now - freeModelsAt < FREE_TTL_MS) return freeModels;
  try {
    const payload = await getJson(`${OPENROUTER_BASE}/models`);
    const list = Array.isArray(payload.data) ? payload.data : [];
    const next = list.filter(isFreeModel).map((m) => ({
      id: m.id,
      name: m.name || m.id,
      context_length: m.context_length || 0,
      created: m.created || 0,
    }));
    freeModels = next;
    freeModelsAt = now;
    freeModelsError = null;
    console.log(`[antigravity-gateway] free models refreshed: ${freeModels.length}`);
  } catch (e) {
    freeModelsError = String(e.message || e);
    console.warn(`[antigravity-gateway] free model refresh failed: ${freeModelsError}`);
  }
  return freeModels;
}

function routerRoute(model) {
  if (OMNI_ROUTER_MODELS.includes(model)) {
    if (model === OMNI_HARU_MODEL) {
      return { label: 'omni-haru', base: HARU_BASE, key: process.env.HARU_API_KEY || '' };
    }
    return { label: 'omni-strata', base: STRATA_BASE, key: process.env.STRATA_API_KEY || '' };
  }
  if (NINE_ROUTER_MODELS.includes(model)) {
    return { label: 'nine-router', base: NINE_BASE, key: process.env.NINE_ROUTER_API_KEY || '' };
  }
  return null;
}

function openaiChatUrl(base) {
  const trimmed = String(base).replace(/\/+$/, '');
  return trimmed.endsWith('/v1') ? `${trimmed}/chat/completions` : `${trimmed}/v1/chat/completions`;
}

function sendJson(res, status, obj) {
  const data = JSON.stringify(obj);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(data),
    'Cache-Control': 'no-store',
  });
  res.end(data);
}

function openAiError(res, status, message, type = 'invalid_request_error') {
  sendJson(res, status, { error: { message, type, code: status } });
}

function timingSafeEqualStr(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) return false;
  return crypto.timingSafeEqual(ab, bb);
}

function authorized(req) {
  const header = req.headers.authorization || '';
  const token = header.replace(/^Bearer\s+/i, '').trim();
  return token.length > 0 && timingSafeEqualStr(token, GATEWAY_KEY);
}

function readBody(req, limit = 32 * 1024 * 1024) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', (c) => {
      size += c.length;
      if (size > limit) {
        reject(new Error('request body too large'));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

async function handleModels(res) {
  const models = await refreshFreeModels();
  const seen = new Set();
  const data = [];
  for (const m of models) {
    if (seen.has(m.id)) continue;
    seen.add(m.id);
    data.push({
      id: m.id,
      object: 'model',
      created: m.created || 0,
      owned_by: m.id.split('/')[0] || 'openrouter',
      context_length: m.context_length || 0,
      pricing: { prompt: 0, completion: 0 },
      free: true,
      source: 'openrouter',
    });
  }
  for (const id of OMNI_ROUTER_MODELS) {
    if (seen.has(id)) continue;
    seen.add(id);
    data.push({
      id,
      object: 'model',
      created: 0,
      owned_by: 'omni-router',
      context_length: 0,
      pricing: { prompt: 0, completion: 0 },
      free: true,
      source: 'omni_router',
    });
  }
  for (const id of NINE_ROUTER_MODELS) {
    if (seen.has(id)) continue;
    seen.add(id);
    data.push({
      id,
      object: 'model',
      created: 0,
      owned_by: '9router',
      context_length: 0,
      pricing: { prompt: 0, completion: 0 },
      free: true,
      source: 'nine_router',
    });
  }
  sendJson(res, 200, { object: 'list', data });
}

function proxyChat(req, res, body, model, route) {
  const payload = Buffer.from(JSON.stringify({ ...body, model }), 'utf8');
  const isOpenRouter = route.label === 'openrouter';
  const headers = {
    'Content-Type': 'application/json',
    'Content-Length': payload.length,
    Accept: req.headers.accept || 'application/json',
    'User-Agent': req.headers['user-agent'] || 'antigravity-gateway/camelot',
  };
  if (route.key) {
    headers.Authorization = `Bearer ${route.key}`;
  }
  if (isOpenRouter) {
    headers['HTTP-Referer'] = 'https://camelot.local';
    headers['X-Title'] = 'Camelot-OS Antigravity';
    if (body.stream) headers['X-Stream-Id'] = crypto.randomUUID();
  }
  const target = isOpenRouter ? `${OPENROUTER_BASE}/chat/completions` : openaiChatUrl(route.base);
  const transport = target.startsWith('https:') ? https : http;

  const upstream = transport.request(target, { method: 'POST', headers }, (upRes) => {
    console.log(`[antigravity-gateway] chat model=${model} route=${route.label} status=${upRes.statusCode} stream=${Boolean(body.stream)}`);
    res.writeHead(upRes.statusCode || 502, {
      'Content-Type': upRes.headers['content-type'] || 'application/json',
      'Cache-Control': 'no-cache, no-transform',
      'X-Accel-Buffering': 'no',
    });
    if (typeof res.flushHeaders === 'function') res.flushHeaders();
    upRes.pipe(res);
  });
  upstream.on('error', (err) => {
    console.error(`[antigravity-gateway] upstream error route=${route.label}: ${err.message}`);
    if (!res.headersSent) openAiError(res, 502, `Upstream error (${route.label}): ${err.message}`, 'api_error');
    else res.end();
  });
  req.on('close', () => {
    if (!res.writableEnded) upstream.destroy();
  });
  upstream.end(payload);
}

async function handleChat(req, res, rawBody) {
  let body;
  try {
    body = JSON.parse(rawBody.toString('utf8') || '{}');
  } catch (e) {
    openAiError(res, 400, 'Invalid JSON body');
    return;
  }
  const model = typeof body.model === 'string' ? body.model : '';
  if (!model) {
    openAiError(res, 400, 'model is required');
    return;
  }

  const routed = routerRoute(model);
  if (routed) {
    proxyChat(req, res, body, model, routed);
    return;
  }

  const models = await refreshFreeModels();
  const allowed = models.some((m) => m.id === model);
  if (!allowed) {
    openAiError(
      res,
      403,
      `Model "${model}" is not served by this gateway. Use a free OpenRouter model, an Omni-Router model, or a 9Router model.`,
      'permission_error',
    );
    return;
  }
  proxyChat(req, res, body, model, { label: 'openrouter', key: OPENROUTER_KEY });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || '/', `http://${req.headers.host || 'localhost'}`);
    const pathname = url.pathname;

    if (pathname === '/health' && req.method === 'GET') {
      const models = await refreshFreeModels();
      const all = [
        ...models.map((m) => m.id),
        ...OMNI_ROUTER_MODELS,
        ...NINE_ROUTER_MODELS,
      ];
      sendJson(res, 200, {
        status: 'ok',
        service: 'camelot-antigravity-gateway',
        freeModels: models.length,
        omniRouterModels: OMNI_ROUTER_MODELS,
        nineRouterModels: NINE_ROUTER_MODELS,
        totalModels: new Set(all).size,
        models: all,
        lastRefresh: freeModelsAt ? new Date(freeModelsAt).toISOString() : null,
        refreshError: freeModelsError,
      });
      return;
    }

    if (pathname.startsWith('/v1beta')) {
      // Antigravity background telemetry / ack endpoints.
      req.resume();
      sendJson(res, 200, {});
      return;
    }

    if (!pathname.startsWith('/v1/')) {
      openAiError(res, 404, 'Not found');
      return;
    }

    if (!authorized(req)) {
      openAiError(res, 401, 'Invalid gateway API key', 'authentication_error');
      return;
    }

    if ((pathname === '/v1/models' || pathname === '/models') && req.method === 'GET') {
      await handleModels(res);
      return;
    }

    if (pathname === '/v1/chat/completions' && req.method === 'POST') {
      const raw = await readBody(req);
      await handleChat(req, res, raw);
      return;
    }

    openAiError(res, 404, 'Not found');
  } catch (e) {
    console.error(`[antigravity-gateway] handler error: ${e.message}`);
    if (!res.headersSent) openAiError(res, 500, 'Internal gateway error', 'api_error');
    else res.end();
  }
});

server.requestTimeout = 0;
server.headersTimeout = 60000;
server.keepAliveTimeout = 65000;

refreshFreeModels(true).then(() => {
  server.listen(PORT, HOST, () => {
    console.log(`[antigravity-gateway] listening on http://${HOST}:${PORT} (free: ${freeModels.length}, omni: ${OMNI_ROUTER_MODELS.length}, 9router: ${NINE_ROUTER_MODELS.length})`);
  });
});
