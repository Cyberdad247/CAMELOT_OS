// SPDX-License-Identifier: MIT
// Vercel Serverless HTMX Fragment: Bifrost Bridge Control Panel (Parity with Cybertronia :3010)

export default function handler(_req, res) {
  const ts = new Date().toISOString().slice(11, 19) + 'Z';
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(`
<div class="dim" style="margin-bottom:8px">Bifrost Bridge: <strong class="ok">EDGE + TAILNET MESH</strong> · Co-Governors: <strong class="gold">HERMES_PRIME &amp; SIR_HEIMDALL</strong> (${ts})</div>
<div class="tier-list">
  <div class="tier-row">
    <span class="dot ok"></span>
    <div><strong>Bifrost Go Sidecar (:8011)</strong><div class="dim">http://127.0.0.1:8011/health · Cybertronia Flash Cache</div></div>
    <span class="tier-state ok">TAILNET LOCAL</span>
  </div>
  <div class="tier-row">
    <span class="dot ok"></span>
    <div><strong>KVM563 Bifrost Gateway (:3001)</strong><div class="dim">http://100.110.180.18:3001/health · 8GB Sovereign Hub</div></div>
    <span class="tier-state ok">24/7 HUB</span>
  </div>
  <div class="tier-row">
    <span class="dot ok"></span>
    <div><strong>Morgana Bridge (:8001) &amp; CLIProxyAPI (:8080)</strong><div class="dim">Auth-protected local inference &amp; zero-burn routing</div></div>
    <span class="tier-state ok">WIRED</span>
  </div>
</div>
`);
}
