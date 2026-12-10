// SPDX-License-Identifier: MIT
// Excalibur Live Tailscale Fleet — presentation only.
// All tailnet reads (peers, serve routes, probe ports) come from ./tailnet so the
// HTML, the JSON API, and the reachability probe can never disagree.
import express from 'express';
import { fetchTailscalePeers, fleetProbePorts } from './tailnet';
import { probeTcpPort } from './vpsHermes';

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export const tailscaleFleetRouter = express.Router();
tailscaleFleetRouter.use(express.urlencoded({ extended: false }));

tailscaleFleetRouter.get('/devices', async (req, res) => {
  const force = req.query.refresh === '1';
  const devices = await fetchTailscalePeers(force);
  const onlineCount = devices.filter((d) => d.online).length;
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    ok: true,
    total: devices.length,
    online: onlineCount,
    devices,
    checked_utc: new Date().toISOString(),
  });
});

tailscaleFleetRouter.get('/fleet', async (req, res) => {
  const force = req.query.refresh === '1';
  const devices = await fetchTailscalePeers(force);
  const onlineCount = devices.filter((d) => d.online).length;

  const rows = devices
    .map((d) => {
      const dotCls = d.online ? 'ok' : 'warn';
      const stateLabel = d.is_self ? 'SELF (ONLINE)' : d.online ? 'ONLINE' : 'OFFLINE';
      const safeId = d.id.replace(/[^a-z0-9_-]/g, '-');
      return `
      <div class="tier-row" style="grid-template-columns:12px 1fr auto auto;gap:8px">
        <span class="dot ${dotCls}"></span>
        <div>
          <strong>${esc(d.hostname)}</strong> <span class="dim">(${esc(d.os || 'mesh')})</span>
          <div class="dim">${esc(d.ip)}${d.dns_name ? ` · ${esc(d.dns_name)}` : ''}</div>
        </div>
        <span class="tier-state ${dotCls}" id="probe-${esc(safeId)}">${stateLabel}</span>
        <div style="display:flex;gap:4px">
          <button type="button" hx-post="/api/tailscale/probe" hx-vals='{"ip":"${esc(d.ip)}","os":"${esc(d.os)}"}' hx-target="#probe-${esc(safeId)}" hx-swap="innerHTML">Probe</button>
          <button type="button" hx-post="/api/pill/new" hx-vals='{"node":"${esc(d.hostname)}","platform":"${esc(d.platform_hint)}"}' hx-target="#qr-pill-slot" hx-swap="innerHTML">QR Pill</button>
        </div>
      </div>`;
    })
    .join('');

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(`
<div class="dim" style="margin-bottom:8px">Live Tailscale Fleet: <strong class="ok">${onlineCount}/${devices.length} online</strong> (auto-discovered via <code>tailscale status --json</code>)</div>
<div class="tier-list">${rows || '<div class="dim">No Tailscale peers discovered.</div>'}</div>
`);
});

tailscaleFleetRouter.post('/probe', async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const ip = String(body.ip || '').trim();
  if (!/^100\.\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(ip)) {
    res.status(400).send('<span class="warn">INVALID IP</span>');
    return;
  }
  // Ports come from the fabric legs (see tailnet.ts), not a local literal.
  const ports = fleetProbePorts();
  const results = await Promise.all(ports.map((p) => probeTcpPort(ip, p, 1200)));
  const open = results.filter((r) => r.reachable);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (open.length > 0) {
    const summary = open.map((r) => `:${r.port}(${r.rtt_ms}ms)`).join(' ');
    res.status(200).send(`<span class="ok">REACHABLE ${esc(summary)}</span>`);
  } else {
    res.status(200).send('<span class="warn">NO OPEN SVC PORTS</span>');
  }
});
