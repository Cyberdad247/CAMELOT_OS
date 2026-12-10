// SPDX-License-Identifier: MIT
// Camelot-OS Stateless HMAC QR Pill Delivery System + Persistent Nonce Burn Log
import crypto from 'crypto';
import fs from 'fs';
import os from 'os';
import path from 'path';
import express from 'express';
import QRCode from 'qrcode';

export interface OnboardingPill {
  pill_id: string;
  node_name: string;
  platform: 'termux' | 'linux' | 'windows';
  issued_utc: string;
  expires_at_ms: number;
  expires_utc: string;
  token: string;
  claim_url: string;
  install_url: string;
  install_cmd: string;
  single_use: boolean;
}

const DEFAULT_TTL_MS = 15 * 60 * 1000; // 15 minutes
const CYBERTRONIA_BASE =
  process.env.EXCALIBUR_PUBLIC_URL || 'https://cybertronia.tailcd0c29.ts.net:3010';
const PILL_SECRET = process.env.CAMELOT_PILL_HMAC_SECRET || crypto.randomBytes(32).toString('hex');
const BURN_LOG_PATH = path.join(process.cwd(), 'data', 'burned_pills.json');

function esc(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function readLocalPubkey(): string {
  try {
    const pubPath = path.join(os.homedir(), '.ssh', 'id_ed25519.pub');
    if (fs.existsSync(pubPath)) {
      return fs.readFileSync(pubPath, 'utf-8').trim();
    }
  } catch {
    // Fallback empty
  }
  return '';
}

function loadBurnedNonces(): Record<string, number> {
  try {
    if (!fs.existsSync(BURN_LOG_PATH)) return {};
    const parsed = JSON.parse(fs.readFileSync(BURN_LOG_PATH, 'utf-8')) as Record<string, number>;
    const now = Date.now();
    const active: Record<string, number> = {};
    for (const [id, exp] of Object.entries(parsed)) {
      if (typeof exp === 'number' && exp > now) active[id] = exp;
    }
    return active;
  } catch {
    return {};
  }
}

function saveBurnedNonces(nonces: Record<string, number>): void {
  try {
    fs.mkdirSync(path.dirname(BURN_LOG_PATH), { recursive: true });
    const tmp = `${BURN_LOG_PATH}.tmp.${process.pid}`;
    fs.writeFileSync(tmp, JSON.stringify(nonces, null, 2) + '\n', 'utf-8');
    fs.renameSync(tmp, BURN_LOG_PATH);
  } catch {
    // Best-effort persistence
  }
}

function isNonceBurned(pillId: string): boolean {
  const nonces = loadBurnedNonces();
  return Boolean(nonces[pillId]);
}

function burnNonce(pillId: string, expiresAtMs: number): void {
  const nonces = loadBurnedNonces();
  nonces[pillId] = expiresAtMs;
  saveBurnedNonces(nonces);
}

function encodeStatelessToken(payload: {
  id: string;
  node: string;
  platform: 'termux' | 'linux' | 'windows';
  exp: number;
  single_use: boolean;
}): string {
  const bodyB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', PILL_SECRET)
    .update(bodyB64)
    .digest('base64url')
    .slice(0, 32);
  return `${bodyB64}.${sig}`;
}

export function verifyStatelessToken(token: string): {
  id: string;
  node: string;
  platform: 'termux' | 'linux' | 'windows';
  exp: number;
  single_use: boolean;
} | null {
  if (!token || !token.includes('.')) return null;
  const [bodyB64, sig] = token.split('.', 2);
  if (!bodyB64 || !sig) return null;
  const expected = crypto
    .createHmac('sha256', PILL_SECRET)
    .update(bodyB64)
    .digest('base64url')
    .slice(0, 32);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf-8'));
    if (typeof data.exp !== 'number' || data.exp <= Date.now()) return null;
    if (typeof data.id !== 'string' || typeof data.node !== 'string') return null;
    const platform =
      data.platform === 'linux' || data.platform === 'windows' ? data.platform : 'termux';
    return {
      id: data.id,
      node: data.node,
      platform,
      exp: data.exp,
      single_use: data.single_use !== false,
    };
  } catch {
    return null;
  }
}

export function mintOnboardingPill(
  nodeNameRaw: string,
  platformRaw: string,
  singleUse = true,
  baseUrl: string = CYBERTRONIA_BASE,
): OnboardingPill {
  const nodeName =
    String(nodeNameRaw || 'new-node')
      .toLowerCase()
      .replace(/[^a-z0-9_-]/g, '-')
      .slice(0, 32) || 'new-node';
  const platform: OnboardingPill['platform'] =
    platformRaw === 'linux' || platformRaw === 'windows' ? platformRaw : 'termux';

  const pillId = `pill-${crypto.randomBytes(6).toString('hex')}`;
  const nowMs = Date.now();
  const expiresAtMs = nowMs + DEFAULT_TTL_MS;
  const token = encodeStatelessToken({
    id: pillId,
    node: nodeName,
    platform,
    exp: expiresAtMs,
    single_use: singleUse,
  });
  const cleanBase = baseUrl.replace(/\/+$/, '');
  const claimUrl = `${cleanBase}/api/pill/claim/${pillId}?t=${encodeURIComponent(token)}`;
  const installUrl = `${cleanBase}/api/pill/install/${pillId}?t=${encodeURIComponent(token)}`;
  const installCmd =
    platform === 'windows' ? `irm "${installUrl}" | iex` : `curl -sk "${installUrl}" | bash`;

  return {
    pill_id: pillId,
    node_name: nodeName,
    platform,
    issued_utc: new Date(nowMs).toISOString(),
    expires_at_ms: expiresAtMs,
    expires_utc: new Date(expiresAtMs).toISOString(),
    token,
    claim_url: claimUrl,
    install_url: installUrl,
    install_cmd: installCmd,
    single_use: singleUse,
  };
}

function buildInstallScript(
  nodeName: string,
  pillId: string,
  platform: 'termux' | 'linux' | 'windows',
): string {
  const pubkey = readLocalPubkey();
  if (platform === 'windows') {
    return [
      '# Camelot-OS vMAX Windows Living-Node Onboarding Pill',
      `Write-Host "Onboarding node '${nodeName}' via Stateless Pill ${pillId}" -ForegroundColor Yellow`,
      'New-Item -ItemType Directory -Force -Path "$env:USERPROFILE\\.ssh" | Out-Null',
      pubkey
        ? `$k = "${pubkey}"; $ak = "$env:USERPROFILE\\.ssh\\authorized_keys"; if (-not (Test-Path $ak) -or -not (Select-String -Path $ak -SimpleMatch $k -Quiet)) { Add-Content -Path $ak -Value $k }`
        : '# No local pubkey found on issuer',
      `Write-Host "Node '${nodeName}' ready. Open ${CYBERTRONIA_BASE}/hybrid" -ForegroundColor Green`,
    ].join('\n');
  }

  return `#!/usr/bin/env bash
set -euo pipefail
echo "=================================================================="
echo "💊 CAMELOT-OS vMAX STATELESS QR PILL: ${nodeName} (${pillId})"
echo "=================================================================="
command -v termux-wake-lock >/dev/null 2>&1 && termux-wake-lock || true
if command -v pkg >/dev/null 2>&1; then
  command -v sshd >/dev/null 2>&1 || (pkg update -y && pkg install -y openssh)
  command -v python3 >/dev/null 2>&1 || pkg install -y python
fi
mkdir -p "$HOME/.ssh" "$HOME/.camelot/logs" "$HOME/.termux/boot"
chmod 700 "$HOME/.ssh"
PUBKEY='${pubkey}'
if [ -n "$PUBKEY" ]; then
  touch "$HOME/.ssh/authorized_keys" && chmod 600 "$HOME/.ssh/authorized_keys"
  grep -Fq "$PUBKEY" "$HOME/.ssh/authorized_keys" || printf '%s\\n' "$PUBKEY" >> "$HOME/.ssh/authorized_keys"
  echo "  [OK] Authorized Cybertronia ed25519 key"
fi
command -v sshd >/dev/null 2>&1 && (pgrep -x sshd >/dev/null 2>&1 || sshd)
echo "⚔️ NODE '${nodeName}' ONBOARDED — Hybrid PWA: ${CYBERTRONIA_BASE}/hybrid"
`;
}

export const qrPillRouter = express.Router();
qrPillRouter.use(express.urlencoded({ extended: false }));

qrPillRouter.all('/new', async (req, res) => {
  const src = req.method === 'POST' ? (req.body as Record<string, unknown>) : req.query;
  const nodeName = String(src?.node || 's26-ultra');
  const platform = String(src?.platform || 'termux');
  const singleUse = String(src?.single_use || '').toLowerCase() !== 'false';
  const pill = mintOnboardingPill(nodeName, platform, singleUse);

  const wantsHtmx = Boolean(req.headers['hx-request']) || req.query.format === 'html';
  res.setHeader('Cache-Control', 'no-store');
  if (!wantsHtmx) {
    res.status(200).json({ ok: true, pill });
    return;
  }

  const qrSvg = await QRCode.toString(pill.claim_url, {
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
      <span class="badge ok">STATELESS HMAC · ${pill.single_use ? 'SINGLE-USE' : 'MULTI-USE'}</span>
      <span class="dim">TTL 15m · Offline SVG</span>
    </div>
    <div class="dim">Scan on target phone/node or paste 1-liner:</div>
    <code class="symbolect">${esc(pill.install_cmd)}</code>
    <div class="nav-links" style="margin-top:6px">
      <a href="${esc(pill.claim_url)}" target="_blank">Open Claim Page</a>
      <button type="button" onclick="navigator.clipboard?.writeText('${esc(pill.install_cmd)}')">Copy 1-Liner</button>
    </div>
  </div>
</div>
`);
});

qrPillRouter.get('/claim/:pillId', (req, res) => {
  const claims = verifyStatelessToken(String(req.query.t || ''));
  if (!claims || claims.id !== req.params.pillId) {
    res
      .status(404)
      .setHeader('Content-Type', 'text/html; charset=utf-8')
      .send(
        '<html><body style="background:#07080b;color:#fbbf24;font-family:monospace;padding:24px"><h2>Pill expired or invalid</h2><p>Mint a fresh QR Pill from Cybertronia /hybrid.</p></body></html>',
      );
    return;
  }
  const installUrl = `${CYBERTRONIA_BASE}/api/pill/install/${claims.id}?t=${encodeURIComponent(String(req.query.t || ''))}`;
  const installCmd =
    claims.platform === 'windows' ? `irm "${installUrl}" | iex` : `curl -sk "${installUrl}" | bash`;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <title>Camelot-OS QR Pill · ${esc(claims.node)}</title>
  <style>
    body{margin:0;background:#07080b;color:#eceff4;font-family:ui-monospace,monospace;padding:20px}
    .box{max-width:560px;margin:0 auto;background:#101218;border:1px solid #d4af37;padding:18px}
    h1{margin:0 0 8px;color:#d4af37;font-size:1.05rem}
    code{display:block;background:#050608;color:#d4af37;padding:10px;border:1px solid #242834;word-break:break-all;margin:12px 0;font-size:.82rem}
    .btn{display:inline-block;background:rgba(212,175,55,.18);color:#d4af37;border:1px solid #d4af37;padding:10px 14px;font:inherit;font-weight:700;text-decoration:none;cursor:pointer;margin-right:8px;margin-top:6px}
    .dim{color:#8a93a6;font-size:.78rem}
  </style>
</head>
<body>
  <div class="box">
    <h1>💊 CAMELOT-OS STATELESS QR PILL · ${esc(claims.node.toUpperCase())}</h1>
    <div class="dim">Pill ID: ${esc(claims.id)} · Platform: ${esc(claims.platform)} · Expires: ${esc(new Date(claims.exp).toISOString())}</div>
    <p>Tap <strong>Copy Install Command</strong>, paste into Termux/Shell to onboard:</p>
    <code id="cmd">${esc(installCmd)}</code>
    <button class="btn" onclick="navigator.clipboard.writeText(document.getElementById('cmd').textContent).then(()=>{this.textContent='✓ Copied! Paste in Termux'})">Copy Install Command</button>
    <a class="btn" href="/hybrid">Open Hybrid PWA</a>
  </div>
</body>
</html>`);
});

qrPillRouter.get('/install/:pillId', (req, res) => {
  const claims = verifyStatelessToken(String(req.query.t || ''));
  if (!claims || claims.id !== req.params.pillId) {
    res
      .status(403)
      .type('text/plain')
      .send('# Error: Stateless onboarding pill expired or invalid signature\nexit 1\n');
    return;
  }
  if (claims.single_use && isNonceBurned(claims.id)) {
    res
      .status(410)
      .type('text/plain')
      .send('# Error: Onboarding pill already redeemed (persistent nonce burned)\nexit 1\n');
    return;
  }
  if (claims.single_use) {
    burnNonce(claims.id, claims.exp);
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(buildInstallScript(claims.node, claims.id, claims.platform));
});

// ── Global VPS Node-to-S26 Interface Transfer QR Pill ──────────────────────
export interface InterfaceTransferClaims {
  id: string;
  scope: string;
  cartridge: string;
  knight: string;
  shell: 'standard' | 'classic';
  session_id: string;
  exp: number;
  single_use: boolean;
}

const GLOBAL_VPS_PWA_BASE =
  process.env.EXCALIBUR_GLOBAL_URL ||
  process.env.EXCALIBUR_PUBLIC_URL ||
  'https://hermesagent.tailcd0c29.ts.net:3010';

function encodeTransferToken(payload: InterfaceTransferClaims): string {
  const bodyB64 = Buffer.from(JSON.stringify(payload), 'utf-8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', PILL_SECRET)
    .update(`transfer:${bodyB64}`)
    .digest('base64url')
    .slice(0, 32);
  return `${bodyB64}.${sig}`;
}

export function verifyTransferToken(token: string): InterfaceTransferClaims | null {
  if (!token || !token.includes('.')) return null;
  const [bodyB64, sig] = token.split('.', 2);
  if (!bodyB64 || !sig) return null;
  const expected = crypto
    .createHmac('sha256', PILL_SECRET)
    .update(`transfer:${bodyB64}`)
    .digest('base64url')
    .slice(0, 32);
  if (sig.length !== expected.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) return null;
  try {
    const data = JSON.parse(Buffer.from(bodyB64, 'base64url').toString('utf-8'));
    if (typeof data.exp !== 'number' || data.exp <= Date.now()) return null;
    if (typeof data.id !== 'string' || typeof data.scope !== 'string') return null;
    return {
      id: data.id,
      scope: data.scope,
      cartridge: String(data.cartridge || 'excalibur-ecc'),
      knight: String(data.knight || 'MERLIN_OMEGA'),
      shell: data.shell === 'classic' ? 'classic' : 'standard',
      session_id: String(data.session_id || ''),
      exp: data.exp,
      single_use: data.single_use !== false,
    };
  } catch {
    return null;
  }
}

export async function createInterfaceTransferPill(opts: {
  scope?: string;
  cartridge?: string;
  knight?: string;
  shell?: 'standard' | 'classic';
  sessionId?: string;
  baseUrl?: string;
}): Promise<{
  pill_id: string;
  scope: string;
  cartridge: string;
  knight: string;
  shell: 'standard' | 'classic';
  transfer_url: string;
  expires_utc: string;
  qr_svg: string;
  token: string;
}> {
  const pillId = `XFER-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
  const exp = Date.now() + DEFAULT_TTL_MS;
  const claims: InterfaceTransferClaims = {
    id: pillId,
    scope: (opts.scope || 'vps-camelot-hub').trim(),
    cartridge: (opts.cartridge || 'excalibur-ecc').trim(),
    knight: (opts.knight || 'MERLIN_OMEGA').trim(),
    shell: opts.shell === 'classic' ? 'classic' : 'standard',
    session_id: (opts.sessionId || `sess-${pillId.toLowerCase()}`).trim(),
    exp,
    single_use: true,
  };
  const token = encodeTransferToken(claims);
  const base = (opts.baseUrl || GLOBAL_VPS_PWA_BASE).replace(/\/+$/, '');
  const transferUrl = `${base}/api/pill/transfer/claim/${pillId}?t=${encodeURIComponent(token)}`;
  const qrSvg = await QRCode.toString(transferUrl, {
    type: 'svg',
    margin: 1,
    color: { dark: '#D4AF37', light: '#050510' },
  });
  return {
    pill_id: pillId,
    scope: claims.scope,
    cartridge: claims.cartridge,
    knight: claims.knight,
    shell: claims.shell,
    transfer_url: transferUrl,
    expires_utc: new Date(exp).toISOString(),
    qr_svg: qrSvg,
    token,
  };
}

qrPillRouter.post('/transfer', async (req, res) => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  try {
    const pill = await createInterfaceTransferPill({
      scope: typeof body.scope === 'string' ? body.scope : undefined,
      cartridge: typeof body.cartridge === 'string' ? body.cartridge : undefined,
      knight: typeof body.knight === 'string' ? body.knight : undefined,
      shell: body.shell === 'classic' ? 'classic' : 'standard',
      sessionId: typeof body.sessionId === 'string' ? body.sessionId : undefined,
    });
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(pill);
  } catch (err) {
    res.status(500).json({ error: err instanceof Error ? err.message : 'Transfer pill failed' });
  }
});

qrPillRouter.get('/transfer/claim/:pillId', (req, res) => {
  const claims = verifyTransferToken(String(req.query.t || ''));
  if (!claims || claims.id !== req.params.pillId) {
    res.status(403).json({ error: 'Invalid or expired interface transfer QR pill' });
    return;
  }
  if (claims.single_use && isNonceBurned(claims.id)) {
    res.status(410).json({ error: 'Interface transfer QR pill already redeemed (nonce burned)' });
    return;
  }
  if (claims.single_use) {
    burnNonce(claims.id, claims.exp);
  }
  const params = new URLSearchParams({
    cartridge: claims.cartridge,
    scope: claims.scope,
    knight: claims.knight,
    shell: claims.shell,
    transfer: claims.id,
    source: 's26_qr_pill',
  });
  res.setHeader('Cache-Control', 'no-store');
  res.redirect(302, `/?${params.toString()}`);
});
