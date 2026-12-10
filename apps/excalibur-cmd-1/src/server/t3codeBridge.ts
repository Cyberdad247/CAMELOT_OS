// SPDX-License-Identifier: MIT
// Unofficial Excalibur Command Center Bridge for T3 Code (https://github.com/pingdotgg/t3code)
// Controls local/Tailscale coding agents (Claude Code, Codex, OpenCode, Pi, Antigravity, ACP)
import { execFile } from 'child_process';
import fs from 'fs';
import http from 'http';
import https from 'https';
import path from 'path';
import express from 'express';

const T3_CODE_URL = process.env.T3_CODE_URL || 'http://127.0.0.1:3773';
const T3_TAILSCALE_URL = process.env.T3_TAILSCALE_URL || 'http://100.118.224.52:3773';
const SECRET_RE = /\b(secret|token|password|private_key)\b|sk-[a-zA-Z0-9_-]{16,}/i;

const SUPPORTED_AGENTS = [
  { id: 'claude-code', name: 'Claude Code', role: 'SIR_BORIS', acp: true },
  { id: 'codex', name: 'Codex CLI', role: 'SIR_CODEX', acp: true },
  { id: 'opencode', name: 'OpenCode', role: 'MULTI_MODEL', acp: true },
  { id: 'pi', name: 'Pi Coding Agent', role: 'SIR_PI', acp: true },
  { id: 'antigravity', name: 'Antigravity (agy)', role: 'SIR_HELIOS', acp: true },
];

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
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

function probeCliInstalled(cmd: string): Promise<boolean> {
  return new Promise((resolve) => {
    const checker = process.platform === 'win32' ? 'where' : 'which';
    execFile(checker, [cmd], { timeout: 1500 }, (err, stdout) => {
      resolve(!err && Boolean(stdout && stdout.trim()));
    });
  });
}

export async function getT3CodeStatus() {
  const [serverProbe, t3Cli] = await Promise.all([probeUrl(T3_CODE_URL), probeCliInstalled('t3')]);
  return {
    ok: true,
    bridge: 'EXCALIBUR_T3CODE_BRIDGE',
    unofficial_integration: true,
    upstream_repo: 'https://github.com/pingdotgg/t3code',
    local_url: T3_CODE_URL,
    tailscale_url: T3_TAILSCALE_URL,
    server_live: serverProbe.reachable,
    http_status: serverProbe.http_status,
    rtt_ms: serverProbe.rtt_ms,
    cli_installed: t3Cli,
    launch_command: t3Cli ? 't3' : 'npx t3@latest',
    install_windows: 'winget install T3Tools.T3Code',
    features: {
      per_thread_git_worktrees: true,
      mid_thread_agent_handoff: true,
      mobile_approval_tailscale: true,
      acp_protocol: true,
    },
    supported_agents: SUPPORTED_AGENTS,
    checked_utc: new Date().toISOString(),
  };
}

export const t3codeBridgeRouter = express.Router();
t3codeBridgeRouter.use(express.urlencoded({ extended: false }));

t3codeBridgeRouter.get('/status', async (req, res) => {
  const st = await getT3CodeStatus();
  res.setHeader('Cache-Control', 'no-store');
  if (req.headers['hx-request'] || req.query.format === 'html') {
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    const cls = st.server_live ? 'ok' : 'warn';
    const label = st.server_live ? `LIVE (${st.rtt_ms}ms)` : `STANDBY (${st.launch_command})`;
    res
      .status(200)
      .send(
        `<div class="tier-row"><span class="dot ${cls}"></span><div><strong>T3 Code Agent Control Plane (Unofficial Bridge)</strong><div class="dim">${esc(st.local_url)} · Tailscale: ${esc(st.tailscale_url)} · Agents: ${st.supported_agents.length}</div></div><span class="tier-state ${cls}">${esc(label)}</span></div>`,
      );
    return;
  }
  res.status(200).json(st);
});

t3codeBridgeRouter.get('/panel', async (_req, res) => {
  const st = await getT3CodeStatus();
  const rows = st.supported_agents
    .map(
      (a) =>
        `<div class="tier-row"><span class="dot ok"></span><div><strong>${esc(a.name)}</strong><div class="dim">Knight: ${esc(a.role)} · ACP Ready</div></div><span class="tier-state ok">${esc(a.id)}</span></div>`,
    )
    .join('');
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res
    .status(200)
    .send(
      `<div class="dim" style="margin-bottom:8px">Excalibur &harr; T3 Code Bridge: <strong class="${st.server_live ? 'ok' : 'gold'}">${st.server_live ? 'SERVER LIVE' : 'STANDBY'}</strong> · Launch: <code>${esc(st.launch_command)}</code></div><div class="tier-list">${rows}</div>`,
    );
});

t3codeBridgeRouter.post('/handoff', async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const agent = String(body.agent || 'claude-code').trim();
  const task = String(body.task || '').trim();
  const worktree = Boolean(body.worktree ?? true);

  if (!task) {
    res.status(400).json({ ok: false, error: 'task is required' });
    return;
  }
  if (SECRET_RE.test(task)) {
    res.status(403).json({
      ok: false,
      blocked_by: 'SIR_GHOST',
      error: 'Credential/secret pattern detected — handoff refused.',
    });
    return;
  }

  const receipt = {
    handoff_id: `t3h_${Date.now()}`,
    timestamp_utc: new Date().toISOString(),
    target_agent: agent,
    task,
    git_worktree: worktree,
    t3_endpoint: T3_CODE_URL,
    tailscale_url: T3_TAILSCALE_URL,
    status: 'QUEUED_FOR_T3CODE',
  };

  try {
    const repoRoot = path.resolve(process.cwd(), '..', '..');
    const logPath = path.join(repoRoot, '03_VAULT', 'runtime_state', 't3code_handoffs.jsonl');
    fs.mkdirSync(path.dirname(logPath), { recursive: true });
    fs.appendFileSync(logPath, `${JSON.stringify(receipt)}\n`, 'utf-8');
  } catch {
    // non-fatal audit log failure
  }

  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({ ok: true, receipt });
});
