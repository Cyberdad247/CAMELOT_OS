import type { NextRequest } from 'next/server';
import { forwardBifrostCommand } from '@/lib/bifrost-command-route';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function POST(request: NextRequest, context: { params: Promise<{ operation: string }> }) {
  return forwardBifrostCommand(request, (await context.params).operation);
}
