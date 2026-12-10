// SPDX-License-Identifier: MIT
import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import { resolveFabricNode } from './hubFabric';

const RUNTIME_CANDIDATES = [
  process.env.CAMELOT_COMPUTE_STATE_DIR || '',
  '/opt/camelot-os/compute/03_VAULT/runtime_state',
  path.resolve(process.cwd(), '03_VAULT/runtime_state'),
  path.resolve(process.cwd(), '../../03_VAULT/runtime_state'),
].filter(Boolean);

function findStateFile(filename: string): string | null {
  for (const dir of RUNTIME_CANDIDATES) {
    const full = path.join(dir, filename);
    if (fs.existsSync(full)) return full;
  }
  return null;
}

function readJsonSafe<T>(filename: string): T | null {
  const full = findStateFile(filename);
  if (!full) return null;
  try {
    return JSON.parse(fs.readFileSync(full, 'utf8')) as T;
  } catch {
    return null;
  }
}

export const omniRouterBridgeRouter = express.Router();

omniRouterBridgeRouter.get('/status', (_req, res) => {
  const harness = readJsonSafe<Record<string, unknown>>('merlin_harness_spec_latest.json');
  const iaSweep = readJsonSafe<Record<string, unknown>>('arthur_ia_sweep_latest.json');
  const redAlert = readJsonSafe<Record<string, unknown>>('excalibur_red_alert_latest.json');
  // Hub-scoped, not this app's own status URL (which would be circular).
  const hub = resolveFabricNode();

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    ok: true,
    omniroute_local_url: 'http://127.0.0.1:20128/v1',
    omniroute_hub_url: `http://${hub.host}:20128/v1`,
    fabric_scope: hub.scope,
    fabric_node: hub.id,
    zero_cost_sovereign_only: harness?.zero_cost_sovereign_only ?? true,
    behavioral_contract: harness?.behavioral_contract ?? 'FATHER_CAMELOT',
    engines_in_stable: harness?.engines_in_stable ?? 9,
    knights_audited: harness?.knights_audited ?? 0,
    mandatory_token_reduction_stages: harness?.mandatory_token_reduction_stages ?? [
      'ANYA_FIRST_SCYTHE',
      'TRIPLE_QFT_SYMBOLECT',
      'CLIPROXYAPI_COMPACT',
      'BIFROST_BRIDGE_MTLS',
      'ANYA_LAST_COMPRESS',
    ],
    directives: Array.isArray(harness?.directives) ? harness.directives : [],
    arthur_ia: iaSweep
      ? {
          sweep_id: iaSweep.sweep_id,
          chief_griller: iaSweep.chief_griller,
          probes_executed: iaSweep.probes_executed,
          failures_count: iaSweep.failures_count,
          red_alert_triggered: iaSweep.red_alert_triggered,
          ia_corps: iaSweep.ia_corps ?? [],
        }
      : null,
    red_alert: redAlert,
    timestamp_utc: new Date().toISOString(),
  });
});

export const excaliburRedAlertRouter = express.Router();

excaliburRedAlertRouter.get('/red', (_req, res) => {
  const redAlert = readJsonSafe<Record<string, unknown>>('excalibur_red_alert_latest.json');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    ok: true,
    active: Boolean(redAlert && Number(redAlert.failures_count || 0) > 0),
    alert: redAlert,
  });
});

excaliburRedAlertRouter.post('/red', (req, res) => {
  const payload = req.body ?? {};
  const targetDir = RUNTIME_CANDIDATES.find((d) => fs.existsSync(d)) || RUNTIME_CANDIDATES[0];
  try {
    if (targetDir) {
      fs.mkdirSync(targetDir, { recursive: true });
      fs.writeFileSync(
        path.join(targetDir, 'excalibur_red_alert_latest.json'),
        `${JSON.stringify(payload)}\n`,
        'utf8',
      );
    }
    res.status(200).json({ ok: true, received: true });
  } catch (err) {
    res.status(500).json({ ok: false, error: String(err) });
  }
});
