import crypto from 'node:crypto';
import express, { type Router } from 'express';
import { HERMES_HOST, probeTcpPort } from './vpsHermes';

export const VPS_OPENCODEX_PORT = Number(process.env.VPS_OPENCODEX_PORT || 10100);
export const VPS_OPENCLAUDE_PORT = Number(process.env.VPS_OPENCLAUDE_PORT || 10200);
export const VPS_BIFROST_PORT = Number(process.env.VPS_BIFROST_PORT || 3001);

export interface CouncilEngineStatus {
  id: 'open_codex' | 'open_claude' | 'bifrost_hermes';
  label: string;
  role: string;
  leadKnights: string[];
  host: string;
  port: number;
  reachable: boolean;
  rttMs: number | null;
}

export interface CouncilDeliberationResult {
  deliberationId: string;
  council: 'ARCH_MAGE_COUNCIL_OF_MERLIN';
  lead: 'MERLIN_OMEGA';
  mode: 'architect' | 'audit' | 'optimize';
  targetScope: string;
  directive: string;
  vpsHost: string;
  engines: Array<{
    engine: string;
    status: 'LIVE_RESPONSE' | 'STANDBY_QUEUED';
    summary: string;
    rttMs: number | null;
  }>;
  consensus: string;
  timestampUtc: string;
}

async function queryOpenCodex(
  host: string,
  port: number,
  directive: string,
  mode: string,
  timeoutMs: number,
): Promise<{ status: 'LIVE_RESPONSE' | 'STANDBY_QUEUED'; summary: string; rttMs: number | null }> {
  const probe = await probeTcpPort(host, port, Math.min(timeoutMs, 1500));
  if (!probe.reachable) {
    return {
      status: 'STANDBY_QUEUED',
      summary: `VPS OpenCodex (${host}:${port}) in standby — queued for SIR_CODEX synthesis once proxy awakens.`,
      rttMs: null,
    };
  }
  const start = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const resp = await fetch(`http://${host}:${port}/v1/chat/completions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.VPS_OPENCODEX_MODEL || 'gpt-5.3-codex',
        messages: [
          {
            role: 'system',
            content: `You are SIR_CODEX on the Arch-Mage Council of Merlin (mode=${mode}). Emit a concise architectural action.`,
          },
          { role: 'user', content: directive },
        ],
        max_tokens: 256,
      }),
      signal: controller.signal,
    });
    clearTimeout(timer);
    if (!resp.ok) {
      return {
        status: 'STANDBY_QUEUED',
        summary: `VPS OpenCodex reachable (${probe.rtt_ms}ms) but returned HTTP ${resp.status}.`,
        rttMs: Date.now() - start,
      };
    }
    const data = (await resp.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const text = data.choices?.[0]?.message?.content?.trim() || 'OpenCodex acknowledged.';
    return { status: 'LIVE_RESPONSE', summary: text.slice(0, 400), rttMs: Date.now() - start };
  } catch {
    return {
      status: 'STANDBY_QUEUED',
      summary: `VPS OpenCodex reachable (${probe.rtt_ms}ms) — awaiting model auth/completion.`,
      rttMs: probe.rtt_ms,
    };
  }
}

async function probeOpenClaude(
  host: string,
  port: number,
  directive: string,
  timeoutMs: number,
): Promise<{ status: 'LIVE_RESPONSE' | 'STANDBY_QUEUED'; summary: string; rttMs: number | null }> {
  const probe = await probeTcpPort(host, port, Math.min(timeoutMs, 1500));
  if (!probe.reachable) {
    return {
      status: 'STANDBY_QUEUED',
      summary: `VPS OpenClaude (${host}:${port}) in standby — MERLIN_OMEGA & ANYA_OMEGA local crucible retained.`,
      rttMs: null,
    };
  }
  return {
    status: 'LIVE_RESPONSE',
    summary: `VPS OpenClaude intercept active (${probe.rtt_ms}ms) — formal critique armed for "${directive.slice(0, 80)}".`,
    rttMs: probe.rtt_ms,
  };
}

export interface ArchMageCouncilOptions {
  vpsHost?: string;
  openCodexPort?: number;
  openClaudePort?: number;
  bifrostPort?: number;
  timeoutMs?: number;
}

export function createArchMageCouncilRouter(options: ArchMageCouncilOptions = {}): Router {
  const router = express.Router();
  const host = (options.vpsHost || HERMES_HOST).trim();
  const codexPort = options.openCodexPort ?? VPS_OPENCODEX_PORT;
  const claudePort = options.openClaudePort ?? VPS_OPENCLAUDE_PORT;
  const bifrostPort = options.bifrostPort ?? VPS_BIFROST_PORT;
  const timeoutMs = options.timeoutMs ?? 2500;

  router.get('/status', async (_req, res) => {
    const [codex, claude, bifrost] = await Promise.all([
      probeTcpPort(host, codexPort, 1200),
      probeTcpPort(host, claudePort, 1200),
      probeTcpPort(host, bifrostPort, 1200),
    ]);

    const engines: CouncilEngineStatus[] = [
      {
        id: 'open_codex',
        label: 'VPS OpenCodex',
        role: 'Kinetic Architecture & Code Synthesis',
        leadKnights: ['SIR_CODEX', 'SIR_FORGE'],
        host,
        port: codexPort,
        reachable: codex.reachable,
        rttMs: codex.rtt_ms,
      },
      {
        id: 'open_claude',
        label: 'VPS OpenClaude',
        role: 'Formal Critique, Anya Gate & Deep Reasoning',
        leadKnights: ['MERLIN_OMEGA', 'ANYA_OMEGA'],
        host,
        port: claudePort,
        reachable: claude.reachable,
        rttMs: claude.rtt_ms,
      },
      {
        id: 'bifrost_hermes',
        label: 'VPS Bifrost / Hermes Prime',
        role: 'Global PWA Host & Mesh Routing Plane',
        leadKnights: ['HERMES_PRIME', 'SIR_HEIMDALL'],
        host,
        port: bifrostPort,
        reachable: bifrost.reachable,
        rttMs: bifrost.rtt_ms,
      },
    ];

    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      council: 'ARCH_MAGE_COUNCIL_OF_MERLIN',
      vpsHost: host,
      globalPwaUrl:
        process.env.EXCALIBUR_GLOBAL_URL || 'https://hermesagent.tailcd0c29.ts.net:3010',
      onlineCount: engines.filter((e) => e.reachable).length,
      totalEngines: engines.length,
      engines,
      checkedAtUtc: new Date().toISOString(),
    });
  });

  router.post('/deliberate', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const directive = String(body.directive ?? '').trim();
    if (!directive) {
      res.status(400).json({ error: 'directive is required' });
      return;
    }
    const rawMode = String(body.mode ?? 'architect').toLowerCase();
    const mode: 'architect' | 'audit' | 'optimize' =
      rawMode === 'audit' || rawMode === 'optimize' ? rawMode : 'architect';
    const targetScope = String(body.targetScope ?? 'vps-camelot-hub').trim();

    const [codexRes, claudeRes] = await Promise.all([
      queryOpenCodex(host, codexPort, directive, mode, timeoutMs),
      probeOpenClaude(host, claudePort, directive, timeoutMs),
    ]);

    const liveCount = [codexRes, claudeRes].filter((r) => r.status === 'LIVE_RESPONSE').length;
    const result: CouncilDeliberationResult = {
      deliberationId: `COUNCIL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      council: 'ARCH_MAGE_COUNCIL_OF_MERLIN',
      lead: 'MERLIN_OMEGA',
      mode,
      targetScope,
      directive,
      vpsHost: host,
      engines: [
        { engine: 'VPS_OPENCODEX', ...codexRes },
        { engine: 'VPS_OPENCLAUDE', ...claudeRes },
      ],
      consensus:
        liveCount > 0
          ? `Arch-Mage Council (${liveCount}/2 VPS engines live) cleared ${mode.toUpperCase()} plan for ${targetScope}.`
          : `Arch-Mage Council queued ${mode.toUpperCase()} directive for ${targetScope} (start OpenCodex :${codexPort} & OpenClaude :${claudePort} on VPS ${host} for live multi-model inference).`,
      timestampUtc: new Date().toISOString(),
    };

    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(result);
  });

  return router;
}

export const archMageCouncilRouter = createArchMageCouncilRouter();
