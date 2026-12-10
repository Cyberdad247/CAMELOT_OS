// SPDX-License-Identifier: MIT

'use client';

import {
  OperatorTaskSnapshotSchema,
  EvidenceEnvelopeSchema,
  type OperatorTaskSnapshot,
  type EvidenceEnvelope,
} from './schemas';
import { CAMELOT_HUB_HTTP_URL } from '../camelotHub';

const BFF_BASE = CAMELOT_HUB_HTTP_URL;

/**
 * SSE subscription to the operator BFF event stream. Returns an unsubscribe
 * function. Reconnects on error with a 2s backoff (bounded to 5 attempts).
 */
export function subscribe(
  taskId: string,
  onSnapshot: (s: OperatorTaskSnapshot) => void,
  onEvidence?: (e: EvidenceEnvelope) => void,
): () => void {
  let closed = false;
  let es: EventSource | null = null;
  let attempts = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;

  const connect = () => {
    if (closed || attempts >= 5) return;
    attempts += 1;
    es = new EventSource(`${BFF_BASE}/v1/operator/tasks/${taskId}/events`);
    es.onmessage = (event: MessageEvent<string>) => {
      try {
        const msg = JSON.parse(event.data) as { type?: string; payload?: unknown };
        if (msg.type === 'snapshot') {
          onSnapshot(OperatorTaskSnapshotSchema.parse(msg.payload));
        } else if (msg.type === 'evidence') {
          onEvidence?.(EvidenceEnvelopeSchema.parse(msg.payload));
        }
      } catch {
        // Ignore malformed frames; never fabricate state (design §18).
      }
    };
    es.onerror = () => {
      es?.close();
      es = null;
      timer = setTimeout(connect, 2000);
    };
  };

  connect();
  return () => {
    closed = true;
    if (timer) clearTimeout(timer);
    es?.close();
    es = null;
  };
}
