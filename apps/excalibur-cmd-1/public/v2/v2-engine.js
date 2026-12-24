// SPDX-License-Identifier: MIT
// Excalibur V2 Global Sovereign Engine — Vanilla ES6 + Bifrost Hologram + WebMCP + Persona Copilot

const BIFROST_NODES = [
  {
    id: 'camelot-host',
    name: 'camelot-host (VPS Hub)',
    ip: '100.110.180.18',
    role: 'Global PWA + Hermes Prime + Arch-Mage Council',
    knights: ['HERMES_PRIME', 'MERLIN_Ω', 'SIR_SENTINEL'],
    lat: 39.8,
    lon: -83.0,
    hub: true,
  },
  {
    id: 'cybertronia',
    name: 'cybertronia',
    ip: '100.118.224.52',
    role: 'Primary Windows Orchestrator + WorldTree Root',
    knights: ['LUKAS_Ω', 'SIR_HELIOS', 'ANYA_Ω', 'SIR_CODEX'],
    lat: 41.5,
    lon: -81.7,
    hub: false,
  },
  {
    id: 'vashawns-s26-ultra',
    name: 'vashawns-s26-ultra',
    ip: '100.106.246.126',
    role: 'Excalibur Mobile Edge (Adreno 840 WebGPU)',
    knights: ['SIR_HEIMDALL', 'SIR_HELIO'],
    lat: 34.0,
    lon: -118.2,
    hub: false,
  },
  {
    id: 'muse',
    name: 'muse',
    ip: '100.80.15.18',
    role: 'OpenMuse Autonomous Copilot Surface',
    knights: ['LUKAS_Ω', 'SIR_BORIS'],
    lat: 47.6,
    lon: -122.3,
    hub: false,
  },
  {
    id: 'lakesha',
    name: 'lakesha',
    ip: '100.100.155.55',
    role: 'Lakisha Voice OS & Multivoice Node',
    knights: ['LADY_LAKISHA', 'SIR_SONUS'],
    lat: 33.7,
    lon: -84.4,
    hub: false,
  },
  {
    id: 'macbook-pro-3',
    name: 'macbook-pro-3',
    ip: '100.113.101.43',
    role: 'Darwin Apple Silicon Workstation',
    knights: ['SIR_FORGE', 'LADY_AURELIA_Ω'],
    lat: 37.7,
    lon: -122.4,
    hub: false,
  },
];

let activeScope = new URLSearchParams(window.location.search).get('scope') || 'camelot-host';
if (!BIFROST_NODES.some((n) => n.id === activeScope)) activeScope = 'camelot-host';

const reducedMotion =
  window.matchMedia('(prefers-reduced-motion: reduce)').matches ||
  new URLSearchParams(window.location.search).get('shell') === 'classic';

function el(id) {
  return document.getElementById(id);
}

// 1. Live WebGPU / WebLLM Capability Probe
async function probeGpuCapabilities() {
  const pill = el('gpu-pill');
  if (!pill) return;
  if ('gpu' in navigator) {
    try {
      const adapter = await navigator.gpu.requestAdapter();
      pill.textContent = adapter ? 'WEBGPU + WEBLLM READY' : 'WEBGPU NO ADAPTER';
      return;
    } catch {
      // fall through
    }
  }
  pill.textContent = '2D CANVAS SAFE MODE';
}

// 2. Machine-Grouped Node Rail
function renderNodeRail() {
  const list = el('node-list');
  if (!list) return;
  list.innerHTML = '';
  for (const node of BIFROST_NODES) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `node-card${node.id === activeScope ? ' active' : ''}`;
    btn.setAttribute('role', 'option');
    btn.setAttribute('aria-selected', String(node.id === activeScope));
    btn.innerHTML = `
      <div class="node-row">
        <span class="node-name">${node.name}</span>
        <span class="node-ip">${node.ip}</span>
      </div>
      <div class="node-ip">${node.role}</div>
      <div class="knight-tags">${node.knights.map((k) => `<span class="ktag">${k}</span>`).join('')}</div>
    `;
    btn.addEventListener('click', () => selectScope(node.id));
    list.appendChild(btn);
  }
  const active = BIFROST_NODES.find((n) => n.id === activeScope) || BIFROST_NODES[0];
  if (el('scope-pill')) el('scope-pill').textContent = `SCOPE: ${active.id.toUpperCase()}`;
  if (el('hud-active-node')) el('hud-active-node').textContent = `${active.id} (${active.ip})`;
}

function selectScope(nodeId) {
  if (!BIFROST_NODES.some((n) => n.id === nodeId)) return;
  activeScope = nodeId;
  renderNodeRail();
}

// 3. Global Bifrost Bridge Hologram Canvas (Zero-Three.js, <10MB RAM, 60 FPS)
function startBifrostHologram() {
  const canvas = el('bifrost-hologram');
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (el('hologram-mode')) {
    el('hologram-mode').textContent = reducedMotion ? 'STATIC 2D MESH' : '60FPS BIFROST MESH';
  }

  let rotY = 0.4;
  let projectedNodes = [];

  function project(lat, lon, r, cx, cy, angle) {
    const phi = (90 - lat) * (Math.PI / 180);
    const theta = (lon + 180) * (Math.PI / 180) + angle;
    const x = -r * Math.sin(phi) * Math.cos(theta);
    const y = r * Math.cos(phi);
    const z = r * Math.sin(phi) * Math.sin(theta);
    const scale = 1 / (1 - z / (r * 3.4));
    return { x: cx + x * scale, y: cy - y * scale, z, visible: z > -r * 0.35 };
  }

  function draw() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, Math.floor(rect.width));
    const h = Math.max(240, Math.floor(rect.height));
    if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
      canvas.width = w * dpr;
      canvas.height = h * dpr;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = Math.min(w, h) * 0.36;

    // Subtle meridian & parallel wireframe
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.14)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();

    for (let lat = -60; lat <= 60; lat += 30) {
      ctx.beginPath();
      for (let lon = -180; lon <= 180; lon += 12) {
        const p = project(lat, lon, r, cx, cy, rotY);
        if (lon === -180) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    for (let lon = 0; lon < 180; lon += 30) {
      ctx.beginPath();
      for (let lat = -90; lat <= 90; lat += 10) {
        const p = project(lat, lon, r, cx, cy, rotY);
        if (lat === -90) ctx.moveTo(p.x, p.y);
        else ctx.lineTo(p.x, p.y);
      }
      ctx.stroke();
    }

    // Project live Bifrost nodes
    projectedNodes = BIFROST_NODES.map((n) => ({
      node: n,
      ...project(n.lat, n.lon, r, cx, cy, rotY),
    }));
    const hub = projectedNodes[0];

    // Draw Bifrost Bridge energy arcs from VPS Hub to every mesh node
    for (const item of projectedNodes.slice(1)) {
      const isSelected = item.node.id === activeScope;
      ctx.strokeStyle = isSelected ? '#D4AF37' : 'rgba(0, 229, 255, 0.45)';
      ctx.lineWidth = isSelected ? 2 : 1.1;
      const mx = (hub.x + item.x) * 0.5;
      const my = (hub.y + item.y) * 0.5 - 28;
      ctx.beginPath();
      ctx.moveTo(hub.x, hub.y);
      ctx.quadraticCurveTo(mx, my, item.x, item.y);
      ctx.stroke();
    }

    // Draw nodes & labels
    ctx.font = '10px ui-monospace, monospace';
    for (const item of projectedNodes) {
      const isSelected = item.node.id === activeScope;
      ctx.fillStyle = item.node.hub ? '#D4AF37' : isSelected ? '#D4AF37' : '#00E5FF';
      ctx.beginPath();
      ctx.arc(item.x, item.y, isSelected || item.node.hub ? 5.5 : 4, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = isSelected ? '#D4AF37' : '#F5F2EB';
      ctx.fillText(item.node.id, item.x + 8, item.y + 3);
    }

    if (!reducedMotion) {
      rotY += 0.0035;
      requestAnimationFrame(draw);
    }
  }

  canvas.addEventListener('click', (evt) => {
    const rect = canvas.getBoundingClientRect();
    const x = evt.clientX - rect.left;
    const y = evt.clientY - rect.top;
    let best = null;
    let bestDist = 34;
    for (const item of projectedNodes) {
      const d = Math.hypot(item.x - x, item.y - y);
      if (d < bestDist) {
        bestDist = d;
        best = item.node;
      }
    }
    if (best) selectScope(best.id);
  });

  draw();
}

// 4. Watchtower & Watchdog Live Polling
async function refreshWatchtower(method = 'GET') {
  const endpoint = method === 'POST' ? '/api/watchtower/probe' : '/api/watchtower/status';
  try {
    const resp = await fetch(endpoint, {
      method,
      headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
      body: method === 'POST' ? JSON.stringify({ targetScope: activeScope }) : undefined,
    });
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
    const data = await resp.json();

    const st = el('wt-status');
    if (st) {
      st.textContent = data.status;
      st.style.borderColor = data.ok ? '#22C55E' : '#EF4444';
      st.style.color = data.ok ? '#86EFAC' : '#FCA5A5';
    }
    if (el('wt-age')) {
      el('wt-age').textContent =
        `AGE: ${data.ageHours !== null ? data.ageHours.toFixed(2) + 'h' : '—'} / ${data.maxAgeHours}h`;
    }
    const alerts = el('wt-alerts');
    if (alerts) {
      if (data.degradedLeadKnights && data.degradedLeadKnights.length > 0) {
        alerts.style.display = 'block';
        alerts.textContent = `LEAD KNIGHT ALERTS: ${data.degradedLeadKnights.join(', ')}`;
      } else {
        alerts.style.display = 'none';
      }
    }
    const gatesEl = el('wt-gates');
    if (gatesEl) {
      gatesEl.innerHTML = (data.gates || [])
        .map(
          (g) =>
            `<div class="gate-row"><span><span class="${g.ok ? 'dot-ok' : 'dot-err'}">${g.ok ? '●' : '▲'}</span> ${g.name}</span><span>${g.leadKnight}</span></div>`,
        )
        .join('');
    }
    if (el('wt-lukas')) {
      el('wt-lukas').textContent = data.lukasNode
        ? `LUKAS_Ω: ${data.lukasNode.verdict} (${data.lukasNode.knightsPosted}/${data.lukasNode.knightsTotal} knights · sha=${data.lukasNode.archSha256 || '—'})`
        : 'LUKAS_Ω: awaiting local Cybertronia snapshot';
    }
    return data;
  } catch (err) {
    if (el('wt-status')) el('wt-status').textContent = 'OFFLINE';
    return { error: String(err) };
  }
}

// 5. Arch-Mage Council (VPS OpenCodex + OpenClaude + Bifrost)
async function refreshCouncil() {
  try {
    const resp = await fetch('/api/council/status');
    if (!resp.ok) return null;
    const data = await resp.json();
    if (el('council-count'))
      el('council-count').textContent = `${data.onlineCount}/${data.totalEngines} LIVE`;
    const list = el('council-engines');
    if (list) {
      list.innerHTML = (data.engines || [])
        .map(
          (e) =>
            `<div class="gate-row"><span><span class="${e.reachable ? 'dot-ok' : 'dot-warn'}">${e.reachable ? '●' : '○'}</span> ${e.label} :${e.port}</span><span>${e.reachable ? `${e.rttMs ?? 0}ms` : 'STANDBY'}</span></div>`,
        )
        .join('');
    }
    return data;
  } catch {
    return null;
  }
}

async function deliberateCouncil(directive) {
  const text = String(directive || '').trim();
  if (!text) return null;
  const out = el('council-output');
  if (out) out.textContent = 'Consulting Arch-Mage Council (VPS OpenCodex + OpenClaude)...';
  const resp = await fetch('/api/council/deliberate', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ directive: text, targetScope: activeScope, mode: 'architect' }),
  });
  const data = await resp.json();
  if (out)
    out.textContent = `[${data.deliberationId || 'COUNCIL'}] ${data.consensus || data.error || ''}`;
  return data;
}

// 6. Runic Dispatch
async function dispatchRune(rune) {
  const out = el('rune-output');
  if (out) out.textContent = `Dispatching ${rune} on scope ${activeScope}...`;
  try {
    const resp = await fetch('/api/htmx/rune', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ rune }).toString(),
    });
    const html = await resp.text();
    const tmp = document.createElement('div');
    tmp.innerHTML = html;
    if (out) out.textContent = tmp.textContent?.trim() || `${rune} dispatched.`;
    return { rune, status: resp.status };
  } catch (err) {
    if (out) out.textContent = `Dispatch error: ${String(err)}`;
    return { rune, error: String(err) };
  }
}

// 7. Samsung S26 Ultra QR Transfer Pill
async function mintS26QrPill() {
  const modal = el('qr-modal');
  if (modal) modal.classList.add('open');
  if (el('qr-meta'))
    el('qr-meta').textContent = `Minting transfer pill for scope=${activeScope}...`;
  const resp = await fetch('/api/pill/transfer', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      scope: activeScope,
      cartridge: 'excalibur-ecc',
      knight: 'MERLIN_OMEGA',
      shell: reducedMotion ? 'classic' : 'standard',
    }),
  });
  const pill = await resp.json();
  if (el('qr-meta'))
    el('qr-meta').textContent = `ID: ${pill.pill_id} · Scope: ${pill.scope} · Single-Use HMAC`;
  if (el('qr-svg-host')) el('qr-svg-host').innerHTML = pill.qr_svg || '';
  if (el('qr-url')) el('qr-url').textContent = pill.transfer_url || '';
  return pill;
}

// 8. Sir Muse + SKILLS Handshake
async function refreshSirMuse() {
  try {
    const resp = await fetch('/api/muse/status');
    if (!resp.ok) return null;
    const data = await resp.json();
    if (el('muse-status')) {
      el('muse-status').textContent = data.muse_reachable
        ? `MUSE LIVE (${data.muse_rtt_ms ?? 0}ms)`
        : 'MUSE VEIL READY';
    }
    if (el('muse-sparks')) {
      el('muse-sparks').textContent =
        `SPARKS: ${data.sealed_sparks_count || 0} · HS: ${data.active_handshakes_count || 0}`;
    }
    return data;
  } catch {
    return null;
  }
}

async function performSirMuseHandshake(knightId = 'MERLIN_OMEGA') {
  const out = el('muse-output');
  if (out) out.textContent = `Handshaking ${knightId} with SIR_MUSE + SKILLS (052fee28)...`;
  const resp = await fetch('/api/muse/handshake', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ knight_id: knightId }),
  });
  const data = await resp.json();
  if (out) {
    out.textContent = `${data.handshake_id || 'MUSE'} · ${data.status || 'OK'} · SKILLS=${(data.skills_cloudbrain_uuid || '').slice(0, 8)} · ${data.vfs_coordinate || ''}`;
  }
  void refreshSirMuse();
  return data;
}

// 9. WebMCP Global Typed Registry (Zero-Screenshot Agent Bridge)
window.__WEBMCP_REGISTRY = {
  version: '2.0.0-VMAX',
  listTools: () => [
    'list_nodes',
    'select_scope',
    'probe_watchtower',
    'deliberate_council',
    'mint_s26_qr_pill',
    'dispatch_rune',
    'handshake_sir_muse',
    'hermes_identity',
    'hermes_cohort',
    'hermes_chat',
    'hub_fabric',
  ],
  executeTool: async (name, args = {}) => {
    switch (name) {
      case 'list_nodes':
        return BIFROST_NODES;
      case 'select_scope':
        selectScope(args.nodeId || 'camelot-host');
        return { activeScope };
      case 'probe_watchtower':
        return refreshWatchtower('POST');
      case 'deliberate_council':
        return deliberateCouncil(args.directive || '//STATUS');
      case 'mint_s26_qr_pill':
        return mintS26QrPill();
      case 'dispatch_rune':
        return dispatchRune(args.rune || '//STATUS');
      case 'handshake_sir_muse':
        return performSirMuseHandshake(args.knightId || 'MERLIN_OMEGA');
      case 'hermes_identity':
        return (await refreshHermesKnight())?.identity ?? null;
      case 'hermes_cohort':
        return (await refreshHermesKnight())?.cohort ?? null;
      case 'hermes_chat':
        return sendHermesChat(args.message);
      case 'hub_fabric':
        return refreshHubFabric(args.node);
      default:
        throw new Error(`Unknown WebMCP tool: ${name}`);
    }
  },
};

// 9. Shadow-DOM Persona Copilot Drawer (Persona.js zero-framework pattern)
function mountPersonaCopilot() {
  const host = el('persona-copilot-host');
  if (!host || !host.attachShadow) return;
  const shadow = host.attachShadow({ mode: 'open' });
  shadow.innerHTML = `
    <style>
      .fab {
        position: fixed; right: 16px; bottom: 16px; z-index: 60;
        background: #D4AF37; color: #0A0A0B; border: 1px solid #D4AF37;
        font-family: ui-monospace, monospace; font-size: 11px; font-weight: 700;
        padding: 10px 14px; letter-spacing: 0.1em; cursor: pointer;
      }
      .drawer {
        position: fixed; right: 16px; bottom: 64px; z-index: 60;
        width: min(340px, calc(100vw - 32px));
        background: #121215; border: 1px solid #D4AF37; color: #F5F2EB;
        font-family: ui-monospace, monospace; font-size: 11px;
        display: none; flex-direction: column; padding: 12px; gap: 8px;
      }
      .drawer.open { display: flex; }
      .log { max-height: 150px; overflow-y: auto; background: #0A0A0B; padding: 8px; border: 1px solid #26262C; white-space: pre-wrap; }
      .row { display: flex; gap: 6px; }
      input { flex: 1; background: #0A0A0B; border: 1px solid #26262C; color: #F5F2EB; padding: 6px 8px; font-family: inherit; font-size: 11px; }
      button.send { background: #D4AF37; color: #0A0A0B; border: none; padding: 6px 10px; font-weight: 700; cursor: pointer; }
    </style>
    <div id="drawer" class="drawer">
      <div style="color:#D4AF37;font-weight:700;">MERLIN PERSONA // WEBMCP COPILOT</div>
      <div id="log" class="log">Bound to window.__WEBMCP_REGISTRY (11 tools). Enter directive or rune.</div>
      <div class="row">
        <input id="inp" placeholder="Ask Merlin or run //STATUS..." />
        <button id="send" class="send">SEND</button>
      </div>
    </div>
    <button id="fab" class="fab">MERLIN COPILOT</button>
  `;
  const drawer = shadow.getElementById('drawer');
  const log = shadow.getElementById('log');
  const inp = shadow.getElementById('inp');
  shadow.getElementById('fab').addEventListener('click', () => drawer.classList.toggle('open'));
  shadow.getElementById('send').addEventListener('click', async () => {
    const val = inp.value.trim();
    if (!val) return;
    inp.value = '';
    log.textContent = `> ${val}\nRouting via Arch-Mage Council...`;
    const res = val.startsWith('//') ? await dispatchRune(val) : await deliberateCouncil(val);
    log.textContent = `> ${val}\n${res?.consensus || JSON.stringify(res)}`;
  });
}

// Boot V2 Shell — AG-UI Live SSE + Sovereign DeskHub + Omni-Router
function renderOmniSnapshot(data) {
  const list = el('omni-knights');
  const pill = el('omni-law-pill');
  if (!list || !data) return;
  if (pill) {
    pill.textContent = data.zero_cost_sovereign_only
      ? `$0 SOVEREIGN · ${data.knights_audited || 0} PAIRS`
      : 'CLIENT PASSTHROUGH';
  }
  list.innerHTML = '';
  for (const d of data.directives || []) {
    const row = document.createElement('div');
    row.className = 'gate-row';
    const syncPct = Math.round(Number(d.duo_sync_score || 0) * 100);
    const redPct = d.token_reduction_pipeline?.estimated_reduction_pct ?? 79;
    row.innerHTML = `
      <span><strong style="color:var(--gold);">${d.knight_id}</strong> → ${d.model_name}</span>
      <span class="dot-ok">SYNC ${syncPct}% · -${redPct}% TOK · LV${d.pair_bond?.level ?? 1}</span>
    `;
    list.appendChild(row);
  }
}

function renderRedAlert(alert) {
  const alertBox = el('ia-red-alert');
  if (!alertBox) return;
  if (alert && Number(alert.failures_count || 0) > 0) {
    const firstV = Array.isArray(alert.violations) ? alert.violations[0] : null;
    alertBox.style.display = 'block';
    alertBox.textContent = `RED ALERT HITL (${alert.chief_griller || 'SIR_SOCRATES'} · ${alert.failures_count} violation): ${firstV ? `${firstV.probe} — ${firstV.evidence}` : alert.sweep_id}`;
  } else {
    alertBox.style.display = 'none';
  }
}

async function refreshOmniRouter() {
  try {
    const res = await fetch('/api/omnirouter/status', { cache: 'no-store' });
    const data = await res.json();
    renderOmniSnapshot(data);
    renderRedAlert(data.red_alert);
  } catch {
    const list = el('omni-knights');
    if (list)
      list.innerHTML =
        '<div class="gate-row"><span>Omni-Router awaiting VPS telemetry...</span></div>';
  }
}

function connectAgUiStream() {
  const agPill = el('agui-pill');
  if (typeof EventSource === 'undefined') {
    if (agPill) agPill.textContent = 'AG-UI: POLLING';
    void refreshOmniRouter();
    return;
  }
  const es = new EventSource('/api/ag-ui/stream');
  es.onopen = () => {
    if (agPill) agPill.textContent = 'AG-UI: LIVE SSE';
  };
  es.onmessage = (evt) => {
    try {
      const msg = JSON.parse(evt.data);
      if (msg.type === 'STATE_SNAPSHOT' || msg.type === 'STATE_DELTA') {
        renderOmniSnapshot(msg.snapshot);
      } else if (msg.type === 'CUSTOM' && msg.name === 'RED_ALERT_HITL') {
        renderRedAlert(msg.value);
      }
    } catch {
      // ignore malformed frame
    }
  };
  es.onerror = () => {
    if (agPill) agPill.textContent = 'AG-UI: RECONNECTING';
  };
}

async function launchSovereignDeskHub() {
  const out = el('rune-output');
  if (out)
    out.textContent = `Resolving Sovereign Tailnet CrossDesk DeskHub session for ${activeScope}...`;
  try {
    const res = await fetch(`/api/ag-ui/deskhub?node=${encodeURIComponent(activeScope)}`, {
      cache: 'no-store',
    });
    const d = await res.json();
    if (out) {
      out.textContent = `[CROSSDESK SOVEREIGN TAILNET]\nNode: ${d.node} (${d.tailscale_ip} · ${d.os})\nSignaling Hub: ${d.signaling_hub}\nTransport: ${d.transport}\nPublic Relay Blocked: ${d.public_relay_blocked} (Zero third-party crossdesk.cn)`;
    }
  } catch (err) {
    if (out) out.textContent = `DeskHub probe error: ${String(err)}`;
  }
}

el('btn-deskhub')?.addEventListener('click', () => void launchSovereignDeskHub());
el('btn-copy-omni')?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText('http://127.0.0.1:20128/v1');
    const b = el('btn-copy-omni');
    if (b) {
      b.textContent = 'COPIED ✓';
      setTimeout(() => {
        b.textContent = 'COPY :20128/V1';
      }, 1500);
    }
  } catch {
    // ignore clipboard restrictions
  }
});

async function refreshSignOffInbox() {
  const list = el('signoff-list');
  const hp = el('herdr-pill');
  if (!list) return;
  try {
    const res = await fetch('/api/ag-ui/signoff', { cache: 'no-store' });
    const data = await res.json();
    if (hp) {
      hp.textContent = data.herdr_runtime_installed
        ? `HERDR: READY · ${data.pending_count || 0} PENDING`
        : `SIGNOFF: ${data.pending_count || 0} PENDING`;
    }
    list.innerHTML = '';
    for (const item of data.items || []) {
      const row = document.createElement('div');
      row.className = 'gate-row';
      row.style.flexDirection = 'column';
      row.style.alignItems = 'stretch';
      row.style.gap = '6px';
      const isPending = item.status === 'PENDING_SOVEREIGN_SIGNOFF';
      row.innerHTML = `
        <div class="node-row">
          <span><strong style="color:var(--gold);">${item.id}</strong> · ${item.knight_id}</span>
          <span class="${isPending ? 'dot-warn' : item.status === 'SIGNED_OFF' ? 'dot-ok' : 'dot-err'}">${item.status}</span>
        </div>
        <div class="node-ip">${item.title}</div>
        ${isPending ? `<div style="display:flex;gap:6px;"><button type="button" class="primary" data-so-ok="${item.id}" style="min-height:26px;padding:4px 8px;">SIGN OFF ✓</button><button type="button" data-so-no="${item.id}" style="min-height:26px;padding:4px 8px;">REJECT ✕</button></div>` : ''}
      `;
      list.appendChild(row);
    }
    list.querySelectorAll('[data-so-ok]').forEach((b) => {
      b.addEventListener('click', async () => {
        await fetch(`/api/ag-ui/signoff/${b.getAttribute('data-so-ok')}/approve`, {
          method: 'POST',
        });
        void refreshSignOffInbox();
      });
    });
    list.querySelectorAll('[data-so-no]').forEach((b) => {
      b.addEventListener('click', async () => {
        await fetch(`/api/ag-ui/signoff/${b.getAttribute('data-so-no')}/reject`, {
          method: 'POST',
        });
        void refreshSignOffInbox();
      });
    });
  } catch {
    list.innerHTML = '<div class="gate-row"><span>Sign-off inbox awaiting VPS...</span></div>';
  }
}

// 10. Sir Hermes Commander + CloudBrain Cohort (knight-scoped, no iframe)
async function refreshHermesKnight() {
  const pill = el('hermes-status');
  try {
    const [idResp, cohortResp] = await Promise.all([
      fetch('/api/knights/hermes/identity', { cache: 'no-store' }),
      fetch('/api/knights/hermes/cohort', { cache: 'no-store' }),
    ]);
    if (!idResp.ok || !cohortResp.ok) throw new Error(`HTTP ${idResp.status}/${cohortResp.status}`);
    const identity = await idResp.json();
    const cohort = await cohortResp.json();

    if (pill) {
      const synced = cohort.sync_status === 'CLOUDBRAIN_COHORT_SYNCHRONIZED';
      pill.textContent = synced ? 'SYNCED' : 'PARTIAL';
      pill.style.borderColor = synced ? '#22C55E' : '#F59E0B';
      pill.style.color = synced ? '#86EFAC' : '#FCD34D';
    }
    if (el('hermes-identity')) {
      el('hermes-identity').textContent = `${identity.rune} · ${identity.cloudbrain_uuid.slice(0, 8)}`;
    }
    if (el('hermes-gen')) {
      el('hermes-gen').textContent = `GEN ${cohort.evolution_generation ?? '—'}`;
    }
    if (el('hermes-outbox')) {
      el('hermes-outbox').textContent = `OUTBOX: ${cohort.outbox_pending ?? 0} PENDING`;
    }

    const list = el('hermes-cohort');
    if (list) {
      list.innerHTML = (cohort.nodes || [])
        .map(
          (node) =>
            `<div class="gate-row"><span><span class="${node.tissue === 'live' ? 'dot-ok' : 'dot-warn'}">${node.tissue === 'live' ? '●' : '○'}</span> ${node.id}</span><span>${node.evolution_generation != null ? `GEN ${node.evolution_generation}` : '—'}</span></div>`,
        )
        .join('');
    }
    return { identity, cohort };
  } catch {
    if (pill) pill.textContent = 'OFFLINE';
    return null;
  }
}

async function refreshHubFabric(nodeId) {
  const pill = el('fabric-status');
  const query = nodeId ? `?node=${encodeURIComponent(nodeId)}` : '';
  try {
    const resp = await fetch(`/api/fabric/status${query}`, { cache: 'no-store' });
    const data = await resp.json();
    if (!resp.ok) {
      if (pill) pill.textContent = data.error || 'ERROR';
      return data;
    }

    const ok = data.up_count > 0;
    if (pill) {
      pill.textContent = ok ? 'ONLINE' : 'OFFLINE';
      pill.style.borderColor = ok ? '#22C55E' : '#EF4444';
      pill.style.color = ok ? '#86EFAC' : '#FCA5A5';
    }
    if (el('fabric-up')) el('fabric-up').textContent = `${data.up_count}/${data.total_legs}`;
    if (el('fabric-scope')) {
      el('fabric-scope').textContent = `SCOPE: ${data.scope} · ${data.node.host}`;
    }

    const list = el('fabric-legs');
    if (list) {
      list.innerHTML = (data.legs || [])
        .map(
          (leg) =>
            `<div class="gate-row"><span><span class="${leg.reachable ? 'dot-ok' : 'dot-warn'}">${leg.reachable ? '●' : '○'}</span> ${leg.name} :${leg.port}</span><span class="node-ip">${leg.reachable ? `${leg.rtt_ms}ms` : 'UNREACHABLE'}</span></div>`,
        )
        .join('');
    }
    return data;
  } catch (err) {
    if (pill) pill.textContent = 'OFFLINE';
    return null;
  }
}

function appendHermesChat(role, text) {
  const log = el('hermes-chat-log');
  if (!log) return;
  const row = document.createElement('div');
  row.style.marginBottom = '4px';
  const who = document.createElement('strong');
  who.textContent = role === 'user' ? 'YOU: ' : 'HERMES: ';
  who.style.color = role === 'user' ? '#93C5FD' : '#D4AF37';
  const body = document.createElement('span');
  body.textContent = text;
  row.append(who, body);
  log.appendChild(row);
  log.scrollTop = log.scrollHeight;
}

async function refreshHermesChatStatus() {
  const pill = el('hermes-chat-status');
  if (!pill) return;
  try {
    const resp = await fetch('/api/knights/hermes/chat/status', { cache: 'no-store' });
    const data = await resp.json();
    pill.textContent = data.configured ? 'READY' : 'UNCONFIGURED';
    pill.style.borderColor = data.configured ? '#22C55E' : '#F59E0B';
    pill.style.color = data.configured ? '#86EFAC' : '#FCD34D';
  } catch {
    pill.textContent = 'OFFLINE';
  }
}

async function sendHermesChat(message) {
  const input = el('hermes-chat-input');
  const text = String(message ?? input?.value ?? '').trim();
  if (!text) return null;
  if (input) input.value = '';
  appendHermesChat('user', text);

  const btn = el('hermes-chat-send');
  if (btn) {
    btn.disabled = true;
    btn.textContent = '…';
  }
  try {
    const resp = await fetch('/api/knights/hermes/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text }),
    });
    const data = await resp.json().catch(() => ({}));
    if (!resp.ok) {
      appendHermesChat(
        'hermes',
        data.error === 'CHAT_UNCONFIGURED'
          ? 'Chat is not configured: set HERMES_API_KEY on the Excalibur node.'
          : `${data.error || 'CHAT_ERROR'}${data.message ? ` — ${data.message}` : ''}`,
      );
      return data;
    }
    appendHermesChat('hermes', data.reply);
    return data;
  } catch (err) {
    appendHermesChat('hermes', `Link error: ${String(err)}`);
    return null;
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.textContent = 'SEND';
    }
  }
}

el('hermes-chat-form')?.addEventListener('submit', (evt) => {
  evt.preventDefault();
  void sendHermesChat();
});

async function refreshMobileEdge() {
  const pill = el('mobile-edge-pill');
  const deviceLine = el('mobile-edge-device');
  const host = el('mobile-edge-apps');
  try {
    const resp = await fetch('/api/mobile/edge/status', { cache: 'no-store' });
    const data = await resp.json();
    const online = Boolean(data.ok && data.connected);
    if (pill) {
      pill.textContent = online ? 'ONLINE' : data.error || 'OFFLINE';
      pill.style.borderColor = online ? '#22C55E' : '#EF4444';
      pill.style.color = online ? '#86EFAC' : '#FCA5A5';
    }
    if (deviceLine) {
      if (online && data.device) {
        const model = data.device.model || data.device.serial;
        const android = data.device.android ? ` · Android ${data.device.android}` : '';
        deviceLine.textContent = `${model}${android} · ${data.serial}`;
      } else {
        deviceLine.textContent = `S26 edge offline: ${data.error || resp.status}`;
      }
    }
    if (host) {
      host.innerHTML = '';
      for (const app of data.apps || []) {
        const row = document.createElement('div');
        row.className = 'gate-row';
        const left = document.createElement('span');
        const dot = document.createElement('span');
        dot.className = app.installed ? 'dot-ok' : 'dot-warn';
        dot.textContent = app.installed ? '●' : '○';
        const version = app.installed ? app.versionName || 'installed' : 'not installed';
        left.append(dot, document.createTextNode(` ${app.label} · ${version}`));
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'pill';
        btn.textContent = app.id === 'jarvis' ? 'ASSIST' : 'OPEN';
        btn.disabled = !online || !app.installed;
        btn.addEventListener('click', () =>
          void launchMobileEdgeApp(app.id, app.id === 'jarvis' ? 'assist' : 'launch'),
        );
        row.append(left, btn);
        host.appendChild(row);
      }
    }
    return data;
  } catch (err) {
    if (pill) {
      pill.textContent = 'OFFLINE';
      pill.style.borderColor = '#EF4444';
      pill.style.color = '#FCA5A5';
    }
    if (deviceLine) deviceLine.textContent = `S26 edge error: ${String(err)}`;
    return null;
  }
}

async function launchMobileEdgeApp(appId, action) {
  const deviceLine = el('mobile-edge-device');
  try {
    const resp = await fetch('/api/mobile/edge/launch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ app: appId, action }),
    });
    const data = await resp.json();
    if (!resp.ok || !data.ok) {
      if (deviceLine) deviceLine.textContent = `Launch failed: ${data.error || resp.status}`;
      return data;
    }
    if (deviceLine) {
      deviceLine.textContent = `Sent ${action} to ${data.package} on ${data.serial || 'S26'}`;
    }
    return data;
  } catch (err) {
    if (deviceLine) deviceLine.textContent = `Launch error: ${String(err)}`;
    return null;
  }
}

renderNodeRail();
void probeGpuCapabilities();
startBifrostHologram();
void refreshWatchtower('GET');
void refreshCouncil();
void refreshSirMuse();
void refreshHermesKnight();
void refreshHermesChatStatus();
void refreshHubFabric();
void refreshMobileEdge();
void refreshSignOffInbox();
connectAgUiStream();
mountPersonaCopilot();
setInterval(() => {
  void refreshWatchtower('GET');
}, 15_000);

el('btn-probe-wt')?.addEventListener('click', () => void refreshWatchtower('POST'));
el('btn-mobile-refresh')?.addEventListener('click', () => void refreshMobileEdge());
el('btn-s26-qr')?.addEventListener('click', () => void mintS26QrPill());
el('btn-qr-close')?.addEventListener('click', () => el('qr-modal')?.classList.remove('open'));
el('btn-muse-handshake')?.addEventListener('click', () => {
  const node = BIFROST_NODES.find((n) => n.id === activeScope) || BIFROST_NODES[0];
  const lead = (node.knights[0] || 'MERLIN_OMEGA').replace('Ω', 'OMEGA');
  void performSirMuseHandshake(lead);
});
el('btn-council-run')?.addEventListener('click', () => {
  const inp = el('council-input');
  if (inp) void deliberateCouncil(inp.value);
});
document.querySelectorAll('[data-rune]').forEach((btn) => {
  btn.addEventListener('click', () => void dispatchRune(btn.getAttribute('data-rune')));
});

// 1.5-Second Hold-to-Confirm Iron Gate on //REFORGE
const holdBtn = el('btn-hold-reforge');
if (holdBtn) {
  let holdTimer = null;
  const cancelHold = () => {
    if (holdTimer) {
      clearTimeout(holdTimer);
      holdTimer = null;
      holdBtn.textContent = 'HOLD 1.5s //REFORGE';
    }
  };
  const startHold = () => {
    holdBtn.textContent = 'ARMING IRON GATE...';
    holdTimer = setTimeout(() => {
      holdTimer = null;
      holdBtn.textContent = '✓ //REFORGE CLEARED';
      void dispatchRune('//REFORGE');
      setTimeout(() => {
        holdBtn.textContent = 'HOLD 1.5s //REFORGE';
      }, 1800);
    }, 1500);
  };
  holdBtn.addEventListener('pointerdown', startHold);
  holdBtn.addEventListener('pointerup', cancelHold);
  holdBtn.addEventListener('pointerleave', cancelHold);
}
