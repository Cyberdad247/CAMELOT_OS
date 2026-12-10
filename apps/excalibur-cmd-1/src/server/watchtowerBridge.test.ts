import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { buildWatchtowerSnapshot } from './watchtowerBridge';

function makeTempRepo(): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'camelot-wt-'));
  fs.mkdirSync(path.join(dir, '03_VAULT', 'runtime_state'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'control_plane'), { recursive: true });
  return dir;
}

describe('watchtowerBridge', () => {
  it('returns MISSING when no stability receipt exists', () => {
    const root = makeTempRepo();
    const snap = buildWatchtowerSnapshot(root);
    expect(snap.status).toBe('MISSING');
    expect(snap.ok).toBe(false);
    expect(snap.degradedLeadKnights).toContain('MERLIN_OMEGA');
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('returns STABLE_PASS and parses Lukas + Sentinel telemetry', () => {
    const root = makeTempRepo();
    const rt = path.join(root, '03_VAULT', 'runtime_state');
    fs.writeFileSync(
      path.join(rt, 'continuous_stability_latest.json'),
      JSON.stringify({
        status: 'STABLE_PASS',
        ok: true,
        timestamp_utc: new Date().toISOString(),
        gates: {
          cloudbrain_parity_and_spark_seal: { ok: true },
          native_pentad_and_lukas: { ok: true },
        },
      }),
    );
    fs.writeFileSync(
      path.join(rt, 'cybertronia_lukas_diagnostic_latest.json'),
      JSON.stringify({
        knights: { posted_count: 22, pantheon_total: 22 },
        architecture: { architecture_sha256: 'abc12345' },
        comparison: { verdict: 'STABLE', total_dirs_delta: 0, total_files_delta: 0 },
      }),
    );
    fs.writeFileSync(
      path.join(rt, 'mobile_sentinel_status.json'),
      JSON.stringify({
        status: 'ONLINE',
        device: 'Samsung Galaxy S26 Ultra',
        reachable: true,
        battery_level: 88,
        timestamp_utc: new Date().toISOString(),
      }),
    );

    const snap = buildWatchtowerSnapshot(root);
    expect(snap.status).toBe('STABLE_PASS');
    expect(snap.ok).toBe(true);
    expect(snap.degradedLeadKnights).toEqual([]);
    expect(snap.lukasNode?.verdict).toBe('STABLE');
    expect(snap.sentinelWatchdog?.batteryLevel).toBe(88);
    fs.rmSync(root, { recursive: true, force: true });
  });

  it('routes failed gates to their exact Lead Knights', () => {
    const root = makeTempRepo();
    const rt = path.join(root, '03_VAULT', 'runtime_state');
    fs.writeFileSync(
      path.join(rt, 'continuous_stability_latest.json'),
      JSON.stringify({
        status: 'DEGRADED_FAIL',
        ok: false,
        timestamp_utc: new Date().toISOString(),
        gates: {
          cloudbrain_parity_and_spark_seal: { ok: false },
          live_excalibur_hybrid_qr: { ok: false },
        },
      }),
    );

    const snap = buildWatchtowerSnapshot(root);
    expect(snap.status).toBe('DEGRADED_FAIL');
    expect(snap.degradedLeadKnights).toEqual(['LADY_MNEMOSYNE', 'SIR_HEIMDALL']);
    fs.rmSync(root, { recursive: true, force: true });
  });
});
