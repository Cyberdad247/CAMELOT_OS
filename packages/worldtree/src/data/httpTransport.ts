import type { GraphTransport, WorldTreeGraphData } from './transport.js';

export interface HttpTransportOptions {
  /** Base URL for the graph endpoint (host-provided). */
  readonly baseUrl: string;
  /** Injected fetch implementation; defaults to global fetch when available. */
  readonly fetcher?: typeof fetch;
  /** Optional path, defaults to /graph */
  readonly graphPath?: string;
  /** Optional headers (no secrets). */
  readonly headers?: Record<string, string>;
}

export function createHttpTransport(options: HttpTransportOptions): GraphTransport {
  const { baseUrl, fetcher, graphPath = '/graph', headers } = options;
  return {
    async fetchGraph(signal?: AbortSignal): Promise<WorldTreeGraphData> {
      const f = fetcher ?? (typeof fetch !== 'undefined' ? fetch : undefined);
      if (!f) throw new Error('No fetcher available (NOT WIRED)');
      const url = new URL(graphPath, baseUrl);
      const res = await f(url.toString(), { signal, headers });
      if (!res.ok) throw new Error(`Graph fetch failed: ${res.status}`);
      return (await res.json()) as WorldTreeGraphData;
    },
  };
}
