import { useEffect, useState } from 'react';
import { type WorldTreeViewModel, emptyWorldTree, normalizeWorldTree } from '../data/normalize.js';
import type { GraphTransport, WorldTreeGraphData } from '../data/transport.js';

export interface UseTransportResult {
  readonly graph: WorldTreeViewModel;
  readonly status: 'idle' | 'loading' | 'ready' | 'error';
  readonly error?: string;
}

export function useTransport(transport: GraphTransport): UseTransportResult {
  const [graph, setGraph] = useState<WorldTreeViewModel>(emptyWorldTree());
  const [status, setStatus] = useState<UseTransportResult['status']>('idle');
  const [error, setError] = useState<string | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    const ctrl = new AbortController();
    setStatus('loading');
    setError(undefined);

    transport
      .fetchGraph(ctrl.signal)
      .then((data: WorldTreeGraphData) => {
        if (cancelled) return;
        setGraph(normalizeWorldTree(data));
        setStatus('ready');
      })
      .catch((err: unknown) => {
        if (cancelled) return;
        const msg = err instanceof Error ? err.message : 'transport_error';
        setError(msg);
        setStatus('error');
      });

    const unsub = transport.subscribe
      ? transport.subscribe((data) => {
          if (cancelled) return;
          setGraph(normalizeWorldTree(data));
          setStatus('ready');
        })
      : undefined;

    return () => {
      cancelled = true;
      ctrl.abort();
      if (unsub) unsub();
    };
  }, [transport]);

  return { graph, status, error };
}
