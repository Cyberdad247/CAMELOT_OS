// SPDX-License-Identifier: MIT
// Excalibur Command Center <-> Plannotator HITL Review & Inbox Bridge (https://github.com/backnotprop/plannotator)
// Surfaces plans, Markdown specs, HTML prototypes, and Git diffs for one-click human annotation across all agents.
import { execFile } from 'child_process';
import fs from 'fs';
import http from 'http';
import https from 'https';
import path from 'path';
import express from 'express';

const PLANNOTATOR_URL = process.env.PLANNOTATOR_URL || 'http://127.0.0.1:4173';
const SECRET_RE = /\b(secret|token|password|private_key)\b|sk-[a-zA-Z0-9_-]{16,}/i;

const SUPPORTED_HARNESSES = [
  'claude-code',
  'codex',
  'gemini-cli',
  'opencode',
  'pi',
  'hermes',
  'muse',
];

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inboxPath(): string {
  const repoRoot = path.resolve(process.cwd(), '..', '..');
  return path.join(repoRoot, '03_VAULT', 'runtime_state', 'plannotator_inbox.jsonl');
}

function probeUrl(
  urlStr: string,
  timeoutMs = 1200,
): Promise<{ reachable: boolean; http_status: number; rtt_ms: number | null }> {
  return new Promise((resolve) => {
    const start = Date.now();
    try {
      const client = urlStr.startsWith('https://') ? https : http;
      const req = client.get(urlStr, { timeout: timeoutMs }, (res) => {
        res.resume();
        const code = res.statusCode || 0;
        resolve({
          reachable: code > 0 && code < 500,
          http_status: code,
          rtt_ms: Date.now() - start,
        });
      });
      req.on('timeout', () => {
        req.destroy();
        resolve({ reachable: false, http_status: 0, rtt_ms: null });
      });
      req.on('error', () => resolve({ reachable: false, http_status: 0, rtt_ms: null }));
    } catch {
      resolve({ reachable: false, http_status: 0, rtt_ms: null });
    }
  });
}

function probeCli(cmd: string): Promise<boolean> {
  return new Promise((resolve) => {
    const checker = process.platform === 'win32' ? 'where' : 'which';
    execFile(checker, [cmd], { timeout: 1500 }, (err, stdout) => {
      resolve(!err && Boolean(stdout && stdout.trim()));
    });
  });
}

function readInboxItems(limit = 25): Array<Record<string, unknown>> {
  const p = inboxPath();
  if (!fs.existsSync(p)) return [];
  try {
    const lines = fs
      .readFileSync(p, 'utf-8')
      .split(/\r?\n/)
      .filter((l) => l.trim());
    return lines
      .slice(-limit)
      .reverse()
      .map((l) => JSON.parse(l) as Record<string, unknown>);
  } catch {
    return [];
  }
}

export async function getPlannotatorStatus() {
  const [uiProbe, cliInstalled] = await Promise.all([
    probeUrl(PLANNOTATOR_URL),
    probeCli('plannotator'),
  ]);
  const items = readInboxItems(50);
  return {
    ok: true,
    bridge: 'EXCALIBUR_PLANNOTATOR_BRIDGE',
    upstream_repo: 'https://github.com/backnotprop/plannotator',
    official_site: 'https://plannotator.ai/',
    ui_url: PLANNOTATOR_URL,
    ui_live: uiProbe.reachable,
    http_status: uiProbe.http_status,
    rtt_ms: uiProbe.rtt_ms,
    cli_installed: cliInstalled,
    install_windows: 'irm https://plannotator.ai/install.ps1 | iex',
    install_unix: 'curl -fsSL https://plannotator.ai/install.sh | bash',
    surfaces: ['inbox', 'plan_review', 'code_review', 'html_artifacts'],
    supported_harnesses: SUPPORTED_HARNESSES,
    inbox_count: items.length,
    hitl_gate: 'ANYA_HUMAN_GATE',
    checked_utc: new Date().toISOString(),
  };
}

export const plannotatorBridgeRouter = express.Router();
plannotatorBridgeRouter.use(express.urlencoded({ extended: false }));

plannotatorBridgeRouter.get('/status', async (req, res) => {
  const st = await getPlannotatorStatus();
  res.setHeader('Cache-Control', 'no-store');
  if (req.headers['hx-request'] || req.query.format === 'html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const cls = st.ui_live ? 'ok' : 'warn';
    const label = st.ui_live ? `LIVE (${st.rtt_ms}ms)` : `INBOX READY (${st.inbox_count} queued)`;
    res
      .status(200)
      .send(
        `<div class="tier-row"><span class="dot ${cls}"></span><div><strong>Plannotator HITL Review Surface</strong><div class="dim">Inbox · Plan Review · Diff Annotation · ${st.supported_harnesses.length} Harnesses</div></div><span class="tier-state ${cls}">${esc(label)}</span></div>`,
      );
    return;
  }
  res.status(200).json(st);
});

plannotatorBridgeRouter.get('/inbox', (req, res) => {
  const items = readInboxItems(25);
  res.setHeader('Cache-Control', 'no-store');
  if (req.headers['hx-request'] || req.query.format === 'html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const rows = items.length
      ? items
          .map(
            (it) =>
              `<div class="tier-row"><span class="dot ok"></span><div><strong>${esc(it.title)}</strong><div class="dim">${esc(it.kind)} · ${esc(it.agent)} · ${esc(it.status)}</div></div><span class="tier-state ok">${esc(it.id)}</span></div>`,
          )
          .join('')
      : '<div class="dim">No pending Plannotator HITL review items.</div>';
    res.status(200).send(`<div class="tier-list">${rows}</div>`);
    return;
  }
  res.status(200).json({ ok: true, count: items.length, items });
});

plannotatorBridgeRouter.post('/submit', (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const title = String(body.title || '').trim();
  const kind = String(body.kind || 'plan').trim();
  const agent = String(body.agent || 'SIR_HELIOS').trim();
  const artifactPath = String(body.artifact_path || '').trim();
  const summary = String(body.summary || '').trim();

  if (!title) {
    res.status(400).json({ ok: false, error: 'title is required' });
    return;
  }
  if (SECRET_RE.test(`${title} ${artifactPath} ${summary}`)) {
    res.status(403).json({
      ok: false,
      blocked_by: 'SIR_GHOST',
      error: 'Credential/secret pattern detected — Plannotator submission refused.',
    });
    return;
  }

  const item = {
    id: `pln_${Date.now()}`,
    timestamp_utc: new Date().toISOString(),
    title,
    kind,
    agent,
    artifact_path: artifactPath,
    summary: summary.slice(0, 1200),
    status: 'AWAITING_HITL_ANNOTATION',
  };

  try {
    const p = inboxPath();
    fs.mkdirSync(path.dirname(p), { recursive: true });
    fs.appendFileSync(p, `${JSON.stringify(item)}\n`, 'utf-8');
  } catch {
    // non-fatal inbox write failure
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok: true, item });
});
