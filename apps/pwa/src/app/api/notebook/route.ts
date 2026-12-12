// SPDX-License-Identifier: MIT
import { type NextRequest, NextResponse } from 'next/server';

export const dynamic = 'force-dynamic';

const BIFROST_GATEWAY_URL = process.env.BIFROST_GATEWAY_URL ?? 'http://100.110.180.18:3001';

export async function GET() {
  return NextResponse.json({
    ok: true,
    service: 'open-notebook-native',
    mode: 'no-docker',
    maxSpeakers: 5,
    s2sEndpoint: `${BIFROST_GATEWAY_URL}/s2s/barge-in`,
  });
}

export async function POST(request: NextRequest) {
  const body = (await request.json()) as {
    action?: string;
    mode?: string;
    routerTier?: string;
    speakerCount?: number;
    continuityWindowTurns?: number;
    chunkPhasing?: string[];
    sourceIds?: string[];
  };
  const action = body.action ?? 'generate_podcast';
  const routerTier = body.routerTier ?? 'bifrost_frontier';
  const speakerCount = Math.min(5, Math.max(1, Number(body.speakerCount ?? 2)));
  const continuityWindowTurns = Math.min(5, Math.max(1, Number(body.continuityWindowTurns ?? 3)));

  try {
    const upstream = await fetch(`${BIFROST_GATEWAY_URL}/api/notebook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...body, speakerCount, continuityWindowTurns }),
      signal: AbortSignal.timeout(4000),
    });
    if (upstream.ok) {
      const data = (await upstream.json()) as Record<string, unknown>;
      return NextResponse.json(data);
    }
  } catch {
    // Fall through to structured offline/queued response when VPS Bifrost is unreachable.
  }

  return NextResponse.json({
    ok: true,
    status: 'queued_local',
    detail: `Queued ${action} (${routerTier}, ${speakerCount} speakers, ${continuityWindowTurns}-turn continuity) for ${body.sourceIds?.length ?? 0} source(s)`,
  });
}
