// SPDX-License-Identifier: MIT

import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { publishHermes } from './hermes';

export type TriageSeverity = 'OK' | 'WARN' | 'CRITICAL';
export type TriageOverallStatus = 'ALL_GREEN' | 'DEGRADED' | 'CRITICAL';
export type TopologyMode = 'VPS_FOREFRONT' | 'LOCAL_FOREFRONT' | 'HYBRID_FEDERATED';

export interface ProbeTarget {
  key: string;
  scope: 'local' | 'vps_hub';
  host: string;
  port: number;
  critical: boolean;
  remediationHint?: string;
}

export interface TriageCheckResult {
  key: string;
  scope: 'local' | 'vps_hub' | 'resource';
  ok: boolean;
  severity: TriageSeverity;
  critical: boolean;
  latencyMs: number;
  detail: string;
  remediationHint?: string;
}

export interface VpsTopologySnapshot {
  mode: TopologyMode;
  forefrontNode: string;
  localFallbackEngaged: boolean;
  tunnel: string;
  recordedReachable: boolean | null;
}

export interface TriageAction {
  action:
    | 'ENGAGE_LOCAL_FALLBACK'
    | 'RESTORE_VPS_FOREFRONT'
    | 'TRIM_WORKING_SET'
    | 'REMEDIATE_SERVICE'
    | 'HITL_ESCALATION';
  target: string;
  reason: string;
  command?: string;
  autoExecutable: boolean;
}

export interface EcosystemTriageReport {
  timestamp: string;
  durationMs: number;
  status: TriageOverallStatus;
  topology: VpsTopologySnapshot;
  summary: {
    ok: number;
    warn: number;
    critical: number;
    total: number;
  };
  resources: {
    processRssMb: number;
    hostUsedMb: number;
    hostTotalMb: number;
    nodeCeilingMb: number;
    serverCeilingMb: number;
    withinNodeCeiling: boolean;
  };
  checks: TriageCheckResult[];
  actions: TriageAction[];
  hitlRequired: boolean;
  hermesPublished: boolean;
}

export type TcpProbeFn = (
  host: string,
  port: number,
  timeoutMs: number,
) => Promise<{ ok: boolean; latencyMs: number; error?: string }>;

export interface TriageOptions {
  repoRoot?: string;
  timeoutMs?: number;
  probeFn?: TcpProbeFn;
  writeArtifact?: boolean;
  emitHermes?: boolean;
}

const NODE_RAM_CEILING_MB = 4096;
const SERVER_RAM_CEILING_MB = 8192;
const TRIAGE_CHANNEL = 'triage.events';

export const LOCAL_ECOSYSTEM_TARGETS: readonly ProbeTarget[] = [
  {
    key: 'CLIProxyAPI',
    scope: 'local',
    host: '127.0.0.1',
    port: 8080,
    critical: true,
    remediationHint: 'Verify CLIProxyAPI on :8080',
  },
  {
    key: 'BifrostGateway',
    scope: 'local',
    host: '127.0.0.1',
    port: 3001,
    critical: true,
    remediationHint: 'make dev-up (Bifrost :3001)',
  },
  {
    key: 'MorganaBridge',
    scope: 'local',
    host: '127.0.0.1',
    port: 8001,
    critical: true,
    remediationHint: 'Restart Morgana Bridge on :8001',
  },
  {
    key: 'BifrostSidecar',
    scope: 'local',
    host: '127.0.0.1',
    port: 8011,
    critical: true,
    remediationHint: 'Restart Bifrost Go Sidecar on :8011',
  },
  {
    key: 'EdgePWA',
    scope: 'local',
    host: '127.0.0.1',
    port: 3000,
    critical: false,
    remediationHint: 'Start apps/pwa on :3000',
  },
  {
    key: 'ExcaliburCmd',
    scope: 'local',
    host: '127.0.0.1',
    port: 3010,
    critical: false,
    remediationHint: 'Check Excalibur Command Center on :3010',
  },
  {
    key: 'OmniVoice',
    scope: 'local',
    host: '127.0.0.1',
    port: 3002,
    critical: false,
    remediationHint: 'Check OmniVoice Router on :3002',
  },
  {
    key: 'KittenTTS',
    scope: 'local',
    host: '127.0.0.1',
    port: 8300,
    critical: false,
    remediationHint: 'Check Kitten TTS on :8300',
  },
  {
    key: 'SirOctavian',
    scope: 'local',
    host: '127.0.0.1',
    port: 8400,
    critical: false,
    remediationHint: 'Check Sir Octavian PTY sandbox on :8400',
  },
  {
    key: 'OpenCodex',
    scope: 'local',
    host: '127.0.0.1',
    port: 10100,
    critical: false,
    remediationHint: 'Check OpenCodex on :10100',
  },
  {
    key: 'OmniRoute',
    scope: 'local',
    host: '127.0.0.1',
    port: 20128,
    critical: false,
    remediationHint: 'Check OmniRoute on :20128',
  },
  {
    key: 'Clawdbot',
    scope: 'local',
    host: '127.0.0.1',
    port: 18789,
    critical: false,
    remediationHint: 'camelot scripts start-gateway',
  },
];

export const VPS_HUB_TARGETS: readonly ProbeTarget[] = [
  {
    key: 'VPS_Bifrost',
    scope: 'vps_hub',
    host: '100.110.180.18',
    port: 3001,
    critical: true,
    remediationHint: 'Verify Tailscale + Bifrost on vps_hub_kvm563 (:3001)',
  },
  {
    key: 'VPS_MeshBridge',
    scope: 'vps_hub',
    host: '100.110.180.18',
    port: 8095,
    critical: true,
    remediationHint: 'Check mesh bridge on 100.110.180.18:8095',
  },
  {
    key: 'VPS_HermesAPI',
    scope: 'vps_hub',
    host: '100.110.180.18',
    port: 8096,
    critical: false,
    remediationHint: 'Check Hermes Prime API on 100.110.180.18:8096',
  },
];

/** Default non-blocking TCP probe with strict timeout. */
export function probeTcpPort(
  host: string,
  port: number,
  timeoutMs = 800,
): Promise<{ ok: boolean; latencyMs: number; error?: string }> {
  const start = performance.now();
  return new Promise((resolve) => {
    const socket = new net.Socket();
    let settled = false;

    const finish = (ok: boolean, error?: string) => {
      if (settled) return;
      settled = true;
      socket.destroy();
      resolve({
        ok,
        latencyMs: Math.round(performance.now() - start),
        ...(error ? { error } : {}),
      });
    };

    socket.setTimeout(timeoutMs);
    socket.once('connect', () => finish(true));
    socket.once('timeout', () => finish(false, `timeout after ${timeoutMs}ms`));
    socket.once('error', (err) => finish(false, err.message));
    socket.connect(port, host);
  });
}

function readJsonSafe(filePath: string): Record<string, unknown> | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/** Reads VPS Hub topology & link state from 03_VAULT/runtime_state. */
export function readVpsTopology(repoRoot: string): VpsTopologySnapshot {
  const runtimeDir = path.join(repoRoot, '03_VAULT', 'runtime_state');
  const linkData = readJsonSafe(path.join(runtimeDir, 'vps_link_latest.json'));
  const toggleData = readJsonSafe(path.join(runtimeDir, 'vps_fabric_toggle_state.json'));

  const rawMode = String(
    linkData?.mode ?? toggleData?.active_mode ?? 'VPS_FOREFRONT',
  ) as TopologyMode;
  const mode: TopologyMode =
    rawMode === 'LOCAL_FOREFRONT' || rawMode === 'HYBRID_FEDERATED' ? rawMode : 'VPS_FOREFRONT';

  return {
    mode,
    forefrontNode: String(
      linkData?.forefront_node ?? toggleData?.forefront_node ?? 'vps_hub_kvm563',
    ),
    localFallbackEngaged: Boolean(
      linkData?.local_fallback_engaged ?? toggleData?.local_fallback_engaged ?? false,
    ),
    tunnel: String(linkData?.tunnel ?? 'unknown'),
    recordedReachable: typeof linkData?.reachable === 'boolean' ? linkData.reachable : null,
  };
}

function evaluateResourceCeiling(): {
  check: TriageCheckResult;
  resources: EcosystemTriageReport['resources'];
} {
  const processRssMb = Math.round(process.memoryUsage().rss / (1024 * 1024));
  const hostTotalMb = Math.round(os.totalmem() / (1024 * 1024));
  const hostFreeMb = Math.round(os.freemem() / (1024 * 1024));
  const hostUsedMb = Math.max(0, hostTotalMb - hostFreeMb);
  const withinNodeCeiling = processRssMb <= NODE_RAM_CEILING_MB;

  const check: TriageCheckResult = {
    key: 'ResourceCeiling',
    scope: 'resource',
    ok: withinNodeCeiling,
    severity: withinNodeCeiling ? 'OK' : 'CRITICAL',
    critical: true,
    latencyMs: 0,
    detail: `processRss=${processRssMb}MB hostUsed=${hostUsedMb}/${hostTotalMb}MB (nodeMax=${NODE_RAM_CEILING_MB}MB)`,
    ...(withinNodeCeiling
      ? {}
      : { remediationHint: 'Trim working set before 4096MB node ceiling' }),
  };

  return {
    check,
    resources: {
      processRssMb,
      hostUsedMb,
      hostTotalMb,
      nodeCeilingMb: NODE_RAM_CEILING_MB,
      serverCeilingMb: SERVER_RAM_CEILING_MB,
      withinNodeCeiling,
    },
  };
}

function buildTriageActions(
  checks: TriageCheckResult[],
  topology: VpsTopologySnapshot,
): { actions: TriageAction[]; hitlRequired: boolean } {
  const actions: TriageAction[] = [];
  let hitlRequired = false;

  const vpsCriticalDown = checks.some((c) => c.scope === 'vps_hub' && c.critical && !c.ok);
  const vpsAllCriticalUp = checks
    .filter((c) => c.scope === 'vps_hub' && c.critical)
    .every((c) => c.ok);

  if (vpsCriticalDown && topology.mode === 'VPS_FOREFRONT') {
    actions.push({
      action: 'ENGAGE_LOCAL_FALLBACK',
      target: topology.forefrontNode,
      reason: 'VPS Hub critical endpoints unreachable while in VPS_FOREFRONT mode',
      command: 'python -m control_plane.dispatch.vps_fabric_toggle --toggle LOCAL_FOREFRONT',
      autoExecutable: true,
    });
  } else if (vpsAllCriticalUp && topology.localFallbackEngaged) {
    actions.push({
      action: 'RESTORE_VPS_FOREFRONT',
      target: topology.forefrontNode,
      reason: 'VPS Hub critical endpoints recovered while local fallback is engaged',
      command: 'python -m control_plane.dispatch.vps_fabric_toggle --toggle VPS_FOREFRONT',
      autoExecutable: true,
    });
  }

  let localCriticalDownCount = 0;
  for (const c of checks) {
    if (c.ok) continue;
    if (c.scope === 'resource') {
      actions.push({
        action: 'TRIM_WORKING_SET',
        target: c.key,
        reason: c.detail,
        autoExecutable: true,
      });
      continue;
    }
    if (c.scope === 'local' && c.critical) {
      localCriticalDownCount++;
    }
    actions.push({
      action: 'REMEDIATE_SERVICE',
      target: c.key,
      reason: c.detail,
      ...(c.remediationHint ? { command: c.remediationHint } : {}),
      autoExecutable: !c.critical,
    });
  }

  if (localCriticalDownCount >= 2) {
    hitlRequired = true;
    actions.push({
      action: 'HITL_ESCALATION',
      target: 'local_ecosystem',
      reason: `${localCriticalDownCount} critical local services are unreachable`,
      autoExecutable: false,
    });
  }

  return { actions, hitlRequired };
}

function writeReportArtifact(repoRoot: string, report: EcosystemTriageReport): void {
  try {
    const outDir = path.join(repoRoot, '03_VAULT', 'runtime_state');
    fs.mkdirSync(outDir, { recursive: true });
    const outPath = path.join(outDir, 'ecosystem_triage_latest.json');
    const tmpPath = `${outPath}.tmp`;
    fs.writeFileSync(tmpPath, `${JSON.stringify(report, null, 2)}\n`, 'utf8');
    fs.renameSync(tmpPath, outPath);
  } catch {
    // Best-effort artifact write; never break request or CLI path.
  }
}

/**
 * Runs a full Ecosystem & VPS Hub self-triage pass across local services,
 * vps_hub_kvm563 Tailnet endpoints, and Global Law 3 RAM boundaries.
 */
export async function runEcosystemTriage(
  options: TriageOptions = {},
): Promise<EcosystemTriageReport> {
  const started = performance.now();
  const repoRoot = options.repoRoot ?? path.resolve(__dirname, '..', '..', '..');
  const timeoutMs = options.timeoutMs ?? 800;
  const probeFn = options.probeFn ?? probeTcpPort;

  const topology = readVpsTopology(repoRoot);
  const allTargets = [...LOCAL_ECOSYSTEM_TARGETS, ...VPS_HUB_TARGETS];

  const targetChecks = await Promise.all(
    allTargets.map(async (target): Promise<TriageCheckResult> => {
      const res = await probeFn(target.host, target.port, timeoutMs);
      const severity: TriageSeverity = res.ok ? 'OK' : target.critical ? 'CRITICAL' : 'WARN';
      return {
        key: target.key,
        scope: target.scope,
        ok: res.ok,
        severity,
        critical: target.critical,
        latencyMs: res.latencyMs,
        detail: res.ok
          ? `${target.host}:${target.port} reachable (${res.latencyMs}ms)`
          : `${target.host}:${target.port} unreachable (${res.error ?? 'closed'})`,
        ...(res.ok || !target.remediationHint ? {} : { remediationHint: target.remediationHint }),
      };
    }),
  );

  const { check: resourceCheck, resources } = evaluateResourceCeiling();
  const checks = [...targetChecks, resourceCheck];

  const okCount = checks.filter((c) => c.severity === 'OK').length;
  const warnCount = checks.filter((c) => c.severity === 'WARN').length;
  const criticalCount = checks.filter((c) => c.severity === 'CRITICAL').length;

  const status: TriageOverallStatus =
    criticalCount > 0 ? 'CRITICAL' : warnCount > 0 ? 'DEGRADED' : 'ALL_GREEN';

  const { actions, hitlRequired } = buildTriageActions(checks, topology);

  let hermesPublished = false;
  if (options.emitHermes !== false && status !== 'ALL_GREEN') {
    hermesPublished = publishHermes(TRIAGE_CHANNEL, {
      event: 'ecosystem_triage',
      status,
      criticalCount,
      warnCount,
      topologyMode: topology.mode,
      actions: actions.map((a) => `${a.action}:${a.target}`),
    });
  }

  const report: EcosystemTriageReport = {
    timestamp: new Date().toISOString(),
    durationMs: Math.round(performance.now() - started),
    status,
    topology,
    summary: {
      ok: okCount,
      warn: warnCount,
      critical: criticalCount,
      total: checks.length,
    },
    resources,
    checks,
    actions,
    hitlRequired,
    hermesPublished,
  };

  if (options.writeArtifact !== false) {
    writeReportArtifact(repoRoot, report);
  }

  return report;
}

const isDirectRun =
  typeof process !== 'undefined' &&
  Array.isArray(process.argv) &&
  process.argv.some((arg) => arg.endsWith('triage.ts') || arg.endsWith('triage.js'));

if (isDirectRun) {
  runEcosystemTriage()
    .then((report) => {
      console.log(JSON.stringify(report, null, 2));
      process.exit(report.status === 'CRITICAL' ? 1 : 0);
    })
    .catch((err) => {
      console.error('[triage] fatal error:', err);
      process.exit(2);
    });
}
