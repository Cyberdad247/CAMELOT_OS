// SPDX-License-Identifier: MIT
// HTTP rune adapter. External callers (or a remote RUNIC_ROUTER_URL) post here:
//   POST /api/runes/dispatch { "rune": "//STATUS", "task": "..." }
// Execution is forced local so pointing RUNIC_ROUTER_URL at this same app
// cannot recurse.
import express, { type Router } from 'express';
import { ALLOWED_RUNES, dispatchRune, isAllowedRune } from './runeDispatch';

export function createRuneHttpRouter(): Router {
  const router = express.Router();

  router.get('/runes', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: true, allowed: [...ALLOWED_RUNES] });
  });

  router.post('/dispatch', async (req, res) => {
    const body = (req.body ?? {}) as Record<string, unknown>;
    const rune = typeof body.rune === 'string' ? body.rune.trim().toUpperCase() : '';
    const task = typeof body.task === 'string' ? body.task.slice(0, 2000) : '';

    if (!rune) {
      res.status(400).json({ ok: false, error: 'MISSING_RUNE' });
      return;
    }
    if (!isAllowedRune(rune)) {
      res.status(400).json({
        ok: false,
        error: 'RUNE_NOT_ALLOWLISTED',
        allowed: [...ALLOWED_RUNES],
      });
      return;
    }

    const result = await dispatchRune(rune, task, { local: true });
    res.setHeader('Cache-Control', 'no-store');
    res.status(result.ok ? 200 : 500).json(result);
  });

  return router;
}

export const runeHttpRouter = createRuneHttpRouter();
