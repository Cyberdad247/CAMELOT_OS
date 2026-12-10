// SPDX-License-Identifier: MIT
// Vercel Serverless HTMX Fragment: Live Sovereign HUD Telemetry

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function handler(req, res) {
  const now = new Date().toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
  const tier = esc(req.query?.tier || 'VERCEL_EDGE_HYBRID');
  const gpu = esc(req.query?.gpu || 'PROBING');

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
}
