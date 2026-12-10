// SPDX-License-Identifier: MIT
// Excalibur Live Tailscale Fleet Discovery & Direct Reachability Prober
import { execFile } from 'child_process';
import net from 'net';
import express from 'express';

export interface TailscalePeerInfo {
  id: string;
  hostname: string;
  dns_name: string;
  ip: string;
  os: string;
  online: boolean;
  is_self: boolean;
  exit_node_option: boolean;
  last_seen: string | null;
  platform_hint: 'termux' | 'linux' | 'windows';
}

const CACHE_TTL_MS = 15_000;
let cachedPeers: TailscalePeerInfo[] | null = null;
let cacheAtMs = 0;

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function inferPlatform(osName: string): 'termux' | 'linux' | 'windows' {
  const low = (osName || '').toLowerCase();
  if (low.includes('android')) return 'termux';
  if (low.includes('win')) return 'windows';
  return 'linux';
}

function probeTcpPort(
  host: string,
  port: number,
  timeoutMs = 1200,
): Promise<{ port: number; open: boolean; rtt_ms: number | null }> {
  return new Promise((resolve) => {
    const start = Date.now();
    const sock = new net.Socket();
    let settled = false;
    const finish = (open: boolean) => {
      if (settled) return;
      settled = true;
      sock.destroy();
      resolve({ port, open, rtt_ms: open ? Date.now() - start : null });
    };
    sock.setTimeout(timeoutMs);
    sock.once('connect', () => finish(true));
    sock.once('timeout', () => finish(false));
    sock.once('error', () => finish(false));
    sock.connect(port, host);
  });
}

export function fetchTailscalePeers(forceRefresh = false): Promise<TailscalePeerInfo[]> {
  if (!forceRefresh && cachedPeers && Date.now() - cacheAtMs < CACHE_TTL_MS) {
    return Promise.resolve(cachedPeers);
  }
  return new Promise((resolve) => {
    execFile(
      'tailscale',
      ['status', '--json'],
      { timeout: 5000, maxBuffer: 2 * 1024 * 1024 },
      (err, stdout) => {
        if (err || !stdout) {
          resolve(cachedPeers || []);
          return;
        }
        try {
          const data = JSON.parse(stdout);
          const list: TailscalePeerInfo[] = [];

          if (data.Self) {
            const s = data.Self;
            const ip = (s.TailscaleIPs || [])[0] || '';
            const host = s.HostName || 'cybertronia';
            list.push({
              id: host.toLowerCase(),
              hostname: host,
              dns_name: (s.DNSName || '').replace(/\.$/, ''),
              ip,
              os: s.OS || 'windows',
              online: true,
              is_self: true,
              exit_node_option: Boolean(s.ExitNodeOption),
              last_seen: null,
              platform_hint: inferPlatform(s.OS || 'windows'),
            });
          }

          const peers = data.Peer || {};
          for (const key of Object.keys(peers)) {
            const p = peers[key];
            const ip = (p.TailscaleIPs || [])[0] || '';
            if (!ip) continue;
            const host = p.HostName || key;
            list.push({
              id: host.toLowerCase(),
              hostname: host,
              dns_name: (p.DNSName || '').replace(/\.$/, ''),
              ip,
              os: p.OS || 'unknown',
              online: Boolean(p.Online),
              is_self: false,
              exit_node_option: Boolean(p.ExitNodeOption),
              last_seen: p.LastSeen || null,
              platform_hint: inferPlatform(p.OS || ''),
            });
          }

          list.sort(
            (a, b) => Number(b.online) - Number(a.online) || a.hostname.localeCompare(b.hostname),
          );
          cachedPeers = list;
          cacheAtMs = Date.now();
          resolve(list);
        } catch {
          resolve(cachedPeers || []);
        }
      },
    );
  });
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
          <div class="dim">${esc(d.ip)}${d.dns_name ? ' · ' + esc(d.dns_name) : ''}</div>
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
  const ports = [3010, 3001, 8095, 8022, 22];
  const results = await Promise.all(ports.map((p) => probeTcpPort(ip, p, 1200)));
  const open = results.filter((r) => r.open);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  if (open.length > 0) {
    const summary = open.map((r) => `:${r.port}(${r.rtt_ms}ms)`).join(' ');
    res.status(200).send(`<span class="ok">REACHABLE ${esc(summary)}</span>`);
  } else {
    res.status(200).send('<span class="warn">NO OPEN SVC PORTS</span>');
  }
});
