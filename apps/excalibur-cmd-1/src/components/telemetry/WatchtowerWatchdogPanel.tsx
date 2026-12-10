import { useCallback, useEffect, useState } from 'react';
import type { WatchtowerSnapshot } from '../../server/watchtowerBridge';

export function WatchtowerWatchdogPanel({ targetScope }: { targetScope?: string } = {}) {
  const [snapshot, setSnapshot] = useState<WatchtowerSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async (method: 'GET' | 'POST' = 'GET') => {
    setLoading(true);
    try {
      const endpoint = method === 'POST' ? '/api/watchtower/probe' : '/api/watchtower/status';
      const resp = await fetch(endpoint, {
        method,
        headers: method === 'POST' ? { 'Content-Type': 'application/json' } : undefined,
        body:
          method === 'POST'
            ? JSON.stringify({ targetScope: targetScope ?? 'cybertronia' })
            : undefined,
      });
      if (!resp.ok) throw new Error(`HTTP ${resp.status}`);
      const data = (await resp.json()) as WatchtowerSnapshot;
      setSnapshot(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Watchtower unreachable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchStatus('GET');
    const timer = window.setInterval(() => {
      void fetchStatus('GET');
    }, 15_000);
    return () => window.clearInterval(timer);
  }, [fetchStatus]);

  const statusTone =
    snapshot?.status === 'STABLE_PASS'
      ? 'border-emerald-500/60 text-emerald-300 bg-emerald-950/40'
      : snapshot?.status === 'STALE_CRON'
        ? 'border-amber-400/60 text-amber-300 bg-amber-950/40'
        : 'border-rose-500/60 text-rose-300 bg-rose-950/40';

  return (
    <section
      aria-label="Watchtower and Watchdog Telemetry"
      className="bg-[#0A0A0D]/90 border border-[#D4AF37]/40 rounded-lg p-3 font-mono text-xs text-[#F0EAD6] flex flex-col gap-2.5 min-h-[220px]"
    >
      <div className="flex items-center justify-between border-b border-[#D4AF37]/25 pb-2">
        <div>
          <div className="text-[10px] tracking-[0.2em] text-[#D4AF37] uppercase">
            Watchtower // Watchdog {targetScope ? `[${targetScope}]` : ''}
          </div>
          <div className="text-[11px] text-[#F0EAD6]/70">Quarterly 6h Stability & Lead Knights</div>
        </div>
        <button
          type="button"
          onClick={() => void fetchStatus('POST')}
          disabled={loading}
          className="px-2.5 py-1 text-[10px] uppercase tracking-wider border border-[#D4AF37]/60 text-[#D4AF37] hover:bg-[#D4AF37]/15 rounded transition-colors disabled:opacity-50"
        >
          {loading ? 'Probing...' : 'Probe'}
        </button>
      </div>

      {error && (
        <div className="text-[11px] text-rose-300 border border-rose-500/40 bg-rose-950/30 rounded px-2 py-1">
          {error}
        </div>
      )}

      {snapshot && (
        <>
          <div className="flex items-center justify-between gap-2">
            <span className={`px-2 py-0.5 rounded border text-[10px] font-bold ${statusTone}`}>
              {snapshot.status}
            </span>
            <span className="text-[10px] text-[#F0EAD6]/65">
              AGE: {snapshot.ageHours !== null ? `${snapshot.ageHours.toFixed(2)}h` : 'N/A'} /{' '}
              {snapshot.maxAgeHours}h
            </span>
          </div>

          {snapshot.degradedLeadKnights.length > 0 && (
            <div className="text-[10px] border border-rose-500/40 bg-rose-950/30 text-rose-200 rounded px-2 py-1">
              ALERT LEAD KNIGHTS: {snapshot.degradedLeadKnights.join(', ')}
            </div>
          )}

          <div className="grid grid-cols-1 gap-1 max-h-[120px] overflow-y-auto pr-1">
            {snapshot.gates.map((g) => (
              <div
                key={g.name}
                className="flex items-center justify-between bg-[#121218] border border-white/5 rounded px-2 py-1 text-[10px]"
              >
                <span className="truncate max-w-[55%]" title={g.name}>
                  {g.ok ? '●' : '▲'} {g.name}
                </span>
                <span className={g.ok ? 'text-emerald-300' : 'text-rose-300'}>{g.leadKnight}</span>
              </div>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-2 pt-1 border-t border-white/10 text-[10px]">
            <div className="bg-[#121218] rounded p-1.5 border border-white/5">
              <div className="text-[#D4AF37] uppercase text-[9px]">Lukas Node</div>
              <div>
                {snapshot.lukasNode
                  ? `${snapshot.lukasNode.verdict} (${snapshot.lukasNode.knightsPosted}/${snapshot.lukasNode.knightsTotal})`
                  : 'NO SNAPSHOT'}
              </div>
            </div>
            <div className="bg-[#121218] rounded p-1.5 border border-white/5">
              <div className="text-[#D4AF37] uppercase text-[9px]">S26 Watchdog</div>
              <div>
                {snapshot.sentinelWatchdog
                  ? `${snapshot.sentinelWatchdog.status}${
                      snapshot.sentinelWatchdog.batteryLevel !== null
                        ? ` · ${snapshot.sentinelWatchdog.batteryLevel}%`
                        : ''
                    }`
                  : 'IDLE'}
              </div>
            </div>
          </div>
        </>
      )}
    </section>
  );
}
