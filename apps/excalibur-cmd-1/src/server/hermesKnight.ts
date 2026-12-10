// SPDX-License-Identifier: MIT
// Sir Hermes knight surface: identity + CloudBrain cohort. Read-only, no secrets.
import fs from 'node:fs';
import path from 'node:path';
import express, { type Router } from 'express';

export const SIR_HERMES_UUID = '5dc31b8d-169d-4d4d-ab90-d12724fca720';
export const HERMES_PRIME_UUID = '28f89cb6-5048-4b5d-9e94-376082d24744';
export const HERMES_AGENT_EVOLUTION_UUID = '24f4a450-6456-49fe-bfab-8cfcf7c2a33b';
export const WORLDTREE_ROOT_UUID = 'a0a4bfb9-e847-4c38-be39-7aee398f0795';

export const HERMES_COHORT = {
  HERMES_PRIME: HERMES_PRIME_UUID,
  HERMES_PRIME_VFS_FORGE: HERMES_PRIME_UUID,
  SIR_HERMES: SIR_HERMES_UUID,
  HERMES_AGENT_EVOLUTION: HERMES_AGENT_EVOLUTION_UUID,
} as const;

export const SKILL_COHORT = {
  SKILLS: '052fee28-9137-4c65-884c-9cab6a55e4be',
  KNIGHTS_OF_SKILL: '052fee28-9137-4c65-884c-9cab6a55e4be',
  HEADARTWORKS: 'cc426848-2130-437b-aed9-ed1e6515f38d',
  MASTER_UI_UX: '03dc365b-1769-4632-9df3-d763f2bd90a7',
  HIVE_IDE: 'cadfe67e-7187-472e-8bf4-8a2aded84e4e',
  BIO_KINETIC_SWARM: '93b21c40-10ff-4e89-a212-08f37b1297e1',
} as const;

interface CohortNode {
  id: string;
  uuid: string;
  files: string[];
}

const HERMES_NODES: CohortNode[] = [
  {
    id: 'SIR_HERMES',
    uuid: SIR_HERMES_UUID,
    files: ['sir_hermes_tissue.json', `${SIR_HERMES_UUID}_tissue.json`],
  },
  {
    id: 'HERMES_PRIME',
    uuid: HERMES_PRIME_UUID,
    files: ['hermes_prime_tissue.json', `${HERMES_PRIME_UUID}_tissue.json`],
  },
  {
    id: 'HERMES_AGENT_EVOLUTION',
    uuid: HERMES_AGENT_EVOLUTION_UUID,
    files: ['hermes_agent_evolution_tissue.json', `${HERMES_AGENT_EVOLUTION_UUID}_tissue.json`],
  },
];

const SKILL_NODES: CohortNode[] = Object.entries(SKILL_COHORT).map(([id, uuid]) => ({
  id,
  uuid,
  files: [`${uuid}_tissue.json`, 'skills_tissue.json'],
}));

function resolveStateDir(explicit?: string): string {
  // An explicit directory is authoritative (tests and alternate deployments).
  if (explicit) return explicit;
  const candidates = [
    process.env.CAMELOT_COMPUTE_STATE_DIR,
    '/opt/camelot-os/compute/03_VAULT/runtime_state',
    path.resolve(process.cwd(), '03_VAULT/runtime_state'),
    path.resolve(process.cwd(), '../../03_VAULT/runtime_state'),
  ].filter((value): value is string => Boolean(value));
  return candidates.find((dir) => fs.existsSync(dir)) || process.cwd();
}

function readJson(filePath: string): Record<string, unknown> | null {
  try {
    if (!fs.existsSync(filePath)) return null;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as unknown;
    const record = Array.isArray(parsed) ? parsed[0] : parsed;
    return record && typeof record === 'object' ? (record as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function readTissue(dir: string, files: string[]): Record<string, unknown> | null {
  // Tissues live under runtime_state/open_notebook/; older layouts kept them flat.
  for (const base of [path.join(dir, 'open_notebook'), dir]) {
    for (const file of files) {
      const tissue = readJson(path.join(base, file));
      if (tissue) return tissue;
    }
  }
  return null;
}

function asString(value: unknown): string | null {
  return typeof value === 'string' ? value : null;
}

function asNumber(value: unknown): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

function countJsonl(filePath: string): number {
  try {
    if (!fs.existsSync(filePath)) return 0;
    return fs
      .readFileSync(filePath, 'utf-8')
      .split('\n')
      .filter((line) => line.trim().length > 0).length;
  } catch {
    return 0;
  }
}

export interface HermesKnightOptions {
  stateDir?: string;
}

export function buildHermesIdentity() {
  return {
    ok: true,
    knight_id: 'SIR_HERMES',
    cloudbrain_uuid: SIR_HERMES_UUID,
    worldtree_root: WORLDTREE_ROOT_UUID,
    rune: 'Omega_Hermes',
    role: 'Commander of the Hermes automation fabric; courier dispatch, webhooks, GraphQL mesh, realtime events',
    privacy_level: 0.6,
    commander_role: 'COMMANDER_KNIGHT',
    vfs_coordinate: 'vfs://worldtree/knights/sir_hermes/',
    hermes_cohort: HERMES_COHORT,
    skill_cohort: SKILL_COHORT,
    runtime: {
      knight: 'HERMES_PRIME',
      port: Number(process.env.HERMES_AGENT_PORT || 8642),
    },
  };
}

export function buildHermesCohort(options: HermesKnightOptions = {}) {
  const stateDir = resolveStateDir(options.stateDir);
  const nodes = [...HERMES_NODES, ...SKILL_NODES].map((node) => {
    const tissue = readTissue(stateDir, node.files);
    return {
      id: node.id,
      uuid: node.uuid,
      tissue: tissue ? 'live' : 'missing',
      evolution_generation: asNumber(tissue?.evolution_generation),
      sync_status: asString(tissue?.sync_status),
      updated_at: asString(tissue?.updated_at),
    };
  });

  const generations = nodes
    .map((node) => node.evolution_generation)
    .filter((value): value is number => value !== null);
  const liveNodes = nodes.filter((node) => node.tissue === 'live').length;
  const commanderRaw = readJson(path.join(stateDir, 'hermes_commander_fabric_latest.json'));

  return {
    ok: true,
    knight: 'SIR_HERMES',
    state_dir: stateDir,
    evolution_generation: generations.length > 0 ? Math.max(...generations) : null,
    sync_status:
      liveNodes === nodes.length ? 'CLOUDBRAIN_COHORT_SYNCHRONIZED' : 'PARTIAL_COHORT',
    live_nodes: liveNodes,
    total_nodes: nodes.length,
    outbox_pending: countJsonl(path.join(stateDir, 'cloudbrain_outbox.jsonl')),
    commander: commanderRaw
      ? {
          commander_knight: asString(commanderRaw.commander_knight),
          commander_role: asString(commanderRaw.commander_role),
          target_count: asNumber(commanderRaw.target_count) ?? 0,
          generated_utc: asString(commanderRaw.generated_utc),
        }
      : null,
    nodes,
  };
}

export function createHermesKnightRouter(options: HermesKnightOptions = {}): Router {
  const router = express.Router();

  router.get('/', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(buildHermesIdentity());
  });

  router.get('/identity', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(buildHermesIdentity());
  });

  router.get('/cohort', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(buildHermesCohort(options));
  });

  return router;
}

export const hermesKnightRouter = createHermesKnightRouter();
