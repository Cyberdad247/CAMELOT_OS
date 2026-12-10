// SPDX-License-Identifier: MIT
// Agent-Native Assimilation E2: Shared Application State (Human UI <-> Sovereign Knights Multiplayer Sync)
import fs from 'fs';
import path from 'path';
import express from 'express';

export interface ExcaliburAppState {
  active_node: string;
  active_cartridge: string;
  active_tier: string;
  last_rune: string;
  updated_by: string;
  updated_utc: string;
}

const STATE_PATH = path.join(process.cwd(), 'data', 'application_state.json');

const DEFAULT_STATE: ExcaliburAppState = {
  active_node: 'cybertronia',
  active_cartridge: 'excalibur-hybrid-vmax',
  active_tier: 'TIER1_CYBERTRONIA_LOCAL',
  last_rune: '//STATUS',
  updated_by: 'system',
  updated_utc: new Date().toISOString(),
};

export function readAppState(): ExcaliburAppState {
  try {
    if (fs.existsSync(STATE_PATH)) {
      const parsed = JSON.parse(fs.readFileSync(STATE_PATH, 'utf-8'));
      return { ...DEFAULT_STATE, ...parsed };
    }
  } catch {
    // Fall back to default
  }
  return { ...DEFAULT_STATE };
}

export function updateAppState(patch: Partial<ExcaliburAppState>): ExcaliburAppState {
  const current = readAppState();
  const next: ExcaliburAppState = {
    active_node: String(patch.active_node ?? current.active_node).slice(0, 64),
    active_cartridge: String(patch.active_cartridge ?? current.active_cartridge).slice(0, 64),
    active_tier: String(patch.active_tier ?? current.active_tier).slice(0, 64),
    last_rune: String(patch.last_rune ?? current.last_rune).slice(0, 128),
    updated_by: String(patch.updated_by ?? 'operator').slice(0, 48),
    updated_utc: new Date().toISOString(),
  };
  fs.mkdirSync(path.dirname(STATE_PATH), { recursive: true });
  const tmp = `${STATE_PATH}.tmp.${process.pid}`;
  fs.writeFileSync(tmp, JSON.stringify(next, null, 2) + '\n', 'utf-8');
  fs.renameSync(tmp, STATE_PATH);
  return next;
}

export const appStateRouter = express.Router();
appStateRouter.use(express.urlencoded({ extended: false }));

appStateRouter.get('/', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok: true, state: readAppState() });
});

appStateRouter.all('/update', (req, res) => {
  const src = (req.method === 'GET' ? req.query : req.body) as Record<string, unknown>;
  const updated = updateAppState({
    active_node: src.active_node ? String(src.active_node) : undefined,
    active_cartridge: src.active_cartridge ? String(src.active_cartridge) : undefined,
    active_tier: src.active_tier ? String(src.active_tier) : undefined,
    last_rune: src.last_rune ? String(src.last_rune) : undefined,
    updated_by: src.updated_by ? String(src.updated_by) : 'excalibur-ui',
  });
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok: true, state: updated });
});
