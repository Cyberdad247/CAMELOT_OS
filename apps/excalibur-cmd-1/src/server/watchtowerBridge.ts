import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Router } from 'express';

export interface WatchtowerGateSummary {
  name: string;
  ok: boolean;
  leadKnight: string;
}

export interface WatchtowerSnapshot {
  status: 'STABLE_PASS' | 'DEGRADED_FAIL' | 'STALE_CRON' | 'MISSING';
  ok: boolean;
  cadence: string;
  ageHours: number | null;
  maxAgeHours: number;
  timestampUtc: string | null;
  gates: WatchtowerGateSummary[];
  degradedLeadKnights: string[];
  lukasNode: {
    verdict: string;
    knightsPosted: number;
    knightsTotal: number;
    archSha256: string | null;
    dirsDelta: number;
    filesDelta: number;
  } | null;
  sentinelWatchdog: {
    status: string;
    device: string;
    reachable: boolean;
    batteryLevel: number | null;
    timestampUtc: string | null;
  } | null;
  recentHeartbeats: Array<{
    source: string;
    status: string;
    timestampUtc: string;
  }>;
  checkedAtUtc: string;
}

const GATE_LEAD_KNIGHTS: Record<string, string> = {
  offline_bootstrap_bundle: 'LUKAS_OMEGA',
  pytest_regression_suite: 'SIR_CODEX',
  live_excalibur_hybrid_qr: 'SIR_HEIMDALL',
  hybrid_js_syntax: 'SIR_FORGE',
  live_vercel_prod: 'SIR_FORGE',
  static_architecture_guards: 'SIR_SENTINEL',
  cloudbrain_parity_and_spark_seal: 'LADY_MNEMOSYNE',
  native_pentad_and_lukas: 'MERLIN_OMEGA',
};

function detectRepoRoot(explicitRoot?: string): string {
  if (explicitRoot) return explicitRoot;
  if (process.env.CAMELOT_OS_HOME) return process.env.CAMELOT_OS_HOME;
  let cur = process.cwd();
  for (let i = 0; i < 6; i += 1) {
    if (
      fs.existsSync(path.join(cur, '03_VAULT')) &&
      fs.existsSync(path.join(cur, 'control_plane'))
    ) {
      return cur;
    }
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return process.cwd();
}

function readJsonSafe(filePath: string): Record<string, unknown> | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const raw = fs.readFileSync(filePath, 'utf-8');
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function readRecentHeartbeats(
  hbPath: string,
  limit = 5,
): Array<{ source: string; status: string; timestampUtc: string }> {
  try {
    if (!fs.existsSync(hbPath)) return [];
    const lines = fs
      .readFileSync(hbPath, 'utf-8')
      .split(/\r?\n/)
      .filter((l) => l.trim().length > 0);
    const tail = lines.slice(-limit).reverse();
    const out: Array<{ source: string; status: string; timestampUtc: string }> = [];
    for (const line of tail) {
      try {
        const obj = JSON.parse(line) as Record<string, unknown>;
        out.push({
          source: String(obj.source ?? 'watchtower'),
          status: String(obj.status ?? (obj.ok ? 'OK' : 'WARN')),
          timestampUtc: String(obj.timestamp_utc ?? obj.ts ?? ''),
        });
      } catch {
        // skip malformed line
      }
    }
    return out;
  } catch {
    return [];
  }
}

export function buildWatchtowerSnapshot(repoRoot?: string, maxAgeHours = 7.0): WatchtowerSnapshot {
  const root = detectRepoRoot(repoRoot);
  const rtDir = path.join(root, '03_VAULT', 'runtime_state');

  const stability = readJsonSafe(path.join(rtDir, 'continuous_stability_latest.json'));
  const lukas = readJsonSafe(path.join(rtDir, 'cybertronia_lukas_diagnostic_latest.json'));
  const sentinel = readJsonSafe(path.join(rtDir, 'mobile_sentinel_status.json'));
  const recentHeartbeats = readRecentHeartbeats(path.join(rtDir, 'harness_heartbeat.jsonl'), 5);

  const gates: WatchtowerGateSummary[] = [];
  const degradedSet = new Set<string>();
  let ageHours: number | null = null;
  let timestampUtc: string | null = null;
  let status: WatchtowerSnapshot['status'] = 'MISSING';
  let ok = false;

  if (stability) {
    timestampUtc = typeof stability.timestamp_utc === 'string' ? stability.timestamp_utc : null;
    if (timestampUtc) {
      const parsedMs = Date.parse(timestampUtc);
      if (!Number.isNaN(parsedMs)) {
        ageHours = Math.round(((Date.now() - parsedMs) / 3_600_000) * 1000) / 1000;
      }
    }

    const rawGates =
      stability.gates && typeof stability.gates === 'object'
        ? (stability.gates as Record<string, Record<string, unknown>>)
        : {};
    for (const [name, val] of Object.entries(rawGates)) {
      const gateOk = Boolean(val && val.ok);
      const leadKnight = GATE_LEAD_KNIGHTS[name] ?? 'MERLIN_OMEGA';
      gates.push({ name, ok: gateOk, leadKnight });
      if (!gateOk) {
        degradedSet.add(leadKnight);
      }
    }

    if (ageHours === null || ageHours > maxAgeHours) {
      status = 'STALE_CRON';
      ok = false;
      degradedSet.add('LUKAS_OMEGA');
    } else if (degradedSet.size > 0 || !stability.ok) {
      status = 'DEGRADED_FAIL';
      ok = false;
    } else {
      status = 'STABLE_PASS';
      ok = true;
    }
  } else {
    degradedSet.add('MERLIN_OMEGA');
    degradedSet.add('LUKAS_OMEGA');
  }

  let lukasNode: WatchtowerSnapshot['lukasNode'] = null;
  if (lukas) {
    const knights = (lukas.knights ?? {}) as Record<string, unknown>;
    const arch = (lukas.architecture ?? {}) as Record<string, unknown>;
    const comp = (lukas.comparison ?? {}) as Record<string, unknown>;
    lukasNode = {
      verdict: String(comp.verdict ?? 'UNKNOWN'),
      knightsPosted: Number(knights.posted_count ?? 0),
      knightsTotal: Number(knights.pantheon_total ?? 0),
      archSha256: typeof arch.architecture_sha256 === 'string' ? arch.architecture_sha256 : null,
      dirsDelta: Number(comp.total_dirs_delta ?? 0),
      filesDelta: Number(comp.total_files_delta ?? 0),
    };
  }

  let sentinelWatchdog: WatchtowerSnapshot['sentinelWatchdog'] = null;
  if (sentinel) {
    sentinelWatchdog = {
      status: String(sentinel.status ?? 'UNKNOWN'),
      device: String(sentinel.device ?? 'Samsung Galaxy S26 Ultra'),
      reachable: Boolean(sentinel.reachable),
      batteryLevel: typeof sentinel.battery_level === 'number' ? sentinel.battery_level : null,
      timestampUtc: typeof sentinel.timestamp_utc === 'string' ? sentinel.timestamp_utc : null,
    };
  }

  return {
    status,
    ok,
    cadence: 'quarterly_24h_6h',
    ageHours,
    maxAgeHours,
    timestampUtc,
    gates,
    degradedLeadKnights: Array.from(degradedSet).sort(),
    lukasNode,
    sentinelWatchdog,
    recentHeartbeats,
    checkedAtUtc: new Date().toISOString(),
  };
}

export function createWatchtowerBridgeRouter(explicitRoot?: string): Router {
  const router = express.Router();

  router.get('/status', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(buildWatchtowerSnapshot(explicitRoot));
  });

  router.post('/probe', (_req, res) => {
    const root = detectRepoRoot(explicitRoot);
    const lukasBin = path.join(root, '04_KINETIC', 'lukas-node-diag', 'lukas-node-diag.exe');
    if (fs.existsSync(lukasBin)) {
      execFile(lukasBin, [root], { timeout: 4000 }, (_err, stdout) => {
        let liveDiag: Record<string, unknown> | null = null;
        try {
          if (stdout) liveDiag = JSON.parse(stdout) as Record<string, unknown>;
        } catch {
          liveDiag = null;
        }
        res.setHeader('Cache-Control', 'no-store');
        res.status(200).json({
          ...buildWatchtowerSnapshot(root),
          liveLukasProbe: liveDiag,
        });
      });
      return;
    }
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(buildWatchtowerSnapshot(root));
  });

  return router;
}

export const watchtowerBridgeRouter = createWatchtowerBridgeRouter();
