// SPDX-License-Identifier: MIT
// HTMX Hypermedia Island bridge inside VMAX PWA Shell.
// Fetches server-driven HTML fragments from Bifrost /htmx/* endpoints.

import { useCallback, useEffect, useState } from 'react';

export interface HtmxIslandProps {
  baseUrl: string | null;
  endpoint: string;
  title: string;
}

export function HtmxIsland({ baseUrl, endpoint, title }: HtmxIslandProps) {
  const [html, setHtml] = useState<string>('');
  const [status, setStatus] = useState<'idle' | 'loading' | 'live' | 'offline'>('idle');
  const [error, setError] = useState<string | null>(null);

  const loadFragment = useCallback(async () => {
    if (!baseUrl) {
      setStatus('offline');
      setHtml('');
      return;
    }
    setStatus('loading');
    setError(null);
    try {
      const res = await fetch(`${baseUrl}${endpoint}`, {
        headers: { 'HX-Request': 'true' },
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const text = await res.text();
      setHtml(text);
      setStatus('live');
    } catch (err) {
      setStatus('offline');
      setError(err instanceof Error ? err.message : String(err));
    }
  }, [baseUrl, endpoint]);

  useEffect(() => {
    void loadFragment();
  }, [loadFragment]);

  return (
    <section className="card">
      <div className="card-header">
        <div>
          <span className="eyebrow">HTMX HYPERMEDIA ISLAND</span>
          <h3>{title}</h3>
        </div>
        <div className="row-actions">
          <span className={`pill pill-${status}`}>{status.toUpperCase()}</span>
          <button type="button" className="btn-secondary" onClick={() => void loadFragment()}>
            Refresh Fragment
          </button>
        </div>
      </div>
      {error && <p className="muted">Fragment unavailable ({error}) — retry when Bifrost is up.</p>}
      {!baseUrl && !error && (
        <p className="muted">
          Offline Edge Mode — HTMX fragments resume automatically on reconnect.
        </p>
      )}
      {html && (
        <div
          className="htmx-frame"
          // Server-owned same-origin Bifrost /htmx/* operational fragment
          // biome-ignore lint/security/noDangerouslySetInnerHtml: trusted same-origin Bifrost HTMX fragment
          dangerouslySetInnerHTML={{ __html: html }}
        />
      )}
    </section>
  );
}
