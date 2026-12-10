// SPDX-License-Identifier: MIT
// Vercel Serverless Function: Offline Inline-SVG QR Pill Minter (Parity with Cybertronia :3010)
import crypto from 'crypto';
import QRCode from 'qrcode';

const CYBERTRONIA_BASE =
  process.env.EXCALIBUR_PUBLIC_URL || 'https://cybertronia.tailcd0c29.ts.net:3010';
const PILL_SECRET = process.env.CAMELOT_PILL_HMAC_SECRET || crypto.randomBytes(32).toString('hex');

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default async function handler(req, res) {
  let rawNode = 's26-ultra';
  let rawPlatform = 'termux';

  if (req.method === 'POST') {
    if (typeof req.body === 'string') {
      const p = new URLSearchParams(req.body);
      rawNode = p.get('node') || rawNode;
      rawPlatform = p.get('platform') || rawPlatform;
    } else if (req.body && typeof req.body === 'object') {
      rawNode = req.body.node || rawNode;
      rawPlatform = req.body.platform || rawPlatform;
    }
  } else {
    rawNode = req.query?.node || rawNode;
    rawPlatform = req.query?.platform || rawPlatform;
  }

  const nodeName =
    String(rawNode)
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .slice(0, 32) || 'new-node';
  const platform = rawPlatform === 'linux' || rawPlatform === 'windows' ? rawPlatform : 'termux';

  const pillId = `pill-${crypto.randomBytes(6).toString('hex')}`;
  const nowMs = Date.now();
  const expiresAtMs = nowMs + 15 * 60 * 1000;
  const payloadB64 = Buffer.from(
    JSON.stringify({ id: pillId, node: nodeName, platform, exp: expiresAtMs, single_use: true }),
    'utf-8',
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', PILL_SECRET)
    .update(payloadB64)
    .digest('base64url')
    .slice(0, 32);
  const token = `${payloadB64}.${sig}`;

  const hybridUrl = `${CYBERTRONIA_BASE}/api/pill/claim/${pillId}?t=${encodeURIComponent(token)}`;
  const installUrl = `${CYBERTRONIA_BASE}/api/pill/install/${pillId}?t=${encodeURIComponent(token)}`;
  const installCmd =
    platform === 'windows' ? `irm "${installUrl}" | iex` : `curl -sk "${installUrl}" | bash`;

  const pill = {
    pill_id: pillId,
    node_name: nodeName,
    platform,
    issued_utc: new Date(nowMs).toISOString(),
    expires_utc: new Date(expiresAtMs).toISOString(),
    token,
    single_use: true,
    target_url: hybridUrl,
    install_cmd: installCmd,
  };

  const wantsHtmx = Boolean(req.headers['hx-request']) || req.query?.format === 'html';
  res.setHeader('Cache-Control', 'no-store');
  if (!wantsHtmx) {
    res.status(200).json({ ok: true, pill });
    return;
  }

  const qrSvg = await QRCode.toString(hybridUrl, {
    type: 'svg',
    width: 150,
    margin: 1,
    color: { dark: '#D4AF37', light: '#07080B' },
  });

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.status(200).send(`
<div class="rune-card" style="display:grid;grid-template-columns:auto 1fr;gap:12px;align-items:center">
  <div style="width:150px;height:150px;border:1px solid #d4af37;background:#07080b;overflow:hidden">${qrSvg}</div>
  <div>
    <div class="rune-card-head">
      <span class="badge gold">QR PILL · ${esc(pill.node_name)}</span>
      <span class="badge">${esc(pill.platform.toUpperCase())}</span>
      <span class="badge ok">SINGLE-USE · VERCEL EDGE</span>
      <span class="dim">TTL 15m · Offline SVG</span>
    </div>
    <div class="dim">Scan to launch Hybrid PWA or run bootstrap on target node:</div>
    <code class="symbolect">${esc(pill.install_cmd)}</code>
    <div class="nav-links" style="margin-top:6px">
      <a href="${esc(pill.target_url)}" target="_blank">Open Cybertronia Hybrid</a>
    </div>
  </div>
</div>
`);
}
