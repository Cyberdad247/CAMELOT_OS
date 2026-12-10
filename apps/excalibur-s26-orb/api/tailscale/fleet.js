// SPDX-License-Identifier: MIT
// Vercel Serverless HTMX Fragment: Full Tailscale Sovereign Fleet (All 9 Mesh Devices)

const FLEET = [
  {
    hostname: 'cybertronia',
    ip: '100.118.224.52',
    os: 'windows',
    platform: 'windows',
    online: true,
    role: 'Primary Living Node (:3010)',
  },
  {
    hostname: 'camelot-host',
    ip: '100.110.180.18',
    os: 'linux',
    platform: 'linux',
    online: true,
    role: 'Main Source VPS Hub KVM563 (:3001/:8095)',
  },
  {
    hostname: 'vashawns-s26-ultra',
    ip: '100.106.246.126',
    os: 'android',
    platform: 'termux',
    online: true,
    role: 'Excalibur S26 Ultra Sentinel',
  },
  {
    hostname: 'muse',
    ip: '100.80.15.18',
    os: 'linux',
    platform: 'linux',
    online: true,
    role: 'OpenMuse Agent Computer (Lukas Ω)',
  },
  {
    hostname: 'fathers-camelot',
    ip: '100.121.48.49',
    os: 'windows',
    platform: 'windows',
    online: false,
    role: 'Secondary Sovereign Windows Node',
  },
  {
    hostname: 'vashawn-fs-s24',
    ip: '100.91.129.2',
    os: 'android',
    platform: 'termux',
    online: false,
    role: 'Galaxy S24 Mobile Sentinel',
  },
  {
    hostname: 'rt7-titan-5g',
    ip: '100.75.1.91',
    os: 'android',
    platform: 'termux',
    online: false,
    role: 'RT7 Titan 5G Rugged Sentinel',
  },
  {
    hostname: 'macbook-pro-3',
    ip: '100.113.101.43',
    os: 'macOS',
    platform: 'linux',
    online: false,
    role: 'macOS Workstation (Exit Node)',
  },
  {
    hostname: 'lakesha',
    ip: '100.100.155.55',
    os: 'windows',
    platform: 'windows',
    online: false,
    role: 'Lakisha Voice OS Host',
  },
];

export default function handler(_req, res) {
  const onlineCount = FLEET.filter((d) => d.online).length;
  const rows = FLEET.map((d) => {
    const cls = d.online ? 'ok' : 'warn';
    return `
      <div class="tier-row" style="grid-template-columns:12px 1fr auto auto;gap:8px">
        <span class="dot ${cls}"></span>
        <div>
          <strong>${d.hostname}</strong> <span class="dim">(${d.os})</span>
          <div class="dim">${d.ip} · ${d.role}</div>
        </div>
        <span class="tier-state ${cls}">${d.online ? 'ONLINE' : 'STANDBY'}</span>
        <button type="button" hx-post="/api/pill/new" hx-vals='{"node":"${d.hostname}","platform":"${d.platform}"}' hx-target="#qr-pill-slot" hx-swap="innerHTML">QR Pill</button>
      </div>`;
  }).join('');

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(`
<div class="dim" style="margin-bottom:8px">Tailscale Sovereign Fleet: <strong class="ok">${onlineCount}/${FLEET.length} active</strong> (live per-peer probes available on Cybertronia :3010)</div>
<div class="tier-list">${rows}</div>
`);
}
