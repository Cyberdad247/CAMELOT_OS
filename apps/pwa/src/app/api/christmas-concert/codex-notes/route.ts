// SPDX-License-Identifier: MIT
// OpenCodex program-notes endpoint for /christmas-concert.
//
// Server-side only: the browser never talks to the proxy directly. The
// route calls the local OpenCodex proxy (default http://127.0.0.1:10100,
// the same lane control_plane boot_opencodex manages) with a hard 8s
// timeout. ANY failure (proxy down, bad payload, unknown model) degrades
// to a manifest-only fallback note with HTTP 200 — the page must never
// break because the model lane is dark. `source` says which path ran.

import {
  type CodexNoteResult,
  buildCodexMessages,
  fallbackNote,
  parseChatCompletion,
  resolveTrack,
} from '@/lib/christmas-concert/codexNotes';
import { NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const OCX_BASE = (process.env.OPENCODEX_BASE_URL ?? 'http://127.0.0.1:10100').replace(/\/$/, '');
const OCX_MODEL = process.env.OPENCODEX_MODEL ?? 'gpt-6.2-sol';
const OCX_TIMEOUT_MS = 8_000;

export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'invalid JSON body' }, { status: 400 });
  }

  const trackNumber = (body as { trackNumber?: unknown } | null)?.trackNumber;
  const track = resolveTrack(trackNumber);
  if (!track) {
    return NextResponse.json({ error: 'unknown trackNumber' }, { status: 404 });
  }

  try {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const apiKey = process.env.OPENCODEX_API_AUTH_TOKEN;
    if (apiKey) headers['x-opencodex-api-key'] = apiKey;

    const response = await fetch(`${OCX_BASE}/v1/chat/completions`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model: OCX_MODEL,
        messages: buildCodexMessages(track),
        max_tokens: 220,
      }),
      signal: AbortSignal.timeout(OCX_TIMEOUT_MS),
    });
    if (!response.ok) throw new Error(`opencodex HTTP ${response.status}`);

    const note = parseChatCompletion(await response.json());
    if (!note) throw new Error('opencodex returned no content');

    const result: CodexNoteResult = { track: track.n, source: 'opencodex', model: OCX_MODEL, note };
    return NextResponse.json(result);
  } catch {
    const result: CodexNoteResult = {
      track: track.n,
      source: 'fallback',
      note: fallbackNote(track),
    };
    return NextResponse.json(result);
  }
}
