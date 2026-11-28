import { useEffect, useState } from 'react';
import { Server, Radio, Volume2, Shield, Activity, Cpu, HardDrive, Wifi, ExternalLink, Zap } from 'lucide-react';
import { VoicePersona } from '../../types';

interface VpsStatus {
  status: string;
  nodeId: string;
  tailscaleIp: string;
  publicIp: string;
  kernel: string;
  ramUsedMb: number;
  ramCeilingMb: number;
  ramPercent: number;
  activeDaemons: string[];
  trajectoryStatus: string;
  timestamp: string;
}

interface BifrostStatus {
  status: string;
  port: number;
  bridgeType: string;
  activeSessions: number;
  tailnetSynced: boolean;
  excaliburDuplex: string;
  ramUsedMb: number;
  ramCeilingMb: number;
  routes: string[];
  timestamp: string;
}

export function VpsBifrostHubCartridge() {
  const [vps, setVps] = useState<VpsStatus | null>(null);
  const [bifrost, setBifrost] = useState<BifrostStatus | null>(null);
  const [personas, setPersonas] = useState<VoicePersona[]>([]);
  const [selectedPersona, setSelectedPersona] = useState<string>('sir-helios');
  const [dispatchResult, setDispatchResult] = useState<string | null>(null);

  useEffect(() => {
    fetch('/api/vps/status')
      .then(res => res.json())
      .then(data => setVps(data))
      .catch(err => console.error('VPS status err:', err));

    fetch('/api/bifrost/status')
      .then(res => res.json())
      .then(data => setBifrost(data))
      .catch(err => console.error('Bifrost status err:', err));

    fetch('/api/voice/personas')
      .then(res => res.json())
      .then(data => setPersonas(data))
      .catch(err => console.error('Voice personas err:', err));
  }, []);

  const handleTestVoice = async (personaId: string) => {
    setSelectedPersona(personaId);
    try {
      const res = await fetch('/api/voice/dispatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          personaId,
          text: 'Sovereign mesh node verification and duplex routing check.',
        }),
      });
      const data = await res.json();
      setDispatchResult(`Routed to ${data.persona} via ${data.engine} (${data.latencyMs}ms latency)`);
    } catch {
      setDispatchResult('Voice routing dispatch failed.');
    }
  };

  return (
    <div className="h-full overflow-y-auto p-4 md:p-8 space-y-6 max-w-[1600px] mx-auto text-[#F1EFF4]">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#D4AF37]/40 pb-4">
        <div>
          <div className="flex items-center space-x-3">
            <h1 className="text-xl md:text-2xl font-bold tracking-wide text-[#D4AF37]">
              VPS CAMELOT-OS HUB &amp; BIFROST GATEWAY
            </h1>
            <span className="text-xs bg-[#D4AF37]/20 text-[#D4AF37] border border-[#D4AF37]/50 px-2.5 py-0.5 rounded font-mono">
              KVM563 SOVEREIGN BRIDGE
            </span>
          </div>
          <p className="text-xs text-neutral-400 font-mono mt-1">
            Central Sovereign Control Plane (100.110.180.18) · Bifrost Port :3001 · Multi-Persona OmniVoice Router
          </p>
        </div>
        <div className="flex items-center space-x-3">
          <a
            href={
              typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
                ? `http://${window.location.hostname}:3001/htmx/excalibur`
                : 'http://100.110.180.18:3001/htmx/excalibur'
            }
            target="_blank"
            rel="noreferrer"
            className="flex items-center space-x-1.5 text-xs bg-[#06B6D4]/20 border border-[#06B6D4]/50 text-[#06B6D4] px-3 py-1.5 rounded hover:bg-[#06B6D4]/30 transition font-mono"
          >
            <span>Launch Bifrost HTMX Cockpit</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>

      {/* Grid: VPS Hub & Bifrost Gateway Telemetry */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 font-mono text-xs">
        {/* Card 1: VPS Camelot-OS Hub (Hermes Prime OS) */}
        <div className="bg-black/60 border border-neutral-800 rounded-xl p-5 space-y-4 backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
            <div className="flex items-center space-x-2">
              <Server className="w-5 h-5 text-[#38BDF8]" />
              <h2 className="text-sm font-bold text-neutral-200">VPS Camelot-OS Hub #001</h2>
            </div>
            <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded">
              {vps?.status || 'ONLINE'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-neutral-400">
            <div>
              <span className="text-neutral-500 block text-[10px]">TAILSCALE IP</span>
              <span className="text-neutral-200 font-semibold">{vps?.tailscaleIp || '100.110.180.18'}</span>
            </div>
            <div>
              <span className="text-neutral-500 block text-[10px]">PUBLIC IP</span>
              <span className="text-neutral-200 font-semibold">{vps?.publicIp || '162.35.107.134'}</span>
            </div>
            <div>
              <span className="text-neutral-500 block text-[10px]">RAM FOOTPRINT (LAW 03)</span>
              <span className="text-emerald-400 font-bold">{vps?.ramUsedMb || 4120} MB / 8,192 MB MAX</span>
            </div>
            <div>
              <span className="text-neutral-500 block text-[10px]">TRAJECTORY STATUS</span>
              <span className="text-amber-400">{vps?.trajectoryStatus || 'RUNNING_60S_PULSE'}</span>
            </div>
          </div>

          <div>
            <span className="text-neutral-500 block text-[10px] mb-1.5">ACTIVE SOVEREIGN DAEMONS</span>
            <div className="flex flex-wrap gap-1.5">
              {(vps?.activeDaemons || ['bifrost-gateway', 'hermes-trajectory', 'qdrant-vector', 'wasmtime-pty-8400']).map((d) => (
                <span key={d} className="bg-neutral-900 border border-neutral-800 text-neutral-300 text-[10px] px-2 py-0.5 rounded">
                  {d}
                </span>
              ))}
            </div>
          </div>
        </div>

        {/* Card 2: Bifrost Gateway Bridge (:3001) */}
        <div className="bg-black/60 border border-neutral-800 rounded-xl p-5 space-y-4 backdrop-blur-md">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-3">
            <div className="flex items-center space-x-2">
              <Radio className="w-5 h-5 text-[#D4AF37]" />
              <h2 className="text-sm font-bold text-neutral-200">Bifrost Gateway Bridge (:3001)</h2>
            </div>
            <span className="text-[10px] bg-emerald-950 text-emerald-400 border border-emerald-800 px-2 py-0.5 rounded">
              {bifrost?.status || 'CONNECTED'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 text-neutral-400">
            <div>
              <span className="text-neutral-500 block text-[10px]">GATEWAY PORT</span>
              <span className="text-neutral-200 font-semibold">Port 3001 (mTLS &amp; WS)</span>
            </div>
            <div>
              <span className="text-neutral-500 block text-[10px]">ACTIVE SESSIONS</span>
              <span className="text-neutral-200 font-semibold">{bifrost?.activeSessions || 6} Sockets</span>
            </div>
            <div>
              <span className="text-neutral-500 block text-[10px]">EXCALIBUR DUPLEX</span>
              <span className="text-cyan-400 font-semibold">{bifrost?.excaliburDuplex || 'ACTIVE_TELEMETRY'}</span>
            </div>
            <div>
              <span className="text-neutral-500 block text-[10px]">NODE MEMORY</span>
              <span className="text-emerald-400">{bifrost?.ramUsedMb || 68} MB / 4096 MB</span>
            </div>
          </div>

          <div>
            <span className="text-neutral-500 block text-[10px] mb-1.5">HYPERMEDIA HATEOAS ENDPOINTS</span>
            <div className="flex flex-wrap gap-1.5">
              {(bifrost?.routes || ['/htmx/dashboard', '/htmx/excalibur', '/api/mesh/telemetry', '/ws/bifrost']).map((r) => (
                <span key={r} className="bg-neutral-900 border border-neutral-800 text-cyan-400 text-[10px] px-2 py-0.5 rounded">
                  {r}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Section: Multi-Persona Voice Router */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <Volume2 className="w-5 h-5 text-[#D4AF37]" />
            <h2 className="text-sm font-bold text-neutral-200 font-mono tracking-wider uppercase">
              Multi-Persona Voice Router Matrix
            </h2>
          </div>
          <div className="flex items-center space-x-3">
            <div className="flex items-center space-x-1.5 bg-[#06B6D4]/15 border border-[#06B6D4]/40 px-2.5 py-1 rounded-full text-[11px] font-mono text-[#06B6D4]">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#06B6D4] opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-[#00E5FF]"></span>
              </span>
              <span>PORT :7680 S2S DUPLEX ACTIVE</span>
            </div>
            {dispatchResult && (
              <span className="text-xs font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800 px-3 py-1 rounded">
                ✓ {dispatchResult}
              </span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {personas.map((p) => {
            const isSelected = selectedPersona === p.id;
            return (
              <div
                key={p.id}
                onClick={() => handleTestVoice(p.id)}
                className={`bg-black/70 border rounded-xl p-4 cursor-pointer transition-all duration-200 space-y-3 font-mono text-xs ${
                  isSelected
                    ? 'border-[#D4AF37] shadow-[0_0_20px_rgba(212,175,55,0.2)]'
                    : 'border-neutral-800 hover:border-neutral-700'
                }`}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center space-x-2">
                    <span
                      className="w-3 h-3 rounded-full"
                      style={{ backgroundColor: p.accentColor }}
                    />
                    <h3 className="font-bold text-sm" style={{ color: p.accentColor }}>
                      {p.name}
                    </h3>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-neutral-900 border border-neutral-800 text-neutral-400">
                    {p.costTier}
                  </span>
                </div>

                <p className="text-[11px] text-neutral-400">{p.role}</p>

                <div className="grid grid-cols-2 gap-2 text-[10px] text-neutral-500 pt-2 border-t border-neutral-800">
                  <div>
                    <span>ENGINE: </span>
                    <span className="text-neutral-300 font-semibold">{p.engine}</span>
                  </div>
                  <div>
                    <span>LATENCY: </span>
                    <span className="text-emerald-400 font-semibold">{p.estimatedLatencyMs}ms</span>
                  </div>
                  <div>
                    <span>CADENCE: </span>
                    <span className="text-neutral-300">{p.speechCadenceWpm} WPM</span>
                  </div>
                  <div>
                    <span>PITCH: </span>
                    <span className="text-neutral-300">{p.basePitchHz} Hz</span>
                  </div>
                </div>

                <button
                  type="button"
                  className="w-full text-center py-1.5 rounded bg-neutral-900 hover:bg-neutral-800 border border-neutral-800 text-[11px] text-neutral-300 transition"
                >
                  Activate &amp; Test Persona 🎙️
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
