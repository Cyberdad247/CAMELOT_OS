// SPDX-License-Identifier: MIT
// Vercel Serverless HTMX Fragment: 4-Tier Hybrid Transport Matrix

export default function handler(req, res) {
  const ts = new Date().toISOString().slice(11, 19) + 'Z';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(`
<div class="tier-list">
  <div class="tier-row" data-tier="cybertronia">
    <span class="dot" id="dot-cybertronia"></span>
    <div>
      <strong>Tier 1 · Cybertronia Living Node</strong>
      <div class="dim">https://cybertronia.tailcd0c29.ts.net:3010 · 4GB Cap · Tailscale HTTPS</div>
    </div>
    <span class="tier-state" id="state-cybertronia">PROBING</span>
  </div>
  <div class="tier-row" data-tier="vercel">
    <span class="dot ok" id="dot-vercel"></span>
    <div>
      <strong>Tier 2 · Vercel Edge HTMX + KVM563 VPS Hub</strong>
      <div class="dim">excalibur-s26-orb.vercel.app ↔ 100.110.180.18 (:3001 / :8095) · 8GB Cap</div>
    </div>
    <span class="tier-state ok" id="state-vercel">ONLINE (${ts})</span>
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
      <strong>Tier 4 · Browser WebGPU / WebLLM + IndexedDB Outbox</strong>
      <div class="dim">Zero-network Island Mode inference + W3C WebMCP tool registry</div>
    </div>
    <span class="tier-state" id="state-webllm">READY</span>
  </div>
</div>
`);
}
