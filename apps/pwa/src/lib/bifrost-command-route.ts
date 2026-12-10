// SPDX-License-Identifier: MIT
import { type NextRequest, NextResponse } from 'next/server';
import { isCrossSiteRequest, isPairedOperator, operatorCapabilities } from './voice/voice-operator-auth';

export async function forwardBifrostCommand(request: NextRequest, operation: string) {
  const reject = (status: number, error: string) => NextResponse.json({ error }, { status });
  if (!isPairedOperator(request)) return reject(401, 'OPERATOR_PAIRING_REQUIRED');
  const origin = request.headers.get('origin');
  if (isCrossSiteRequest(request) || (origin && origin !== request.nextUrl.origin)) {
    return reject(403, 'CROSS_SITE_COMMAND');
  }
  if (!['issue', 'hitl', 'ws-ticket'].includes(operation)) return reject(404, 'UNKNOWN_OPERATION');
  const capability = operation === 'ws-ticket' ? 'voice.use' : 'approval.manage';
  if (!operatorCapabilities(request).includes(capability)) return reject(403, 'CAPABILITY_REQUIRED');
  const token = process.env.OPERATOR_SESSION_TOKEN;
  const upstream = process.env.BIFROST_HTTP_URL;
  if (!token || !upstream) return reject(503, 'BIFROST_NOT_CONFIGURED');
  try {
    const url = new URL(upstream);
    if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password) {
      return reject(503, 'BIFROST_NOT_CONFIGURED');
    }
    url.pathname = `/api/bifrost/${operation}`;
    url.search = '';
    url.hash = '';
    const headers: Record<string, string> = { 'content-type': 'application/json', 'x-operator-token': token };
    for (const name of ['x-webhook-action', 'x-webhook-signature', 'x-webhook-expires-at', 'x-webhook-timestamp']) {
      const value = request.headers.get(name);
      if (value) headers[name] = value;
    }
    let body = JSON.stringify({ origin: request.nextUrl.origin });
    if (operation !== 'ws-ticket') {
      const reader = request.body?.getReader();
      const chunks: Uint8Array[] = [];
      let size = 0;
      if (reader) {
        while (true) {
          const result = await reader.read();
          if (result.done) break;
          size += result.value.byteLength;
          if (size > 65536) { await reader.cancel(); return reject(413, 'BODY_TOO_LARGE'); }
          chunks.push(result.value);
        }
      }
      body = Buffer.concat(chunks).toString('utf8');
    }
    const response = await fetch(url, { method: 'POST', headers, body, cache: 'no-store', redirect: 'error', signal: AbortSignal.timeout(8000) });
    return new NextResponse(await response.text(), {
      status: response.status,
      headers: { 'content-type': 'application/json', 'cache-control': 'no-store' },
    });
  } catch {
    return reject(502, 'BIFROST_UNAVAILABLE');
  }
}
