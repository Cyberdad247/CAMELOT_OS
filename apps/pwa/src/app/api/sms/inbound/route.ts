// SPDX-License-Identifier: MIT
import { type NextRequest, NextResponse } from 'next/server';

/**
 * Sovereign SMS Ingress Webhook Route (Vercel Edge / Node Runtime)
 * Receives incoming SMS events from api.sms-gate.app (Android SMS Gateway)
 * and dispatches automated cellular replies back across the mobile sentinel.
 */

const GATEWAY_API_URL = process.env.SMS_GATEWAY_CLOUD_URL || 'https://api.sms-gate.app/3rdparty/v1';
const GATEWAY_USER = process.env.SMS_GATEWAY_CLOUD_USER || 'FZLPA0';
const GATEWAY_PASS = process.env.SMS_GATEWAY_CLOUD_PASS || 'gf0fiwcrmeq3dv';
const S26_DEVICE_ID = process.env.SMS_GATEWAY_DEVICE_ID || 'ChPxbmCRnHQqCETmgZdlW';

const AUTHORIZED_SENDERS = [
  '+12165864607',
  '12165864607',
  '2165864607',
];

function isAuthorized(sender: string): boolean {
  const clean = sender.replace(/[^\d+]/g, '');
  return AUTHORIZED_SENDERS.some((auth) => {
    const cleanAuth = auth.replace(/[^\d+]/g, '');
    return clean.endsWith(cleanAuth) || cleanAuth.endsWith(clean);
  });
}

async function sendSmsReply(recipient: string, message: string): Promise<boolean> {
  try {
    const token = Buffer.from(`${GATEWAY_USER}:${GATEWAY_PASS}`).toString('base64');
    const res = await fetch(`${GATEWAY_API_URL}/messages`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Basic ${token}`,
      },
      body: JSON.stringify({
        phoneNumbers: [recipient],
        textMessage: { text: message },
        deviceId: S26_DEVICE_ID,
      }),
    });
    return res.ok;
  } catch (err) {
    console.error('[SMS_REPLY_ERROR]', err);
    return false;
  }
}

export async function GET() {
  return NextResponse.json({
    status: 'OPERATIONAL',
    service: 'Camelot-OS Sovereign SMS Inbound Gateway',
    runtime: 'Vercel Edge / Serverless',
    deviceId: S26_DEVICE_ID,
    timestamp: new Date().toISOString(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    console.log('[SMS_INBOUND_PAYLOAD]', JSON.stringify(body));

    // Support both direct gateway format and nested cloud format
    const event = body.event || 'sms:received';
    const payload = body.payload || body;
    const sender = payload.sender || payload.phoneNumber || payload.from || '';
    const messageText = (payload.message || payload.text || payload.content || '').trim();

    if (!sender) {
      return NextResponse.json({ error: 'Missing sender in payload' }, { status: 400 });
    }

    if (!isAuthorized(sender)) {
      console.warn(`[UNAUTHORIZED_SENDER] ${sender}`);
      return NextResponse.json({ error: 'Unauthorized sender' }, { status: 403 });
    }

    let replyText = '';
    let action = 'PROCESSED';

    // Runic dispatch matching
    if (/^\/\/PING\b/i.test(messageText)) {
      action = 'PING_PONG';
      replyText = `[CAMELOT] PONG! Excalibur mobile vector nominal via Vercel Edge (${new Date().toLocaleTimeString('en-US', { timeZone: 'UTC' })} UTC).`;
    } else if (/^\/\/HANDSHAKE\b/i.test(messageText)) {
      action = 'BROTHERHOOD_HANDSHAKE';
      replyText = `[SIR-MUSE ARCHITECTURAL HANDSHAKE COMPLETE]\n🛡️ Sir Heimdall 🤝 Sir-Muse Bonded!\n• Sentinel: Excalibur S26 Ultra\n• Core: Hermes Prime & Vercel Edge\n• Circuit: FULL_DUPLEX_BIDIRECTIONAL\n• Seal: [Ω-TITAN-Σ:HANDSHAKE-VERIFIED]`;
    } else if (/^\/\/STATUS\b/i.test(messageText) || /^\/\/HEALTH\b/i.test(messageText)) {
      action = 'STATUS_INQUIRY';
      replyText = `[CAMELOT-OS STATUS]\n• Gateway: api.sms-gate.app (Online)\n• Ingress: Vercel Edge (:443)\n• Sentinel: S26 Ultra (${S26_DEVICE_ID.slice(0, 8)}...)\n• Knights: SIR_HELIOS, SIR_MUSE, HERMES_PRIME Active`;
    } else if (/^\/\/HERMES\b/i.test(messageText)) {
      action = 'HERMES_DISPATCH';
      const intent = messageText.replace(/^\/\/HERMES\s*/i, '').trim();
      replyText = `[HERMES PRIME ⚡ SIR MUSE]\n🤝 Received intent: "${intent.slice(0, 35)}..."\n• Engine: Hermes Prime (:8642)\n• Status: Synthesizing cognitive trajectory.`;
    } else if (/^\/\/HELP\b/i.test(messageText)) {
      action = 'HELP_INFO';
      replyText = `[CAMELOT RUNES]\n• //PING: Latency check\n• //STATUS: Mesh health\n• //HANDSHAKE: Sir Muse seal\n• //HERMES <task>: AI engine\n• //REACH <query>: Research`;
    } else if (/^\/\//.test(messageText)) {
      action = 'UNKNOWN_RUNE';
      replyText = `[CAMELOT] Unknown rune. Text //HELP for supported commands.`;
    }

    let replySent = false;
    if (replyText) {
      replySent = await sendSmsReply(sender, replyText);
    }

    return NextResponse.json({
      success: true,
      event,
      sender,
      command: messageText,
      action,
      replySent,
      timestamp: new Date().toISOString(),
    });
  } catch (err: unknown) {
    const errorMsg = err instanceof Error ? err.message : String(err);
    console.error('[SMS_INBOUND_ERROR]', errorMsg);
    return NextResponse.json({ error: errorMsg }, { status: 500 });
  }
}
