// SPDX-License-Identifier: MIT
// Allowlisted rune dispatch. The Excalibur bundle deploys without the Python
// control plane, so allowlisted runes execute locally against this node's real
// state. Set RUNIC_ROUTER_URL to delegate to an external adapter implementing:
//   POST { rune: "//STATUS", task: "..." } -> { ok, rune, status, response }
// A configured-but-unreachable adapter is an ERROR; we never silently fall back.
import { buildHermesCohort, buildHermesIdentity } from './hermesKnight';

export const ALLOWED_RUNES = new Set(['//STATUS', '//HERMES']);

export type RuneDispatchStatus = 'LIVE' | 'ERROR';
export type RuneDispatchSource = 'LOCAL' | 'REMOTE';

export interface RuneDispatchResult {
  ok: boolean;
  rune: string;
  status: RuneDispatchStatus;
  source?: RuneDispatchSource;
  response?: unknown;
  error?: string;
}

export interface RuneDispatchOptions {
  url?: string;
  timeoutMs?: number;
  fetchImpl?: typeof fetch;
  /** Force local execution (the HTTP adapter uses this to avoid self-recursion). */
  local?: boolean;
}

export function isAllowedRune(rune: string): boolean {
  return ALLOWED_RUNES.has(rune.toUpperCase());
}

function localStatus(task: string) {
  const cohort = buildHermesCohort();
  const mem = process.memoryUsage();
  return {
    ok: true,
    rune: '//STATUS',
    executed: 'LOCAL',
    task: task || 'status',
    node: {
      pid: process.pid,
      uptime_s: Math.round(process.uptime()),
      node_version: process.version,
      rss_mb: Math.round(mem.rss / 1048576),
      heap_used_mb: Math.round(mem.heapUsed / 1048576),
      ram_cap_mb: 4096,
    },
    hermes: {
      knight: cohort.knight,
      sync_status: cohort.sync_status,
      live_nodes: cohort.live_nodes,
      total_nodes: cohort.total_nodes,
      evolution_generation: cohort.evolution_generation,
      outbox_pending: cohort.outbox_pending,
    },
    checked_at: new Date().toISOString(),
  };
}

function localHermes(task: string) {
  const identity = buildHermesIdentity();
  const cohort = buildHermesCohort();
  return {
    ok: true,
    rune: '//HERMES',
    executed: 'LOCAL',
    task: task || 'status',
    identity: {
      knight_id: identity.knight_id,
      cloudbrain_uuid: identity.cloudbrain_uuid,
      rune: identity.rune,
      commander_role: identity.commander_role,
      runtime: identity.runtime,
    },
    cohort: {
      sync_status: cohort.sync_status,
      live_nodes: cohort.live_nodes,
      total_nodes: cohort.total_nodes,
      evolution_generation: cohort.evolution_generation,
      outbox_pending: cohort.outbox_pending,
      commander: cohort.commander,
    },
    checked_at: new Date().toISOString(),
  };
}

function executeLocal(key: string, task: string): unknown {
  return key === '//HERMES' ? localHermes(task) : localStatus(task);
}

export async function dispatchRune(
  rune: string,
  task = '',
  options: RuneDispatchOptions = {},
): Promise<RuneDispatchResult> {
  const key = rune.trim().toUpperCase();
  if (!isAllowedRune(key)) {
    return { ok: false, rune: key, status: 'ERROR', error: 'RUNE_NOT_ALLOWLISTED' };
  }

  const url = options.local ? undefined : (options.url ?? process.env.RUNIC_ROUTER_URL);
  if (!url) {
    return {
      ok: true,
      rune: key,
      status: 'LIVE',
      source: 'LOCAL',
      response: executeLocal(key, task.trim()),
    };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), options.timeoutMs ?? 5000);
  try {
    const resp = await (options.fetchImpl ?? fetch)(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rune: key, task: task.trim() }),
      signal: controller.signal,
    });
    const text = await resp.text();
    let parsed: unknown = text;
    try {
      parsed = JSON.parse(text);
    } catch {
      // Plain-text handlers are allowed.
    }
    if (!resp.ok) {
      return {
        ok: false,
        rune: key,
        status: 'ERROR',
        source: 'REMOTE',
        error: `HTTP ${resp.status}`,
        response: parsed,
      };
    }
    return { ok: true, rune: key, status: 'LIVE', source: 'REMOTE', response: parsed };
  } catch (err) {
    return { ok: false, rune: key, status: 'ERROR', source: 'REMOTE', error: String(err) };
  } finally {
    clearTimeout(timer);
  }
}
