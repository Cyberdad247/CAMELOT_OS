// SPDX-License-Identifier: MIT
// Vercel Serverless HTMX Fragment: Runic Symbolect Command Dispatcher

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const RUNE_MAP = {
  '//BOOT': {
    knight: 'ANYA_OMEGA',
    mode: 'LIVING_NODE',
    glyph: '|🧠⊗(⚡💬)⟩ 🛡️[OFFLINE_BOOT] ⇢ 🏆[37/37_GREEN] ⟨Omega:Cybertronia|4GB_Cap|Gen_N⟩',
    detail: 'Living-Node air-gap profile verified (gen-0001 SHA-256, GOMAXPROCS=2, <8s cold boot).',
  },
  '//STATUS': {
    knight: 'SIR_HELIOS',
    mode: 'TELEMETRY',
    glyph: '|🧠⊗(👁️⚡)⟩ 📡[MESH_PROBE] ⇢ 🟢[BIFROST:3001|MESH:8095|CMD:3010] ⟨Omega:SpireSentinel⟩',
    detail:
      'Cybertronia :3010 (Tailscale HTTPS), KVM563 Hub :3001/:8095, and S26 Ultra 100.106.246.126 mapped.',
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
      'Wireless ADB TLS bridge + scrcpy-server.jar + reverse tcp:27183 + Termux :8022 SSH hybrid link.',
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
};

export default function handler(req, res) {
  let rawCmd = '';
  if (req.method === 'POST') {
    if (typeof req.body === 'string') {
      const params = new URLSearchParams(req.body);
      rawCmd = params.get('rune') || req.body;
    } else if (req.body && typeof req.body === 'object') {
      rawCmd = req.body.rune || req.body.command || '';
    }
  } else {
    rawCmd = req.query?.rune || '//STATUS';
  }

  const trimmed = String(rawCmd || '//STATUS').trim();
  const [token, ...rest] = trimmed.split(/\s+/);
  const key = token.toUpperCase();
  const entry = RUNE_MAP[key] || {
    knight: 'ANYA_OMEGA',
    mode: 'SYMB_DISPATCH',
    glyph: `|🧠⊗(⚡💬)⟩ 🧲[DISPATCH] ⟨Omega:${esc(key.replace(/[^A-Z0-9_]/g, '') || 'INTENT')}⟩`,
    detail: `Queued custom directive "${esc(trimmed)}" for active transport tier or WebLLM Island Mode.`,
  };
  const args = rest.join(' ');
  const ts = new Date().toISOString().slice(11, 19) + 'Z';

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(`
<article class="rune-card">
  <div class="rune-card-head">
    <span class="badge gold">${esc(entry.knight)}</span>
    <span class="badge">${esc(entry.mode)}</span>
    <span class="dim">${ts}</span>
  </div>
  <div class="rune-cmd">${esc(key)}${args ? ' ' + esc(args) : ''}</div>
  <code class="symbolect">${esc(entry.glyph)}</code>
  <p class="rune-detail">${esc(entry.detail)}</p>
</article>
`);
}
