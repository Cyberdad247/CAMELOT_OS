// SPDX-License-Identifier: MIT
import express from 'express';
import { dispatchRune } from './runeDispatch';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

interface RuneEntry {
  knight: string;
  mode: string;
  glyph: string;
  detail: string;
}

const RUNE_MAP: Record<string, RuneEntry> = {
  '//BOOT': {
    knight: 'ANYA_OMEGA',
    mode: 'LIVING_NODE',
    glyph: '|🧠⊗(⚡💬)⟩ 🛡️[OFFLINE_BOOT] ⇢ 🏆[37/37_GREEN] ⟨Omega:Cybertronia|4GB_Cap|Gen_N⟩',
    detail:
      'Living-Node air-gap profile verified locally on Cybertronia (gen-0001 SHA-256, <8s cold boot).',
  },
  '//STATUS': {
    knight: 'SIR_HELIOS',
    mode: 'TELEMETRY',
    glyph: '|🧠⊗(👁️⚡)⟩ 📡[MESH_PROBE] ⇢ 🟢[CMD:3010|BIFROST:3001|MESH:8095] ⟨Omega:SpireSentinel⟩',
    detail: 'Served directly by Cybertronia Tier-1 Local Control Plane (:3010 Tailscale HTTPS).',
  },
  '//REFORGE': {
    knight: 'MERLIN_OMEGA',
    mode: 'DYNAMIC_SYNC',
    glyph:
      '|🧠⊗(🔄⚖️)⟩ 🧲[HUB_MANIFEST] ⇢ 🛡️[CRUCIBLE_5_GATE] ⇢ 🏆[ATOMIC_SWAP] ⟨Omega:VPS_Hub_KVM563⟩',
    detail:
      'Pulls SHA-256 delta from KVM563 :8095/api/v1/bootstrap/manifest, promotes gen-N, preserves gen-(N-1).',
  },
  '//QTSCRCPY': {
    knight: 'SIR_HEIMDALL',
    mode: 'KINETIC_MOBILE',
    glyph:
      '|🧠⊗(👁️📱)⟩ 🧲[QTSCRCPY] ⇢ 🔌[ADB_WIFI] ⇢ 📺[SCRCPY_SERVER_JAR] ⟨Omega:S26_Ultra|SM_S948U⟩',
    detail:
      'Wireless ADB TLS bridge + scrcpy-server.jar + reverse tcp:27183 + Termux :8022/:8765 hybrid link.',
  },
  '//PLAN': {
    knight: 'MERLIN_OMEGA',
    mode: 'ORACLE_TOT',
    glyph: '|🧠⊗(⚡💬)⟩ 🧭[TOT_DAG] ⇢ 📜[BLUEPRINT_TASKS_VERIFY] ⟨Omega:HiveIDE_v6|vMAX⟩',
    detail: 'Tree-of-Thought decomposition via Hive IDE v6.0 Sovereign Engineering Cartridge.',
  },
  '//HELIOS': {
    knight: 'SIR_HELIOS',
    mode: 'MACRO_AUDIT',
    glyph: '|🧠⊗(☀️🔍)⟩ 🛰️[HIGH_ALTITUDE] ⇢ 💎[VKG_CRYSTAL] ⟨Omega:SirHelios|CloudBrain⟩',
    detail:
      'High-altitude macroscopic audit anchored to WorldTree Root a0a4bfb9-e847-4c38-be39-7aee398f0795.',
  },
  '//HERMES': {
    knight: 'SIR_HERMES',
    mode: 'COMMANDER',
    glyph:
      '|🧠⊗(⚡🛰️)⟩ 🧲[COMMANDER_FABRIC] ⇢ 🧠[HERMES_COHORT] ⟨Omega:Hermes|LOCAL_FABRIC|WorldTree⟩',
    detail:
      'Executes against the local commander fabric; set RUNIC_ROUTER_URL to delegate to a remote control plane.',
  },
};

export const htmxHybridRouter = express.Router();
htmxHybridRouter.use(express.urlencoded({ extended: false }));

htmxHybridRouter.get('/hud', (req, res) => {
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const tier = esc(req.query.tier || 'TIER1_CYBERTRONIA_LOCAL');
  const gpu = esc(req.query.gpu || 'LOCAL_TAILSCALE_HTTPS');

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(`
<div class="hud-grid">
  <div class="hud-cell">
    <span class="hud-label">COUNCIL</span>
    <span class="hud-val gold">ANYA_Ω · SIR_HELIOS · MERLIN_Ω</span>
  </div>
  <div class="hud-cell">
    <span class="hud-label">ACTIVE TIER</span>
    <span class="hud-val ok">${tier}</span>
  </div>
  <div class="hud-cell">
    <span class="hud-label">WEBGPU ENGINE</span>
    <span class="hud-val">${gpu}</span>
  </div>
  <div class="hud-cell">
    <span class="hud-label">RAM ENVELOPE</span>
    <span class="hud-val">4GB NODE / 8GB HUB</span>
  </div>
  <div class="hud-cell">
    <span class="hud-label">TAILSCALE MESH</span>
    <span class="hud-val">CYB .224.52 ↔ HUB .180.18 ↔ S26 .246.126</span>
  </div>
  <div class="hud-cell">
    <span class="hud-label">SYNC STAMP</span>
    <span class="hud-val dim">${now}</span>
  </div>
</div>
`);
});

htmxHybridRouter.post('/rune', async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const rawCmd = String(body.rune || body.command || req.query.rune || '//STATUS').trim();
  const [token, ...rest] = rawCmd.split(/\s+/);
  const key = (token || '//STATUS').toUpperCase();
  const args = rest.join(' ');
  const entry: RuneEntry = RUNE_MAP[key] || {
    knight: 'ANYA_OMEGA',
    mode: 'SYMB_DISPATCH',
    glyph: `|🧠⊗(⚡💬)⟩ 🧲[DISPATCH] ⟨Omega:${esc(key.replace(/[^A-Z0-9_]/g, '') || 'INTENT')}⟩`,
    detail: `Dispatched directive "${esc(rawCmd)}" via Cybertronia Tier-1 Local Control Plane.`,
  };
  const dispatch = await dispatchRune(key, args);
  const ts = new Date().toISOString().slice(11, 19) + 'Z';
  const live = dispatch.status === 'LIVE';
  const note = live
    ? dispatch.source === 'REMOTE'
      ? 'Executed through RUNIC_ROUTER_URL.'
      : 'Executed locally on this Excalibur node.'
    : `Not executed: ${dispatch.error ?? dispatch.status}`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(`
<article class="rune-card">
  <div class="rune-card-head">
    <span class="badge gold">${esc(entry.knight)}</span>
    <span class="badge">${esc(entry.mode)}</span>
    <span class="badge ${live ? 'ok' : ''}">${esc(dispatch.status)}</span>
    <span class="dim">${ts}</span>
  </div>
  <div class="rune-cmd">${esc(key)}${args ? ' ' + esc(args) : ''}</div>
  <code class="symbolect">${esc(entry.glyph)}</code>
  <p class="rune-detail">${esc(entry.detail)}</p>
  <p class="rune-detail">${esc(note)}</p>
</article>
`);
});

htmxHybridRouter.get('/topology', (_req, res) => {
  const ts = new Date().toISOString().slice(11, 19) + 'Z';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(`
<div class="tier-list">
  <div class="tier-row" data-tier="cybertronia">
    <span class="dot ok" id="dot-cybertronia"></span>
    <div>
      <strong>Tier 1 · Cybertronia Living Node (LOCAL)</strong>
      <div class="dim">https://cybertronia.tailcd0c29.ts.net:3010 · 4GB Cap · Tailscale HTTPS</div>
    </div>
    <span class="tier-state ok" id="state-cybertronia">ONLINE (${ts})</span>
  </div>
  <div class="tier-row" data-tier="vercel">
    <span class="dot" id="dot-vercel"></span>
    <div>
      <strong>Tier 2 · Vercel Edge HTMX + KVM563 VPS Hub</strong>
      <div class="dim">excalibur-s26-orb.vercel.app ↔ 100.110.180.18 (:3001 / :8095) · 8GB Cap</div>
    </div>
    <span class="tier-state" id="state-vercel">FAILOVER</span>
  </div>
  <div class="tier-row" data-tier="termux">
    <span class="dot" id="dot-termux"></span>
    <div>
      <strong>Tier 3 · S26 Termux Local Sidecar & Direct SSH</strong>
      <div class="dim">127.0.0.1:8765 (on-device) · ssh s26-termux (100.106.246.126:8022)</div>
    </div>
    <span class="tier-state" id="state-termux">STANDBY</span>
  </div>
  <div class="tier-row" data-tier="webllm">
    <span class="dot" id="dot-webllm"></span>
    <div>
      <strong>Tier 4 · Browser WebGPU / WebLLM + Offline Outbox</strong>
      <div class="dim">Zero-network Island Mode inference + W3C WebMCP tool registry</div>
    </div>
    <span class="tier-state" id="state-webllm">READY</span>
  </div>
</div>
`);
});
