import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import express, { type Router } from 'express';
import { probeTcpPort } from './vpsHermes';

export const SIR_MUSE_HOST = (process.env.MUSE_NODE_IP || '100.80.15.18').trim();
export const SIR_MUSE_PORT = Number(process.env.MUSE_NODE_PORT || 8400);
export const SKILLS_CLOUDBRAIN_UUID = '052fee28-9137-4c65-884c-9cab6a55e4be';
export const WORLDTREE_ROOT_UUID = 'a0a4bfb9-e847-4c38-be39-7aee398f0795';
export const CHIMERA_CLOUDBRAIN_UUID = '17e08fe2-5db4-4d93-b34c-f4f6c61f1fce';

export interface MuseHandshakeReceipt {
  handshake_id: string;
  knight_id: string;
  muse_endpoint: string;
  skills_cloudbrain_uuid: string;
  worldtree_root_uuid: string;
  chimera_cloudbrain_uuid: string;
  vfs_coordinate: string;
  spark_verified: boolean;
  status: 'HANDSHAKE_SPARK_VERIFIED' | 'HANDSHAKE_ACTIVE';
  timestamp_utc: string;
}

function detectRoot(explicitRoot?: string): string {
  if (explicitRoot) return explicitRoot;
  if (process.env.CAMELOT_OS_HOME) return process.env.CAMELOT_OS_HOME;
  let cur = process.cwd();
  for (let i = 0; i < 6; i += 1) {
    if (fs.existsSync(path.join(cur, '03_VAULT'))) return cur;
    const parent = path.dirname(cur);
    if (parent === cur) break;
    cur = parent;
  }
  return process.cwd();
}

function loadSparkMap(root: string): Record<string, string> {
  const p = path.join(root, '03_VAULT', 'runtime_state', 'spark_immutability_manifest.json');
  try {
    if (!fs.existsSync(p)) return {};
    const data = JSON.parse(fs.readFileSync(p, 'utf-8')) as {
      sparks?: Record<string, { sha256?: string }>;
    };
    const out: Record<string, string> = {};
    for (const [k, v] of Object.entries(data.sparks ?? {})) {
      if (v?.sha256) out[k.toLowerCase()] = v.sha256.toLowerCase();
    }
    return out;
  } catch {
    return {};
  }
}

export function createSirMuseBridgeRouter(explicitRoot?: string): Router {
  const router = express.Router();
  const activeHandshakes = new Map<string, MuseHandshakeReceipt>();

  router.get('/status', async (_req, res) => {
    const root = detectRoot(explicitRoot);
    const sparks = loadSparkMap(root);
    const museProbe = await probeTcpPort(SIR_MUSE_HOST, SIR_MUSE_PORT, 1000);

    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      knight: 'SIR_MUSE',
      muse_endpoint: `${SIR_MUSE_HOST}:${SIR_MUSE_PORT}`,
      muse_reachable: museProbe.reachable,
      muse_rtt_ms: museProbe.rtt_ms,
      skills_cloudbrain_uuid: SKILLS_CLOUDBRAIN_UUID,
      worldtree_root_uuid: WORLDTREE_ROOT_UUID,
      chimera_cloudbrain_uuid: CHIMERA_CLOUDBRAIN_UUID,
      sealed_sparks_count: Object.keys(sparks).length,
      active_handshakes_count: activeHandshakes.size,
      handshakes: Array.from(activeHandshakes.values()),
      checked_at_utc: new Date().toISOString(),
    });
  });

  router.post('/handshake', (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rawKnight = String(body.knight_id ?? '').trim();
    if (!rawKnight) {
      res.status(400).json({ error: 'knight_id is required' });
      return;
    }
    const slug = rawKnight.toLowerCase().replace(/[^a-z0-9_]+/g, '_');
    const root = detectRoot(explicitRoot);
    const sparks = loadSparkMap(root);
    const expected = sparks[slug];
    const provided = String(body.spark_sha256 ?? '')
      .trim()
      .toLowerCase();
    const sparkVerified = Boolean(expected && (!provided || provided === expected));

    const digest = crypto
      .createHash('sha256')
      .update(`${slug}|${SKILLS_CLOUDBRAIN_UUID}|${SIR_MUSE_HOST}:${SIR_MUSE_PORT}`)
      .digest('hex')
      .slice(0, 12)
      .toUpperCase();

    const receipt: MuseHandshakeReceipt = {
      handshake_id: `MUSE-${digest}`,
      knight_id: rawKnight.toUpperCase(),
      muse_endpoint: `${SIR_MUSE_HOST}:${SIR_MUSE_PORT}`,
      skills_cloudbrain_uuid: SKILLS_CLOUDBRAIN_UUID,
      worldtree_root_uuid: WORLDTREE_ROOT_UUID,
      chimera_cloudbrain_uuid: CHIMERA_CLOUDBRAIN_UUID,
      vfs_coordinate: `vfs://worldtree/knights/${slug}/`,
      spark_verified: sparkVerified,
      status: sparkVerified ? 'HANDSHAKE_SPARK_VERIFIED' : 'HANDSHAKE_ACTIVE',
      timestamp_utc: new Date().toISOString(),
    };
    activeHandshakes.set(slug, receipt);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(receipt);
  });

  return router;
}

export const sirMuseBridgeRouter = createSirMuseBridgeRouter();
