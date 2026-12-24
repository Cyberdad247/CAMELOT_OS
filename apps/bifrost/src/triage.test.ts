// SPDX-License-Identifier: MIT

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { type TcpProbeFn, runEcosystemTriage } from './triage';

const tempDirs: string[] = [];

function makeTempRepo(linkState?: Record<string, unknown>): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bifrost-triage-'));
  tempDirs.push(dir);
  if (linkState) {
    const runtimeDir = path.join(dir, '03_VAULT', 'runtime_state');
    fs.mkdirSync(runtimeDir, { recursive: true });
    fs.writeFileSync(
      path.join(runtimeDir, 'vps_link_latest.json'),
      JSON.stringify(linkState),
      'utf8',
    );
  }
  return dir;
}

afterEach(() => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop();
    if (dir) fs.rmSync(dir, { recursive: true, force: true });
  }
});

describe('Ecosystem & VPS Hub Self-Triage', () => {
  it('returns ALL_GREEN when all local and VPS Hub endpoints are reachable', async () => {
    const repoRoot = makeTempRepo({
      mode: 'VPS_FOREFRONT',
      forefront_node: 'vps_hub_kvm563',
      local_fallback_engaged: false,
      tunnel: 'tailscale-wireguard',
      reachable: true,
    });

    const probeFn: TcpProbeFn = async () => ({ ok: true, latencyMs: 4 });
    const report = await runEcosystemTriage({
      repoRoot,
      probeFn,
      writeArtifact: true,
      emitHermes: false,
    });

    expect(report.status).toBe('ALL_GREEN');
    expect(report.summary.critical).toBe(0);
    expect(report.summary.warn).toBe(0);
    expect(report.actions).toHaveLength(0);
    expect(report.hitlRequired).toBe(false);
    expect(report.topology.mode).toBe('VPS_FOREFRONT');
    expect(report.resources.withinNodeCeiling).toBe(true);

    const artifact = path.join(
      repoRoot,
      '03_VAULT',
      'runtime_state',
      'ecosystem_triage_latest.json',
    );
    expect(fs.existsSync(artifact)).toBe(true);
  });

  it('returns DEGRADED when an optional local service is dark', async () => {
    const repoRoot = makeTempRepo({ mode: 'VPS_FOREFRONT' });
    const probeFn: TcpProbeFn = async (host, port) => {
      if (host === '127.0.0.1' && port === 18789) {
        return { ok: false, latencyMs: 800, error: 'ECONNREFUSED' };
      }
      return { ok: true, latencyMs: 3 };
    };

    const report = await runEcosystemTriage({
      repoRoot,
      probeFn,
      writeArtifact: false,
      emitHermes: false,
    });

    expect(report.status).toBe('DEGRADED');
    expect(report.summary.warn).toBe(1);
    expect(report.summary.critical).toBe(0);
    expect(report.actions).toEqual([
      expect.objectContaining({
        action: 'REMEDIATE_SERVICE',
        target: 'Clawdbot',
        command: 'camelot scripts start-gateway',
        autoExecutable: true,
      }),
    ]);
  });

  it('recommends ENGAGE_LOCAL_FALLBACK when VPS Hub is unreachable in VPS_FOREFRONT mode', async () => {
    const repoRoot = makeTempRepo({
      mode: 'VPS_FOREFRONT',
      forefront_node: 'vps_hub_kvm563',
      local_fallback_engaged: false,
    });

    const probeFn: TcpProbeFn = async (host) => {
      if (host === '100.110.180.18') {
        return { ok: false, latencyMs: 800, error: 'timeout' };
      }
      return { ok: true, latencyMs: 2 };
    };

    const report = await runEcosystemTriage({
      repoRoot,
      probeFn,
      writeArtifact: false,
      emitHermes: false,
    });

    expect(report.status).toBe('CRITICAL');
    expect(report.actions.some((a) => a.action === 'ENGAGE_LOCAL_FALLBACK')).toBe(true);
    expect(report.hitlRequired).toBe(false);
  });

  it('escalates HITL when multiple critical local services fail', async () => {
    const repoRoot = makeTempRepo({ mode: 'LOCAL_FOREFRONT', local_fallback_engaged: true });
    const probeFn: TcpProbeFn = async (_host, port) => {
      if (port === 8080 || port === 8001) {
        return { ok: false, latencyMs: 10, error: 'ECONNREFUSED' };
      }
      return { ok: true, latencyMs: 2 };
    };

    const report = await runEcosystemTriage({
      repoRoot,
      probeFn,
      writeArtifact: false,
      emitHermes: false,
    });

    expect(report.status).toBe('CRITICAL');
    expect(report.hitlRequired).toBe(true);
    expect(report.actions.some((a) => a.action === 'HITL_ESCALATION')).toBe(true);
    expect(report.actions.some((a) => a.action === 'RESTORE_VPS_FOREFRONT')).toBe(true);
  });
});
