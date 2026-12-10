import { useCallback, useEffect, useState } from 'react';
import type { CouncilDeliberationResult, CouncilEngineStatus } from '../../server/archMageCouncil';

interface CouncilStatusPayload {
  council: string;
  vpsHost: string;
  globalPwaUrl: string;
  onlineCount: number;
  totalEngines: number;
  engines: CouncilEngineStatus[];
}

interface TransferPillPayload {
  pill_id: string;
  scope: string;
  cartridge: string;
  knight: string;
  transfer_url: string;
  expires_utc: string;
  qr_svg: string;
}

export function ArchMageCouncilPanel({
  targetScope,
  activeCartridge,
}: {
  targetScope?: string;
  activeCartridge?: string;
}) {
  const [status, setStatus] = useState<CouncilStatusPayload | null>(null);
  const [directive, setDirective] = useState('');
  const [deliberation, setDeliberation] = useState<CouncilDeliberationResult | null>(null);
  const [transferPill, setTransferPill] = useState<TransferPillPayload | null>(null);
  const [busy, setBusy] = useState(false);

  const loadStatus = useCallback(async () => {
    try {
      const resp = await fetch('/api/council/status');
      if (resp.ok) setStatus((await resp.json()) as CouncilStatusPayload);
    } catch {
      // silent standby
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  const handleDeliberate = async () => {
    if (!directive.trim()) return;
    setBusy(true);
    try {
      const resp = await fetch('/api/council/deliberate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          directive: directive.trim(),
          targetScope: targetScope ?? 'vps-camelot-hub',
          mode: 'architect',
        }),
      });
      if (resp.ok) {
        setDeliberation((await resp.json()) as CouncilDeliberationResult);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleGenerateS26Pill = async () => {
    setBusy(true);
    try {
      const resp = await fetch('/api/pill/transfer', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          scope: targetScope ?? 'vps-camelot-hub',
          cartridge: activeCartridge ?? 'excalibur-ecc',
          knight: 'MERLIN_OMEGA',
        }),
      });
      if (resp.ok) {
        setTransferPill((await resp.json()) as TransferPillPayload);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section
      aria-label="Arch-Mage Council and S26 QR Transfer"
      className="bg-[#0A0A0D]/90 border border-[#D4AF37]/40 rounded-lg p-3 font-mono text-xs text-[#F0EAD6] flex flex-col gap-2.5"
    >
      <div className="flex items-center justify-between border-b border-[#D4AF37]/25 pb-2">
        <div>
          <div className="text-[10px] tracking-[0.18em] text-[#D4AF37] uppercase">
            Arch-Mage Council // VPS
          </div>
          <div className="text-[10px] text-[#F0EAD6]/65">
            OpenCodex + OpenClaude · S26 QR Handoff
          </div>
        </div>
        <button
          type="button"
          onClick={() => void handleGenerateS26Pill()}
          disabled={busy}
          className="px-2 py-1 text-[10px] uppercase border border-[#D4AF37]/70 text-[#D4AF37] hover:bg-[#D4AF37]/15 rounded"
        >
          S26 QR Pill
        </button>
      </div>

      {status && (
        <div className="grid grid-cols-1 gap-1 text-[10px]">
          {status.engines.map((eng) => (
            <div
              key={eng.id}
              className="flex items-center justify-between bg-[#121218] border border-white/5 rounded px-2 py-1"
            >
              <span>
                {eng.reachable ? '●' : '○'} {eng.label} :{eng.port}
              </span>
              <span className={eng.reachable ? 'text-emerald-300' : 'text-amber-300/80'}>
                {eng.reachable ? `${eng.rttMs ?? 0}ms` : 'STANDBY'}
              </span>
            </div>
          ))}
        </div>
      )}

      <div className="flex gap-1.5">
        <input
          type="text"
          value={directive}
          onChange={(e) => setDirective(e.target.value)}
          placeholder="Merlin Council directive..."
          className="flex-1 bg-[#121218] border border-white/15 rounded px-2 py-1 text-[11px] text-[#F0EAD6] focus:outline-none focus:border-[#D4AF37]"
        />
        <button
          type="button"
          onClick={() => void handleDeliberate()}
          disabled={busy || !directive.trim()}
          className="px-2.5 py-1 text-[10px] uppercase bg-[#D4AF37] text-black font-bold rounded disabled:opacity-40"
        >
          Run
        </button>
      </div>

      {deliberation && (
        <div className="bg-[#121218] border border-[#D4AF37]/30 rounded p-2 text-[10px] space-y-1">
          <div className="text-[#D4AF37] font-bold">{deliberation.deliberationId}</div>
          <div className="text-[#F0EAD6]/85">{deliberation.consensus}</div>
        </div>
      )}

      {transferPill && (
        <div className="bg-[#050510] border border-[#D4AF37]/60 rounded p-2 flex flex-col items-center gap-1.5">
          <div className="text-[10px] text-[#D4AF37] uppercase tracking-wider">
            Scan on Samsung S26 Ultra ({transferPill.pill_id})
          </div>
          <div
            className="w-36 h-36 bg-[#050510] p-1 border border-[#D4AF37]/30"
            // Inline SVG generated server-side by qrcode library
            dangerouslySetInnerHTML={{ __html: transferPill.qr_svg }}
          />
          <div className="text-[9px] text-[#F0EAD6]/60 break-all text-center">
            {transferPill.transfer_url}
          </div>
        </div>
      )}
    </section>
  );
}
