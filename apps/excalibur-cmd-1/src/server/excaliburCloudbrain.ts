import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { type NextFunction, type Request, type Response, Router } from 'express';

export const EXCALIBUR_NOTEBOOK_UUID = 'cf358ecd-2cc6-457b-b344-88d003c39541';
export const EXCALIBUR_NOTEBOOK_TITLE =
  'Living Camelot-OS [NB_09]: Bifrost Bridge, Excalibur S26 Ultra Cockpit';

export const ALLOWED_S26_IPS = new Set<string>([
  (process.env.EXCALIBUR_S26_IP || '100.106.246.126').trim(),
]);

export const COUNCIL_ROSTER = [
  'MERLIN_OMEGA',
  'ANYA_OMEGA',
  'SIR_HELIOS',
  'SIR_BORIS',
  'SIR_FORGE',
  'SIR_SENTINEL',
] as const;

export interface ExcaliburNote {
  id: string;
  notebook_uuid: string;
  title: string;
  content: string;
  author: string;
  created_at: string;
}

export interface WorldTreeNotebookSummary {
  id: string;
  title: string;
  category: string;
  knight_id: string;
  status: string;
  hub_role?: string;
  domain_tags?: string[];
  s26_hardware_locked?: boolean;
}

interface TissueRecord {
  knight_id?: string;
  title?: string;
  content?: string;
  artifact_type?: string;
  synced_at?: string;
}

const FALLBACK_WORLDTREE_NOTEBOOKS: WorldTreeNotebookSummary[] = [
  {
    id: 'a0a4bfb9-e847-4c38-be39-7aee398f0795',
    title: 'WORLD_TREE: Sovereign Root Manifest',
    category: 'CAMELOT_SYSTEMS_ARCHITECTURE',
    knight_id: 'WORLD_TREE',
    status: 'ACTIVE_SOVEREIGN_HUB',
  },
  {
    id: '6b49cc67-ea71-4bdb-9955-bc12d05d35cf',
    title: 'CYBERTRONIA: Primary Bare-Metal Orchestrator',
    category: 'CAMELOT_SYSTEMS_ARCHITECTURE',
    knight_id: 'CYBERTRONIA',
    status: 'ACTIVE_SOVEREIGN_HUB',
  },
  {
    id: 'merlin-omega-root',
    title: 'Sovereign_Workspace: MERLIN_OMEGA',
    category: 'SOVEREIGN_ROUND_TABLE',
    knight_id: 'MERLIN_OMEGA',
    status: 'ACTIVE_SOVEREIGN_HUB',
  },
  {
    id: 'anya-omega-root',
    title: 'Sovereign_Workspace: ANYA_OMEGA',
    category: 'SOVEREIGN_ROUND_TABLE',
    knight_id: 'ANYA_OMEGA',
    status: 'ACTIVE_SOVEREIGN_HUB',
  },
  {
    id: 'sir-helios-root',
    title: 'Sovereign_Workspace: SIR_HELIOS',
    category: 'SOVEREIGN_ROUND_TABLE',
    knight_id: 'SIR_HELIOS',
    status: 'ACTIVE_SOVEREIGN_HUB',
  },
  {
    id: 'sir-boris-root',
    title: 'Sovereign_Workspace: SIR_BORIS',
    category: 'SOVEREIGN_ROUND_TABLE',
    knight_id: 'SIR_BORIS',
    status: 'ACTIVE_SOVEREIGN_HUB',
  },
  {
    id: 'hermes-prime-root',
    title: 'Sovereign_Workspace: HERMES_PRIME',
    category: 'CAMELOT_SYSTEMS_ARCHITECTURE',
    knight_id: 'HERMES_PRIME',
    status: 'ACTIVE_SOVEREIGN_HUB',
  },
];

function resolveAppAndRepoRoots(): { appRoot: string; repoRoot: string } {
  const cwd = process.cwd();
  const normalized = cwd.replace(/\\/g, '/');
  if (normalized.endsWith('/apps/excalibur-cmd-1')) {
    return { appRoot: cwd, repoRoot: path.resolve(cwd, '..', '..') };
  }
  const nested = path.join(cwd, 'apps', 'excalibur-cmd-1');
  if (fs.existsSync(nested)) {
    return { appRoot: nested, repoRoot: cwd };
  }
  return { appRoot: cwd, repoRoot: path.resolve(cwd, '..', '..') };
}

export function extractCallerIp(req: Request): string {
  const xff = req.headers['x-forwarded-for'];
  let raw = '';
  if (typeof xff === 'string' && xff.trim().length > 0) {
    raw = xff.split(',')[0].trim();
  } else if (Array.isArray(xff) && xff.length > 0 && xff[0].trim().length > 0) {
    raw = xff[0].split(',')[0].trim();
  } else {
    raw = req.socket?.remoteAddress || req.ip || '';
  }

  return raw.replace(/^::ffff:/i, '').trim();
}

export function isS26Caller(req: Request): boolean {
  const ip = extractCallerIp(req);
  return ALLOWED_S26_IPS.has(ip);
}

function sendS26GateLocked(res: Response, callerIp: string): void {
  res.status(403).json({
    error: 'S26_HARDWARE_GATE_LOCKED',
    message:
      'Excalibur NotebookLM (NB_09) is exclusively accessible from S26 Ultra (100.106.246.126)',
    caller_ip: callerIp || 'unknown',
    required_device: 'vashawns-s26-ultra (100.106.246.126)',
  });
}

function readJsonFileSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) {
      return fallback;
    }
    const raw = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJsonFileSafe(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  fs.writeFileSync(filePath, JSON.stringify(data, null, 2), 'utf-8');
}

function extractTokens(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^a-z0-9_]+/)
    .filter((t) => t.length >= 2);
}

function scoreTextMatch(haystack: string, tokens: string[]): number {
  if (tokens.length === 0) return 0;
  const lower = haystack.toLowerCase();
  let score = 0;
  for (const tok of tokens) {
    if (lower.includes(tok)) {
      score += 1;
    }
  }
  return score;
}

function loadManifest(manifestPath: string): {
  worldtree_root_uuid: string;
  categories: string[];
  notebooks: WorldTreeNotebookSummary[];
} {
  const parsed = readJsonFileSafe<{
    worldtree_root_uuid?: string;
    categories?: string[];
    notebooks?: Record<string, Record<string, unknown>>;
  } | null>(manifestPath, null);

  if (parsed && parsed.notebooks && typeof parsed.notebooks === 'object') {
    const list: WorldTreeNotebookSummary[] = Object.values(parsed.notebooks).map((nb) => {
      const id = String(nb.id || nb.canonical_uuid || '');
      return {
        id,
        title: String(nb.title || 'Untitled Notebook'),
        category: String(nb.category || 'UNCLASSIFIED'),
        knight_id: String(nb.knight_id || 'UNKNOWN'),
        status: String(nb.status || 'ACTIVE'),
        hub_role: nb.hub_role ? String(nb.hub_role) : undefined,
        domain_tags: Array.isArray(nb.domain_tags)
          ? nb.domain_tags.map((t) => String(t))
          : undefined,
        s26_hardware_locked: id === EXCALIBUR_NOTEBOOK_UUID,
      };
    });

    return {
      worldtree_root_uuid: parsed.worldtree_root_uuid || 'a0a4bfb9-e847-4c38-be39-7aee398f0795',
      categories: Array.isArray(parsed.categories) ? parsed.categories : [],
      notebooks: list,
    };
  }

  return {
    worldtree_root_uuid: 'a0a4bfb9-e847-4c38-be39-7aee398f0795',
    categories: ['SOVEREIGN_ROUND_TABLE', 'CAMELOT_SYSTEMS_ARCHITECTURE'],
    notebooks: FALLBACK_WORLDTREE_NOTEBOOKS,
  };
}

export interface CloudbrainRouterOptions {
  notesPath?: string;
  tissuePath?: string;
  manifestPath?: string;
}

export function createExcaliburCloudbrainRouter(options: CloudbrainRouterOptions = {}): Router {
  const router = Router();
  const { appRoot, repoRoot } = resolveAppAndRepoRoots();
  const notesPath = options.notesPath || path.join(appRoot, 'data', 'excalibur_notes.json');
  const tissuePath =
    options.tissuePath ||
    path.join(repoRoot, '03_VAULT', 'runtime_state', 'open_notebook', 'cybertronia_tissue.json');

  // 1. S26-ONLY Hardware Gate Middleware
  router.use((req: Request, res: Response, next: NextFunction) => {
    const callerIp = extractCallerIp(req);
    if (!ALLOWED_S26_IPS.has(callerIp)) {
      sendS26GateLocked(res, callerIp);
      return;
    }
    next();
  });

  // 2. Hardwired Zero-Trust Notebook Scope Guard
  router.use((req: Request, res: Response, next: NextFunction) => {
    const bodyId = req.body?.notebook_id;
    const queryId = req.query?.notebook_id;

    if (bodyId !== undefined && bodyId !== '' && bodyId !== EXCALIBUR_NOTEBOOK_UUID) {
      res.status(403).json({
        error: 'EXCALIBUR_SCOPE_LOCKED',
        allowed_notebook_uuid: EXCALIBUR_NOTEBOOK_UUID,
      });
      return;
    }

    if (queryId !== undefined && queryId !== '') {
      const normalizedQuery = Array.isArray(queryId) ? queryId[0] : String(queryId);
      if (normalizedQuery !== EXCALIBUR_NOTEBOOK_UUID) {
        res.status(403).json({
          error: 'EXCALIBUR_SCOPE_LOCKED',
          allowed_notebook_uuid: EXCALIBUR_NOTEBOOK_UUID,
        });
        return;
      }
    }

    next();
  });

  router.get('/status', (req: Request, res: Response) => {
    const notes = readJsonFileSafe<ExcaliburNote[]>(notesPath, []);
    res.json({
      status: 'LOCKED_ACTIVE',
      notebook_uuid: EXCALIBUR_NOTEBOOK_UUID,
      title: EXCALIBUR_NOTEBOOK_TITLE,
      access_scope: 'EXCALIBUR_UI_ONLY',
      caller_ip: extractCallerIp(req),
      s26_hardware_verified: true,
      local_notes_count: notes.length,
      council: [...COUNCIL_ROSTER],
    });
  });

  router.post('/query', (req: Request, res: Response) => {
    const { question, council_mode } = req.body || {};
    if (typeof question !== 'string' || question.trim().length === 0) {
      res.status(400).json({ error: 'INVALID_QUESTION', message: 'question is required' });
      return;
    }

    const tokens = extractTokens(question);
    const localNotes = readJsonFileSafe<ExcaliburNote[]>(notesPath, []).filter(
      (n) => n.notebook_uuid === EXCALIBUR_NOTEBOOK_UUID,
    );
    const tissueRecords = readJsonFileSafe<TissueRecord[]>(tissuePath, []);

    const scoredNotes = localNotes
      .map((note) => ({
        source: 'excalibur_notes',
        id: note.id,
        title: note.title,
        content: note.content,
        author: note.author,
        created_at: note.created_at,
        score: scoreTextMatch(`${note.title} ${note.content} ${note.author}`, tokens),
      }))
      .filter((item) => item.score > 0);

    const scoredTissue = tissueRecords
      .map((rec, idx) => ({
        source: 'cybertronia_tissue',
        id: `tissue_${idx}`,
        title: rec.title || rec.knight_id || 'Tissue Artifact',
        content: rec.content || '',
        author: rec.knight_id || 'CYBERTRONIA',
        created_at: rec.synced_at || '',
        score: scoreTextMatch(
          `${rec.title || ''} ${rec.content || ''} ${rec.knight_id || ''}`,
          tokens,
        ),
      }))
      .filter((item) => item.score > 0);

    const matched_notes = [...scoredNotes, ...scoredTissue]
      .sort((a, b) => b.score - a.score)
      .slice(0, 8);

    const modeTag = council_mode ? `[Council Mode: ${String(council_mode)}] ` : '';
    const answer =
      matched_notes.length > 0
        ? `${modeTag}Matched ${matched_notes.length} Excalibur NB_09 record(s) for "${question.trim()}": ${matched_notes
            .slice(0, 3)
            .map((m) => `${m.title}: ${m.content.slice(0, 180)}`)
            .join(' | ')}`
        : `${modeTag}Excalibur NB_09 (${EXCALIBUR_NOTEBOOK_TITLE}) queried for "${question.trim()}". No direct keyword hits across ${localNotes.length} local notes and ${tissueRecords.length} tissue records; scope remains locked to NB_09.`;

    res.json({
      status: 'OK',
      notebook_uuid: EXCALIBUR_NOTEBOOK_UUID,
      title: EXCALIBUR_NOTEBOOK_TITLE,
      answer,
      matched_notes,
      timestamp: new Date().toISOString(),
    });
  });

  router.post('/note', (req: Request, res: Response) => {
    const { title, content, author } = req.body || {};
    if (typeof title !== 'string' || title.trim().length === 0) {
      res.status(400).json({ error: 'INVALID_TITLE', message: 'title is required' });
      return;
    }
    if (typeof content !== 'string' || content.trim().length === 0) {
      res.status(400).json({ error: 'INVALID_CONTENT', message: 'content is required' });
      return;
    }

    const notes = readJsonFileSafe<ExcaliburNote[]>(notesPath, []);
    const saved: ExcaliburNote = {
      id: `nb09_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      notebook_uuid: EXCALIBUR_NOTEBOOK_UUID,
      title: title.trim(),
      content: content.trim(),
      author:
        typeof author === 'string' && author.trim().length > 0
          ? author.trim()
          : 'EXCALIBUR_OPERATOR',
      created_at: new Date().toISOString(),
    };

    notes.push(saved);
    writeJsonFileSafe(notesPath, notes);

    res.status(201).json(saved);
  });

  return router;
}

export function createWorldtreeCloudbrainRouter(options: CloudbrainRouterOptions = {}): Router {
  const router = Router();
  const { appRoot, repoRoot } = resolveAppAndRepoRoots();
  const manifestPath =
    options.manifestPath || path.join(repoRoot, '01_KERNEL', 'memory', 'NOTEBOOK_MANIFEST.json');
  const tissuePath =
    options.tissuePath ||
    path.join(repoRoot, '03_VAULT', 'runtime_state', 'open_notebook', 'cybertronia_tissue.json');
  const notesPath = options.notesPath || path.join(appRoot, 'data', 'excalibur_notes.json');

  router.get('/status', (req: Request, res: Response) => {
    const manifest = loadManifest(manifestPath);
    res.json({
      status: 'ONLINE',
      scope: 'FULL_WORLDTREE_ARCHITECTURE',
      worldtree_root_uuid: manifest.worldtree_root_uuid,
      total_notebooks: manifest.notebooks.length,
      categories: manifest.categories,
      excalibur_nb09_uuid: EXCALIBUR_NOTEBOOK_UUID,
      excalibur_nb09_gate: 'S26_ULTRA_ONLY (100.106.246.126)',
      caller_ip: extractCallerIp(req),
      s26_authorized: isS26Caller(req),
      council: [...COUNCIL_ROSTER],
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/notebooks', (req: Request, res: Response) => {
    const manifest = loadManifest(manifestPath);
    const categoryFilter =
      typeof req.query.category === 'string' ? req.query.category.trim().toUpperCase() : '';
    const searchFilter =
      typeof req.query.search === 'string' ? req.query.search.trim().toLowerCase() : '';

    let notebooks = manifest.notebooks;
    if (categoryFilter) {
      notebooks = notebooks.filter((nb) => nb.category.toUpperCase() === categoryFilter);
    }
    if (searchFilter) {
      notebooks = notebooks.filter(
        (nb) =>
          nb.title.toLowerCase().includes(searchFilter) ||
          nb.knight_id.toLowerCase().includes(searchFilter) ||
          nb.id.toLowerCase().includes(searchFilter) ||
          (nb.domain_tags || []).some((t) => t.toLowerCase().includes(searchFilter)),
      );
    }

    res.json({
      status: 'OK',
      worldtree_root_uuid: manifest.worldtree_root_uuid,
      total_notebooks: manifest.notebooks.length,
      count: notebooks.length,
      notebooks,
    });
  });

  router.post('/query', (req: Request, res: Response) => {
    const { question, notebook_id, knight_id, council_mode } = req.body || {};

    // Enforce S26-ONLY Hardware Gate if caller targets Excalibur NB_09 via WorldTree route
    if (notebook_id === EXCALIBUR_NOTEBOOK_UUID && !isS26Caller(req)) {
      sendS26GateLocked(res, extractCallerIp(req));
      return;
    }

    if (typeof question !== 'string' || question.trim().length === 0) {
      res.status(400).json({ error: 'INVALID_QUESTION', message: 'question is required' });
      return;
    }

    const manifest = loadManifest(manifestPath);
    const tokens = extractTokens(question);

    let candidateNotebooks = manifest.notebooks.filter(
      (nb) => nb.id !== EXCALIBUR_NOTEBOOK_UUID || isS26Caller(req),
    );

    if (typeof notebook_id === 'string' && notebook_id.trim().length > 0) {
      candidateNotebooks = candidateNotebooks.filter((nb) => nb.id === notebook_id.trim());
    } else if (typeof knight_id === 'string' && knight_id.trim().length > 0) {
      const targetKnight = knight_id.trim().toUpperCase();
      candidateNotebooks = candidateNotebooks.filter(
        (nb) => nb.knight_id.toUpperCase() === targetKnight,
      );
    }

    const matched_notebooks = candidateNotebooks
      .map((nb) => ({
        ...nb,
        score: scoreTextMatch(
          `${nb.title} ${nb.knight_id} ${nb.category} ${nb.hub_role || ''} ${(nb.domain_tags || []).join(' ')}`,
          tokens,
        ),
      }))
      .filter((nb) => nb.score > 0 || Boolean(notebook_id || knight_id))
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);

    const tissueRecords = readJsonFileSafe<TissueRecord[]>(tissuePath, []);
    const matched_tissue = tissueRecords
      .map((rec, idx) => ({
        id: `tissue_${idx}`,
        knight_id: rec.knight_id || 'CYBERTRONIA',
        title: rec.title || 'Tissue Artifact',
        content: rec.content || '',
        score: scoreTextMatch(
          `${rec.title || ''} ${rec.content || ''} ${rec.knight_id || ''}`,
          tokens,
        ),
      }))
      .filter((item) => item.score > 0);

    const extraExcaliburNotes =
      notebook_id === EXCALIBUR_NOTEBOOK_UUID && isS26Caller(req)
        ? readJsonFileSafe<ExcaliburNote[]>(notesPath, []).filter(
            (n) => n.notebook_uuid === EXCALIBUR_NOTEBOOK_UUID,
          )
        : [];

    const modeTag = council_mode ? `[Council Mode: ${String(council_mode)}] ` : '';
    const answer =
      matched_notebooks.length > 0 || matched_tissue.length > 0
        ? `${modeTag}WorldTree Cloudbrain matched ${matched_notebooks.length} notebook(s) and ${matched_tissue.length} tissue record(s) for "${question.trim()}". Top hubs: ${
            matched_notebooks
              .slice(0, 3)
              .map((n) => `${n.knight_id} (${n.title})`)
              .join(', ') || 'CYBERTRONIA'
          }.`
        : `${modeTag}WorldTree Cloudbrain indexed ${manifest.notebooks.length} sovereign notebooks; no direct keyword hits for "${question.trim()}".`;

    res.json({
      status: 'OK',
      scope: 'WORLDTREE_CLOUDBRAIN',
      worldtree_root_uuid: manifest.worldtree_root_uuid,
      target_notebook_uuid: notebook_id || manifest.worldtree_root_uuid,
      answer,
      matched_notebooks,
      matched_tissue,
      excalibur_notes_included: extraExcaliburNotes.length,
      timestamp: new Date().toISOString(),
    });
  });

  return router;
}

export const excaliburCloudbrainRouter = createExcaliburCloudbrainRouter();
export const worldtreeCloudbrainRouter = createWorldtreeCloudbrainRouter();
