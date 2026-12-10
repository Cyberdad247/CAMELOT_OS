// SPDX-License-Identifier: MIT
// Excalibur Full Bifrost Bridge Integration (Local Go Sidecar :8011 + VPS Hub :3001 + Morgana :8001 + CLIProxy :8080 + Zig CoS Scrubber)
import { execFile } from 'child_process';
import fs from 'fs';
import http from 'http';
import https from 'https';
import path from 'path';
import express from 'express';

export interface BifrostLegStatus {
  name: string;
  url: string;
  reachable: boolean;
  http_status: number;
  rtt_ms: number | null;
}

const BIFROST_LOCAL_SIDECAR = process.env.BIFROST_SIDECAR_URL || 'http://127.0.0.1:8011';
const BIFROST_VPS_GATEWAY = process.env.BIFROST_VPS_URL || 'http://100.110.180.18:3001';
const MORGANA_BRIDGE_URL = process.env.MORGANA_BRIDGE_URL || 'http://127.0.0.1:8001';
const CLIPROXY_URL = process.env.CLIPROXY_URL || 'http://127.0.0.1:8080';
const HARU_VOICE_URL = process.env.HARU_VOICE_URL || 'http://127.0.0.1:8998';
const STRATA_API_URL = process.env.STRATA_API_URL || 'http://127.0.0.1:8085';
const OMNIVOICE_ROUTER_URL = process.env.OMNIVOICE_ROUTER_URL || 'http://127.0.0.1:3002';
const NINE_ROUTER_URL = process.env.NINE_ROUTER_URL || 'http://127.0.0.1:20128';
const BITROUTER_URL = process.env.BITROUTER_URL || 'http://127.0.0.1:8787';
const VLLM_BASE_URL = process.env.VLLM_BASE_URL || 'http://127.0.0.1:8000';
const ATLAS_INFERENCE_URL = process.env.ATLAS_INFERENCE_URL || 'http://127.0.0.1:8090';
const SIR_SONUS_PORT = Number(process.env.SIR_SONUS_PORT || 7680);
const HERMES_AGENT_URL = process.env.HERMES_AGENT_URL || 'http://100.110.180.18:8642';

// Agent-Native Assimilation E5: Context X-Ray Cumulative Token Telemetry
const xrayStats = {
  dispatches: 0,
  raw_bytes_total: 0,
  saved_bytes_total: 0,
  last_engine: 'nullclaw-zig',
  last_reduction_pct: 0,
};

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function probeHttp(name: string, urlStr: string, timeoutMs = 1500): Promise<BifrostLegStatus> {
  return new Promise((resolve) => {
    const start = Date.now();
    try {
      const client = urlStr.startsWith('https://') ? https : http;
      const req = client.get(urlStr, { timeout: timeoutMs }, (res) => {
        res.resume();
        const code = res.statusCode || 0;
        resolve({
          name,
          url: urlStr,
          reachable: code === 200 || code === 401,
          http_status: code,
          rtt_ms: Date.now() - start,
        });
      });
      req.on('timeout', () => {
        req.destroy();
        resolve({ name, url: urlStr, reachable: false, http_status: 0, rtt_ms: null });
      });
      req.on('error', () => {
        resolve({ name, url: urlStr, reachable: false, http_status: 0, rtt_ms: null });
      });
    } catch {
      resolve({ name, url: urlStr, reachable: false, http_status: 0, rtt_ms: null });
    }
  });
}

function scrubWithNullclaw(
  prompt: string,
): Promise<{ symbolect: string; reduction_pct: number; engine: string }> {
  return new Promise((resolve) => {
    const repoRoot = path.resolve(process.cwd(), '..', '..');
    const exe = path.join(
      repoRoot,
      'bin',
      process.platform === 'win32' ? 'nullclaw.exe' : 'nullclaw',
    );
    if (!fs.existsSync(exe)) {
      resolve({
        symbolect: `|🧠⊗(⚡💬)⟩ ⟨Omega:${prompt.slice(0, 48).replace(/\s+/g, '|')}⟩`,
        reduction_pct: 0,
        engine: 'js-fallback',
      });
      return;
    }
    execFile(exe, ['--json', prompt], { timeout: 3000 }, (err, stdout) => {
      if (err || !stdout) {
        resolve({
          symbolect: `|🧠⊗(⚡💬)⟩ ⟨Omega:${prompt.slice(0, 48).replace(/\s+/g, '|')}⟩`,
          reduction_pct: 0,
          engine: 'js-fallback',
        });
        return;
      }
      try {
        const parsed = JSON.parse(stdout.trim());
        resolve({
          symbolect: String(parsed.symbolect || ''),
          reduction_pct: Number(parsed.reduction_pct || 0),
          engine: String(parsed.engine || 'nullclaw-zig'),
        });
      } catch {
        resolve({
          symbolect: `|🧠⊗(⚡💬)⟩ ⟨Omega:${prompt.slice(0, 48).replace(/\s+/g, '|')}⟩`,
          reduction_pct: 0,
          engine: 'js-fallback',
        });
      }
    });
  });
}

export async function getBifrostStatus() {
  const [
    localSidecar,
    vpsGateway,
    morgana,
    cliproxy,
    haruVoice,
    strataMoe,
    omniRouter,
    nineRouter,
    bitRouter,
    vllmInference,
    atlasInference,
    hermesAgent,
  ] = await Promise.all([
    probeHttp('Bifrost Go Sidecar (:8011)', `${BIFROST_LOCAL_SIDECAR}/health`),
    probeHttp('KVM563 Bifrost Gateway (:3001)', `${BIFROST_VPS_GATEWAY}/health`),
    probeHttp('Morgana Bridge (:8001)', `${MORGANA_BRIDGE_URL}/health`),
    probeHttp('CLIProxyAPI (:8080)', `${CLIPROXY_URL}/v1/models`),
    probeHttp('HARU-4B Full-Duplex Voice (:8998)', `${HARU_VOICE_URL}/`),
    probeHttp('Strata Local MoE LLM (:8085)', `${STRATA_API_URL}/v1/models`),
    probeHttp('Omni-Router (:3002)', `${OMNIVOICE_ROUTER_URL}/omni_backends`),
    probeHttp('9Router SSE/RTK (:20128)', `${NINE_ROUTER_URL}/health`),
    probeHttp('BitRouter Policy Mesh (:8787)', `${BITROUTER_URL}/health`),
    probeHttp('vLLM Sovereign Inference (:8000)', `${VLLM_BASE_URL}/v1/models`),
    probeHttp('Atlas Inference (:8090)', `${ATLAS_INFERENCE_URL}/v1/models`),
    probeHttp('Hermes Agent (:8642)', `${HERMES_AGENT_URL}/v1/models`),
  ]);

  const legs = [
    localSidecar,
    vpsGateway,
    morgana,
    cliproxy,
    haruVoice,
    strataMoe,
    omniRouter,
    nineRouter,
    bitRouter,
    vllmInference,
    atlasInference,
    hermesAgent,
  ];
  const upCount = legs.filter((l) => l.reachable).length;
  const activeRoute = localSidecar.reachable
    ? 'LOCAL_GO_SIDECAR_8011'
    : vpsGateway.reachable
      ? 'VPS_HUB_GATEWAY_3001'
      : 'OFFLINE_ISLAND_MODE';
  const voiceRoute = haruVoice.reachable
    ? 'HARU_4B_FULL_DUPLEX_8998'
    : `SIR_SONUS_FALLBACK_${SIR_SONUS_PORT}`;
  const llmRoute = strataMoe.reachable
    ? 'STRATA_LOCAL_MOE_8085'
    : vllmInference.reachable
      ? 'VLLM_SOVEREIGN_8000'
      : atlasInference.reachable
        ? 'ATLAS_INFERENCE_8090'
        : cliproxy.reachable
          ? 'CLIPROXY_8080'
          : 'OFFLINE_ISLAND_MODE';

  return {
    ok: upCount > 0,
    status:
      upCount === legs.length ? 'ALL_LEGS_ONLINE' : upCount > 0 ? 'PARTIAL_ONLINE' : 'OFFLINE',
    up_count: upCount,
    total_legs: legs.length,
    active_route: activeRoute,
    voice_route: voiceRoute,
    llm_route: llmRoute,
    omni_router_live: omniRouter.reachable,
    router_fabric: {
      nine_router_live: nineRouter.reachable,
      bitrouter_live: bitRouter.reachable,
      vllm_live: vllmInference.reachable,
      atlas_live: atlasInference.reachable,
    },
    co_governors: ['HERMES_PRIME', 'SIR_HEIMDALL', 'SIR_SONUS', 'SIR_GHOST'],
    legs,
    checked_utc: new Date().toISOString(),
  };
}

export const bifrostBridgeRouter = express.Router();
bifrostBridgeRouter.use(express.urlencoded({ extended: false }));

bifrostBridgeRouter.get('/status', async (_req, res) => {
  const st = await getBifrostStatus();
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(st);
});

bifrostBridgeRouter.get('/voice', async (req, res) => {
  const haru = await probeHttp('HARU-4B Full-Duplex Voice (:8998)', `${HARU_VOICE_URL}/`);
  const data = {
    ok: true,
    model: 'higurashi-ai/Haru-4B',
    quantized_recommended_cybertronia: 'sakasegawa/Haru-4B-GGUF',
    architecture: 'Qwen3.5-4B + MeanFlow + VibeVoice (Full-Duplex Speech-to-Speech)',
    governor: 'SIR_SONUS',
    haru_endpoint: HARU_VOICE_URL,
    haru_live: haru.reachable,
    rtt_ms: haru.rtt_ms,
    active_voice_route: haru.reachable
      ? 'HARU_4B_FULL_DUPLEX_8998'
      : `SIR_SONUS_MULTIVOICE_${SIR_SONUS_PORT}`,
    source_video: 'https://youtu.be/rOOG2O3GrpE',
    global_law_3_note:
      'Cybertronia RTX 2050 (7.9 GB VRAM) uses GGUF/quantized offload; BF16 (10.5 GB) requires >=12 GB VRAM or Apple MLX.',
  };
  res.setHeader('Cache-Control', 'no-store');
  if (req.headers['hx-request'] || req.query.format === 'html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const cls = haru.reachable ? 'ok' : 'warn';
    const label = haru.reachable ? `LIVE (${haru.rtt_ms}ms)` : 'STANDBY (GGUF Ready)';
    res
      .status(200)
      .send(
        `<div class="tier-row"><span class="dot ${cls}"></span><div><strong>HARU-4B Full-Duplex Voice (SIR_SONUS)</strong><div class="dim">${esc(data.architecture)} · Route: ${esc(data.active_voice_route)}</div></div><span class="tier-state ${cls}">${label}</span></div>`,
      );
    return;
  }
  res.status(200).json(data);
});

bifrostBridgeRouter.get('/strata', async (req, res) => {
  const strata = await probeHttp('Strata Local MoE LLM (:8085)', `${STRATA_API_URL}/v1/models`);
  const data = {
    ok: true,
    engine: 'Strata Local MoE (SSD Lookup + Tiered VRAM/RAM)',
    repo: 'https://github.com/Decentralised-AI/Strata',
    recommended_cybertronia_model: 'strata-engine/Qwen4-35B-A3B-Strata',
    models: ['Qwen3.8-Flash-Next', 'DeepSeek-V4.1-Flash', 'Qwen4-35B-A3B-Strata'],
    governor: 'SIR_GHOST',
    strata_endpoint: STRATA_API_URL,
    strata_live: strata.reachable,
    rtt_ms: strata.rtt_ms,
    active_llm_route: strata.reachable ? 'STRATA_LOCAL_MOE_8085' : 'CLIPROXY_8080',
    source_video: 'https://youtu.be/VK7yZDnQQpQ',
    sir_ghost_airgap_ready: true,
  };
  res.setHeader('Cache-Control', 'no-store');
  if (req.headers['hx-request'] || req.query.format === 'html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const cls = strata.reachable ? 'ok' : 'warn';
    const label = strata.reachable ? `LIVE (${strata.rtt_ms}ms)` : 'STANDBY (SSD-Tiered Ready)';
    res
      .status(200)
      .send(
        `<div class="tier-row"><span class="dot ${cls}"></span><div><strong>Strata Local MoE LLM (SIR_GHOST)</strong><div class="dim">${esc(data.recommended_cybertronia_model)} · Route: ${esc(data.active_llm_route)}</div></div><span class="tier-state ${cls}">${label}</span></div>`,
      );
    return;
  }
  res.status(200).json(data);
});

bifrostBridgeRouter.get('/omni', async (req, res) => {
  const st = await getBifrostStatus();
  const summary = {
    ok: st.ok,
    bridge: 'FULL_BIFROST_11_LEG_OMNI',
    up_count: st.up_count,
    total_legs: st.total_legs,
    active_route: st.active_route,
    voice_route: st.voice_route,
    llm_route: st.llm_route,
    omni_router_live: st.omni_router_live,
    router_fabric: st.router_fabric,
    co_governors: st.co_governors,
    legs: st.legs,
    checked_utc: st.checked_utc,
  };
  res.setHeader('Cache-Control', 'no-store');
  if (req.headers['hx-request'] || req.query.format === 'html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res
      .status(200)
      .send(
        `<div class="dim">Full Bifrost Omni Matrix: <strong class="ok">${st.up_count}/${st.total_legs} legs</strong> · Core: <strong class="gold">${esc(st.active_route)}</strong> · Voice: <strong>${esc(st.voice_route)}</strong> · LLM: <strong>${esc(st.llm_route)}</strong></div>`,
      );
    return;
  }
  res.status(200).json(summary);
});

bifrostBridgeRouter.get('/inference', async (req, res) => {
  const st = await getBifrostStatus();
  const data = {
    ok: true,
    active_llm_route: st.llm_route,
    router_fabric: st.router_fabric,
    engines: {
      nine_router: {
        url: NINE_ROUTER_URL,
        module: 'control_plane/dispatch/nine_router_engine.py',
        live: st.router_fabric.nine_router_live,
      },
      bitrouter: {
        url: BITROUTER_URL,
        module: '02_FORGE/kinetic/vizio-router/src/router/policy.ts',
        live: st.router_fabric.bitrouter_live,
      },
      vllm: {
        url: VLLM_BASE_URL,
        module: 'control_plane/dispatch/sovereign_inference.py (VLLMBackend)',
        live: st.router_fabric.vllm_live,
      },
      atlas_inference: {
        url: ATLAS_INFERENCE_URL,
        module: '04_KINETIC/nullclaw/src/integrations.zig (Atlas Cloud)',
        live: st.router_fabric.atlas_live,
      },
      strata_moe: { url: STRATA_API_URL, module: 'control_plane/infra/strata_omni_bridge.py' },
    },
    checked_utc: st.checked_utc,
  };
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(data);
});

bifrostBridgeRouter.get('/routers', async (req, res) => {
  const st = await getBifrostStatus();
  const repoRoot = path.resolve(process.cwd(), '..', '..');
  const matrixPath = path.join(repoRoot, '03_VAULT', 'runtime_state', 'bifrost_router_matrix.json');
  let matrix: Record<string, unknown> = {
    contract_version: 'v11.0-BIFROST-UNIFIED',
    failover_chains: {
      core: ['LOCAL_GO_SIDECAR_8011', 'VPS_HUB_GATEWAY_3001', 'OFFLINE_ISLAND_MODE'],
      llm: [
        'STRATA_LOCAL_MOE_8085',
        'VLLM_SOVEREIGN_8000',
        'ATLAS_INFERENCE_8090',
        'CLIPROXY_8080',
        'OFFLINE_ISLAND_MODE',
      ],
      voice: [
        'HARU_4B_FULL_DUPLEX_8998',
        `SIR_SONUS_FALLBACK_${SIR_SONUS_PORT}`,
        'OMNIVOICE_VAD_3002',
      ],
    },
    routers: [],
  };
  try {
    if (fs.existsSync(matrixPath)) {
      matrix = JSON.parse(fs.readFileSync(matrixPath, 'utf-8')) as Record<string, unknown>;
    }
  } catch {
    // keep default matrix fallback
  }

  const payload = {
    ok: true,
    contract_version: String(matrix.contract_version || 'v11.0-BIFROST-UNIFIED'),
    surface: 'EXCALIBUR_CMD_3010',
    co_governors: matrix.co_governors || [
      'SIR_HELIOS',
      'SIR_HEIMDALL',
      'HERMES_PRIME',
      'SIR_SONUS',
      'SIR_GHOST',
    ],
    active_routes: {
      core: st.active_route,
      llm: st.llm_route,
      voice: st.voice_route,
    },
    failover_chains: matrix.failover_chains,
    routers: matrix.routers,
    up_count: st.up_count,
    total_legs: st.total_legs,
    legs: st.legs,
    checked_utc: st.checked_utc,
  };
  res.setHeader('Cache-Control', 'no-store');
  if (req.headers['hx-request'] || req.query.format === 'html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res
      .status(200)
      .send(
        `<div class="dim">Bifrost Unified Router Contract <strong class="gold">${esc(payload.contract_version)}</strong> · Surface: <strong>${esc(payload.surface)}</strong> · Legs: <strong class="ok">${st.up_count}/${st.total_legs}</strong> · LLM: <strong>${esc(st.llm_route)}</strong> · Voice: <strong>${esc(st.voice_route)}</strong></div>`,
      );
    return;
  }
  res.status(200).json(payload);
});

bifrostBridgeRouter.get('/panel', async (_req, res) => {
  const st = await getBifrostStatus();
  const rows = st.legs
    .map((l) => {
      const cls = l.reachable ? 'ok' : 'warn';
      const detail = l.reachable ? `HTTP ${l.http_status} · ${l.rtt_ms}ms` : 'UNREACHABLE';
      return `
      <div class="tier-row">
        <span class="dot ${cls}"></span>
        <div>
          <strong>${esc(l.name)}</strong>
          <div class="dim">${esc(l.url)}</div>
        </div>
        <span class="tier-state ${cls}">${detail}</span>
      </div>`;
    })
    .join('');

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(`
<div class="dim" style="margin-bottom:8px">Bifrost Bridge: <strong class="ok">${st.up_count}/${st.total_legs} legs LIVE</strong> · Route: <strong class="gold">${esc(st.active_route)}</strong> · Co-Governors: HERMES_PRIME &amp; SIR_HEIMDALL</div>
<div class="tier-list">${rows}</div>
`);
});

bifrostBridgeRouter.get('/xray', (req, res) => {
  const avgPct =
    xrayStats.raw_bytes_total > 0
      ? Math.round((xrayStats.saved_bytes_total * 100) / xrayStats.raw_bytes_total)
      : 0;
  const estTokensSaved = Math.round(xrayStats.saved_bytes_total / 4);
  const data = {
    ok: true,
    ...xrayStats,
    avg_reduction_pct: avgPct,
    est_tokens_saved: estTokensSaved,
  };
  if (req.headers['hx-request'] || req.query.format === 'html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res
      .status(200)
      .send(
        `<div class="dim">Context X-Ray (${esc(xrayStats.last_engine)}): <strong class="gold">${xrayStats.dispatches} dispatches</strong> · <strong class="ok">-${avgPct}% avg bytes</strong> (~${estTokensSaved} tokens saved)</div>`,
      );
    return;
  }
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json(data);
});

bifrostBridgeRouter.post('/dispatch', async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const prompt = String(body.prompt || body.task || '//STATUS').trim();
  const [st, scrubbed] = await Promise.all([getBifrostStatus(), scrubWithNullclaw(prompt)]);

  const rawBytes = Buffer.byteLength(prompt, 'utf-8');
  const savedBytes = Math.round((rawBytes * scrubbed.reduction_pct) / 100);
  xrayStats.dispatches += 1;
  xrayStats.raw_bytes_total += rawBytes;
  xrayStats.saved_bytes_total += savedBytes;
  xrayStats.last_engine = scrubbed.engine;
  xrayStats.last_reduction_pct = scrubbed.reduction_pct;

  const payload = {
    ok: st.ok,
    route: st.active_route,
    engine: scrubbed.engine,
    token_reduction_pct: scrubbed.reduction_pct,
    symbolect: scrubbed.symbolect,
    legs_up: `${st.up_count}/${st.total_legs}`,
    timestamp_utc: new Date().toISOString(),
  };

  const wantsHtmx = Boolean(req.headers['hx-request']) || req.query.format === 'html';
  res.setHeader('Cache-Control', 'no-store');
  if (!wantsHtmx) {
    res.status(200).json(payload);
    return;
  }

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(`
<article class="rune-card">
  <div class="rune-card-head">
    <span class="badge gold">BIFROST BRIDGE</span>
    <span class="badge ok">${esc(payload.route)}</span>
    <span class="badge">${esc(payload.engine)} (-${payload.token_reduction_pct}% bytes)</span>
  </div>
  <code class="symbolect">${esc(payload.symbolect)}</code>
  <div class="dim">Legs Live: ${esc(payload.legs_up)} · Dispatched ${esc(payload.timestamp_utc)}</div>
</article>
`);
});
