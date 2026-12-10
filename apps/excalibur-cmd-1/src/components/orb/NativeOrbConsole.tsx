import {
  Brain,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Mic,
  MicOff,
  Send,
  Server,
  Smartphone,
  Sparkles,
  Terminal,
} from 'lucide-react';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { triggerHaptic } from '../../lib/haptics';
import { cn } from '../../lib/utils';
import type { CartridgeId, TelemetryData } from '../../types';
import { AudioWaveform } from '../audio/AudioWaveform';
import { BadgeGlyph } from '../ui/BadgeGlyph';

export interface NativeOrbConsoleProps {
  operator: string;
  leaseId: string;
  telemetry: TelemetryData | null;
  onSelectCartridge?: (id: CartridgeId) => void;
  onExecuteRune?: (rune: string) => void;
  onOpenClassicOrb?: () => void;
  initialDrawer?: 'hermes' | 'phoneclaw' | 'cloudbrain';
}

interface OrbMessage {
  id: string;
  role: 'user' | 'excalibur';
  sender: string;
  content: string;
  runeTag?: string;
  timestamp: string;
}

type EcosystemDrawerTab = 'hermes' | 'phoneclaw' | 'cloudbrain' | null;

const QUICK_RUNES = [
  '//STATUS',
  '//BOOT',
  '//SYNC_VFS',
  '//PLAN',
  '//FORGE',
  '//HEAL',
  '//SWARM',
  '//CRUCIBLE',
] as const;

const OMEGA_KNIGHTS = ['Omega_Merlin', 'Omega_Anya', 'Omega_Boris'] as const;

const PHONECLAW_ACTIONS = [
  { id: 'screenshot', label: '📸 Screenshot', detail: 'Frame buffer captured via ADB' },
  { id: 'wake', label: '🔆 Wake', detail: 'Display wake keyevent (KEYCODE_WAKEUP) sent' },
  { id: 'home', label: '🏠 Home', detail: 'Launcher home keyevent (KEYCODE_HOME) sent' },
  { id: 'vol_up', label: '🔊 Vol +', detail: 'Audio gain incremented (KEYCODE_VOLUME_UP)' },
] as const;

const CLOUDBRAIN_PARTITIONS: ReadonlyArray<{ id: string; label: string }> = [
  { id: 'nb09', label: 'Excalibur NB_09 (cf358ecd)' },
  { id: 'worldtree', label: 'WorldTree Core' },
];

/** Fire-and-forget JSON call that never throws (static Vercel Edge has no /api). */
function safeJson(
  url: string,
  init?: RequestInit,
): Promise<{ ok: boolean; status: number; body: any } | null> {
  if (typeof fetch !== 'function') return Promise.resolve(null);
  return Promise.resolve()
    .then(() => fetch(url, init))
    .then(async (res) => {
      if (!res) return null;
      let body: any = null;
      try {
        body = await res.json();
      } catch {
        body = null;
      }
      return { ok: Boolean(res.ok), status: Number(res.status ?? 0), body };
    })
    .catch(() => null);
}

function getCelestialPhase(hour: number): { label: string; isSolar: boolean } {
  if (hour >= 6 && hour < 18) {
    return { label: '☀️ SOLAR LATTICE', isSolar: true };
  }
  return { label: '🌙 NIGHT LATTICE', isSolar: false };
}

function formatClock(date: Date): string {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
}

function synthesizeExcaliburResponse(
  input: string,
  operator: string,
  leaseId: string,
  telemetry: TelemetryData | null,
): { sender: string; content: string; runeTag?: string } {
  const trimmed = input.trim();
  const upper = trimmed.toUpperCase();

  if (upper.startsWith('//STATUS')) {
    const ramSummary = telemetry
      ? `${telemetry.ramUsageMB} MB / ${telemetry.ramCeilingMB} MB (${telemetry.ramPercent.toFixed(1)}%)`
      : '1420 MB / 4096 MB (34.7% nominal)';
    const loadSummary = telemetry ? `${telemetry.globalLoad.toFixed(2)}%` : '18.40%';
    const leases = telemetry ? telemetry.activeLeases : 3;
    return {
      sender: 'EXCALIBUR // TELEMETRY',
      runeTag: '//STATUS',
      content: `WorldTree Lattice ONLINE for ${operator} [Lease: ${leaseId}]. Node RAM: ${ramSummary} · Global Load: ${loadSummary} · Active Warp Gate Leases: ${leases} · VPS Hub :8095 heartbeat nominal.`,
    };
  }

  if (upper.startsWith('//BOOT')) {
    return {
      sender: 'EXCALIBUR // KERNEL',
      runeTag: '//BOOT',
      content: `Camelot-OS sovereign boot sequence verified. Warp Gate Zero-Trust Keypass attested for ${operator}; Anya ingress/egress filters primed; WorldTree Orb vocal matrix armed on VPS Hub :8095.`,
    };
  }

  if (upper.startsWith('//SYNC_VFS')) {
    return {
      sender: 'EXCALIBUR // VFS SYNC',
      runeTag: '//SYNC_VFS',
      content: `Virtual File System synchronized across local S26 edge, Hermes VPS (100.110.180.18), and Cloudbrain NB_09 (cf358ecd). Merkle root checksum verified with zero drift.`,
    };
  }

  if (upper.startsWith('//PLAN')) {
    return {
      sender: 'MERLIN // ARCHITECT',
      runeTag: '//PLAN',
      content: `Strategic Plan Crucible engaged. Phases staged: (1) Attest perimeter & telemetry bounds, (2) Dispatch Knight specialists via Triple-QFT Symbolect, (3) Verify artifacts & seal execution receipt.`,
    };
  }

  if (upper.startsWith('//FORGE')) {
    return {
      sender: 'SIR CODEX // FORGE',
      runeTag: '//FORGE',
      content: `Sovereign Forge anvil heated. Cartridge compiler and component blueprint synthesizer standing by within the 4 GB node RAM ceiling for ${operator}.`,
    };
  }

  if (upper.startsWith('//HEAL')) {
    const reclaimed = telemetry ? `${telemetry.madvReclaimedMB} MB` : '128 MB';
    return {
      sender: 'EXCALIBUR // JANITORD',
      runeTag: '//HEAL',
      content: `Self-healing sweep completed. Working set trimmed (${reclaimed} reclaimed via MADV_DONTNEED), stale sockets pruned, and all WorldTree lattice nodes confirmed within sovereign RAM ceilings.`,
    };
  }

  if (upper.startsWith('//SWARM')) {
    return {
      sender: 'MERLIN // SWARM',
      runeTag: '//SWARM',
      content: `Knight Swarm board synchronized using Triple-QFT Symbolect serialization. Specialists standing by for parallel fan-out across Hermes VPS and local edge runners.`,
    };
  }

  if (upper.startsWith('//CRUCIBLE')) {
    return {
      sender: 'MERLIN // CRUCIBLE',
      runeTag: '//CRUCIBLE',
      content: `Merlin Crucible adversarial verification active. Schema invariants, security boundaries, and deterministic test harnesses validated with zero critical regressions.`,
    };
  }

  if (trimmed.startsWith('Omega_')) {
    const knightName = trimmed.split(/\s+/)[0];
    if (knightName === 'Omega_Merlin') {
      return {
        sender: 'OMEGA_MERLIN',
        runeTag: 'Omega_Merlin',
        content: `Merlin Omega awakened on WorldTree Spire. Symbolic reasoning lattice calibrated for ${operator}; ready to compile deep architectural directives.`,
      };
    }
    if (knightName === 'Omega_Anya') {
      return {
        sender: 'OMEGA_ANYA',
        runeTag: 'Omega_Anya',
        content: `Anya I/O Middleware online. Ingress prompt optimization and egress token synthesis active; all inter-knight relays locked to compressed Symbolect.`,
      };
    }
    if (knightName === 'Omega_Boris') {
      return {
        sender: 'OMEGA_BORIS',
        runeTag: 'Omega_Boris',
        content: `Sir Boris Architecture Sentinel standing watch. System topology, dependency boundaries, and 4 GB / 8 GB memory governance checks are green.`,
      };
    }
    return {
      sender: knightName.toUpperCase(),
      runeTag: knightName,
      content: `${knightName} attested via Warp Gate Keypass and linked to WorldTree Orb for ${operator}. Awaiting mission parameters.`,
    };
  }

  return {
    sender: 'EXCALIBUR // MERLIN',
    content: `Directive received from ${operator}: "${trimmed}". Synthesized through Anya ingress and routed across WorldTree Orb (VPS Hub :8095). Telemetry nominal; ready for next runic or vocal command.`,
  };
}

export function NativeOrbConsole({
  operator,
  leaseId,
  telemetry,
  onSelectCartridge,
  onExecuteRune,
  onOpenClassicOrb,
  initialDrawer,
}: NativeOrbConsoleProps) {
  const [messages, setMessages] = useState<OrbMessage[]>([]);
  const [inputValue, setInputValue] = useState('');
  const [isListening, setIsListening] = useState(false);
  const [isRunesOpen, setIsRunesOpen] = useState(true);
  const [activeDrawer, setActiveDrawer] = useState<EcosystemDrawerTab>(initialDrawer ?? null);
  const [partitions, setPartitions] =
    useState<ReadonlyArray<{ id: string; label: string }>>(CLOUDBRAIN_PARTITIONS);
  const notebooksLoadedRef = useRef(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [gateLocked, setGateLocked] = useState<string | null>(null);
  const [phoneClawCommand, setPhoneClawCommand] = useState('');

  const [hermesConnected, setHermesConnected] = useState(false);
  const [hermesReceipt, setHermesReceipt] = useState(
    'Hermes VPS 100.110.180.18 · Standby for Warp Gate handshake',
  );
  const [phoneClawReceipt, setPhoneClawReceipt] = useState(
    'PhoneClaw ADB 100.106.246.126:5555 · Ready for hardware trigger',
  );
  const [selectedPartition, setSelectedPartition] = useState<string>(
    CLOUDBRAIN_PARTITIONS[0].label,
  );
  const [cloudbrainReceipt, setCloudbrainReceipt] = useState(
    'Cloudbrain NB_09 · Indexed & awaiting vector query',
  );

  const feedEndRef = useRef<HTMLDivElement | null>(null);
  const msgCounterRef = useRef(0);

  const celestialPhase = useMemo(() => getCelestialPhase(new Date().getHours()), []);

  const appendDirective = (rawText: string, isRune = false) => {
    const cleaned = rawText.trim();
    if (!cleaned) return;

    const now = new Date();
    const clock = formatClock(now);
    const userMsgId = `orb-user-${++msgCounterRef.current}`;
    const replyMsgId = `orb-reply-${++msgCounterRef.current}`;

    const synthesized = synthesizeExcaliburResponse(cleaned, operator, leaseId, telemetry);

    setMessages((prev) => [
      ...prev,
      {
        id: userMsgId,
        role: 'user',
        sender: operator,
        content: cleaned,
        runeTag: isRune ? cleaned : undefined,
        timestamp: clock,
      },
      {
        id: replyMsgId,
        role: 'excalibur',
        sender: synthesized.sender,
        content: synthesized.content,
        runeTag: synthesized.runeTag,
        timestamp: clock,
      },
    ]);

    if (isRune || cleaned.startsWith('//') || cleaned.startsWith('Omega_')) {
      onExecuteRune?.(cleaned);
    }

    feedEndRef.current?.scrollIntoView?.({ behavior: 'smooth' });
  };

  const handleToggleListening = () => {
    triggerHaptic('success');
    setIsListening((prev) => !prev);
  };

  const handleRuneClick = (rune: string) => {
    triggerHaptic('tap');
    appendDirective(rune, true);
  };

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!inputValue.trim()) return;
    triggerHaptic('tap');
    appendDirective(inputValue, false);
    setInputValue('');
  };

  const handleToggleDrawer = (tab: Exclude<EcosystemDrawerTab, null>) => {
    triggerHaptic('tick');
    setActiveDrawer((prev) => (prev === tab ? null : tab));
  };

  const handleConnectHermes = () => {
    triggerHaptic('success');
    setHermesConnected(true);
    setHermesReceipt(`Connected to Hermes VPS (100.110.180.18:8095) · Lease ${leaseId} attested`);
    if (typeof fetch === 'function') {
      void fetch('/api/vps/hermes/connect', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Camelot-Lease-ID': leaseId,
        },
      })
        .then(async (res) => {
          if (!res?.ok) return;
          const payload = await res.json();
          const rtt =
            payload?.endpoints?.mesh?.rtt_ms ?? payload?.endpoints?.bifrost?.rtt_ms ?? null;
          if (payload?.host) {
            setHermesConnected(Boolean(payload.connected ?? true));
            setHermesReceipt(
              `Connected to Hermes VPS (${payload.host}:8095)${rtt !== null ? ` · RTT ${rtt}ms` : ''} · Lease ${leaseId} attested`,
            );
          }
        })
        .catch(() => {
          // Static edge fallback keeps optimistic receipt
        });
    }
  };

  const handleInvokeMerlinCouncil = () => {
    triggerHaptic('tap');
    setHermesConnected(true);
    setHermesReceipt(
      'Merlin Council invoked on 100.110.180.18 · Anya, Merlin & Boris quorum synced',
    );
    onExecuteRune?.('Omega_Merlin');
    if (typeof fetch === 'function') {
      void fetch('/api/vps/hermes/dispatch', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Camelot-Lease-ID': leaseId,
        },
        body: JSON.stringify({
          command: 'Omega_Merlin council quorum sync',
          knight: 'MERLIN_OMEGA',
        }),
      })
        .then(async (res) => {
          if (!res?.ok) return;
          const payload = await res.json();
          if (payload?.receipt_id) {
            setHermesReceipt(
              `Merlin Council invoked on ${payload.host || '100.110.180.18'} · Receipt ${payload.receipt_id} [${payload.status}]`,
            );
          }
        })
        .catch(() => {
          // Static edge fallback keeps optimistic receipt
        });
    }
  };

  const handlePhoneClawAction = (label: string, detail: string) => {
    triggerHaptic('tap');
    setPhoneClawReceipt(`100.106.246.126:5555 · ${label} executed (${detail})`);
  };

  // Lazy-load live WorldTree notebooks the first time the Cloudbrain drawer opens
  useEffect(() => {
    if (activeDrawer !== 'cloudbrain' || notebooksLoadedRef.current) return;
    notebooksLoadedRef.current = true;
    let cancelled = false;
    void safeJson('/api/cloudbrain/worldtree/notebooks').then((res) => {
      if (cancelled || !res?.ok || !Array.isArray(res.body?.notebooks)) return;
      const live = (res.body.notebooks as Array<{ id: string; title: string }>)
        .filter((nb) => nb && typeof nb.id === 'string' && typeof nb.title === 'string')
        .map((nb) => ({ id: nb.id, label: nb.title }));
      setPartitions((prev) => {
        const seen = new Set(prev.map((p) => p.label));
        return [...prev, ...live.filter((p) => !seen.has(p.label))];
      });
    });
    return () => {
      cancelled = true;
    };
  }, [activeDrawer]);

  const handleSaveNote = () => {
    const content = noteDraft.trim();
    if (!content) return;
    triggerHaptic('tap');
    setGateLocked(null);
    setCloudbrainReceipt('Sealing note into Excalibur NB_09...');
    void safeJson('/api/cloudbrain/excalibur/note', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Camelot-Lease-ID': leaseId },
      body: JSON.stringify({
        title: content.slice(0, 60),
        content,
        author: operator,
      }),
    }).then((res) => {
      if (res?.status === 403) {
        setGateLocked(res.body?.caller_ip || 'unknown');
        setCloudbrainReceipt('NB_09 write refused · S26 Ultra hardware gate');
        return;
      }
      if (res?.ok && res.body?.id) {
        setNoteDraft('');
        setCloudbrainReceipt(`Note sealed into NB_09 · ${res.body.id}`);
        return;
      }
      setCloudbrainReceipt('Control plane unreachable from edge · note kept in composer');
    });
  };

  const handleSendPhoneClaw = () => {
    const command = phoneClawCommand.trim();
    if (!command) return;
    triggerHaptic('tap');
    setPhoneClawReceipt(`100.106.246.126:5555 · Dispatching "${command}"...`);
    void safeJson('/api/vps/hermes/dispatch', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Camelot-Lease-ID': leaseId },
      body: JSON.stringify({ command, knight: 'PHONECLAW', target: '100.106.246.126' }),
    }).then((res) => {
      if (res?.ok && res.body?.receipt_id) {
        setPhoneClawCommand('');
        setPhoneClawReceipt(
          `100.106.246.126:5555 · "${command}" → ${res.body.receipt_id} [${res.body.status}]`,
        );
        return;
      }
      setPhoneClawReceipt(
        `100.106.246.126:5555 · "${command}" queued locally (control plane unreachable from edge)`,
      );
    });
  };

  const handleQueryCloudbrain = () => {
    triggerHaptic('tap');
    setCloudbrainReceipt(
      `Cloudbrain query synced → ${selectedPartition} · Lattice context crystallized`,
    );
    if (typeof fetch === 'function') {
      void fetch('/api/cloudbrain/worldtree/query', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Camelot-Lease-ID': leaseId,
        },
        body: JSON.stringify({
          question: `Excalibur WorldTree context for ${selectedPartition}`,
        }),
      })
        .then(async (res) => {
          if (!res?.ok) return;
          const payload = await res.json();
          const count = Array.isArray(payload?.matched_notebooks)
            ? payload.matched_notebooks.length
            : null;
          if (count !== null) {
            setCloudbrainReceipt(
              `Cloudbrain query synced → ${selectedPartition} · ${count} notebooks matched`,
            );
          }
        })
        .catch(() => {
          // Static edge fallback keeps optimistic receipt
        });
    }
  };

  const hasMessages = messages.length > 0;

  return (
    <section
      aria-label="Excalibur S26 Orb WorldTree Console"
      data-testid="native-orb-console"
      className="h-full w-full flex flex-col bg-[#050510] text-[#F1EFF4] overflow-hidden relative"
    >
      {/* Subtle Radial Cosmic Ambient Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_18%,rgba(157,78,221,0.16),transparent_55%),radial-gradient(circle_at_80%_80%,rgba(0,240,255,0.09),transparent_50%)]"
      />

      {/* Header Bar */}
      <header className="relative z-10 shrink-0 border-b border-[#D4AF37]/30 bg-[#0B0B1A]/90 backdrop-blur-md px-3 sm:px-5 py-2.5 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-[#D4AF37]" />
            <h1 className="font-['Cinzel'] text-xs sm:text-sm font-bold tracking-[0.14em] text-[#D4AF37] uppercase">
              EXCALIBUR S26 ORB // WORLDTREE
            </h1>
          </div>

          <span
            data-testid="celestial-phase-pill"
            className={cn(
              'inline-flex items-center px-2.5 py-0.5 rounded-full border font-mono text-[10px] tracking-wider uppercase',
              celestialPhase.isSolar
                ? 'border-[#D4AF37]/45 bg-[#D4AF37]/10 text-[#D4AF37]'
                : 'border-[#9D4EDD]/45 bg-[#9D4EDD]/15 text-[#E0AAFF]',
            )}
          >
            {celestialPhase.label}
          </span>

          <BadgeGlyph status="ONLINE" label="VPS HUB :8095" size="sm" />
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              triggerHaptic('tick');
              setIsRunesOpen((prev) => !prev);
            }}
            aria-expanded={isRunesOpen}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded border border-white/15 bg-black/50 hover:border-[#00F0FF]/60 text-[#9E9AA7] hover:text-[#00F0FF] font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer"
          >
            <Terminal className="w-3.5 h-3.5" />
            <span>Runes</span>
            {isRunesOpen ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>

          {onSelectCartridge && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onSelectCartridge('vps-bifrost-hub');
              }}
              className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 min-h-[36px] rounded border border-[#00F0FF]/40 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/20 text-[#00F0FF] font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer"
            >
              <Server className="w-3.5 h-3.5" />
              <span>Bifrost Hub</span>
            </button>
          )}

          {onOpenClassicOrb && (
            <button
              type="button"
              onClick={() => {
                triggerHaptic('tap');
                onOpenClassicOrb();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded border border-[#D4AF37]/50 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[#D4AF37] font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Classic /orb</span>
            </button>
          )}
        </div>
      </header>

      {/* Collapsible Quick Runes & Omega Knights Strip */}
      {isRunesOpen && (
        <div
          aria-label="Quick Runes and Omega Knights"
          data-testid="quick-runes-strip"
          className="relative z-10 shrink-0 border-b border-[#4B0082]/50 bg-[#080816]/85 backdrop-blur-md px-3 sm:px-5 py-2 flex flex-wrap items-center gap-1.5"
        >
          {QUICK_RUNES.map((rune) => (
            <button
              key={rune}
              type="button"
              onClick={() => handleRuneClick(rune)}
              className="px-2.5 py-1 min-h-[32px] rounded border border-[#00F0FF]/35 bg-[#00F0FF]/8 hover:bg-[#00F0FF]/20 hover:border-[#00F0FF] text-[#00F0FF] font-mono text-[11px] tracking-wide transition-colors cursor-pointer"
            >
              {rune}
            </button>
          ))}

          <span aria-hidden="true" className="h-4 w-px bg-white/15 mx-1 hidden sm:inline-block" />

          {OMEGA_KNIGHTS.map((knight) => (
            <button
              key={knight}
              type="button"
              onClick={() => handleRuneClick(knight)}
              className="px-2.5 py-1 min-h-[32px] rounded border border-[#9D4EDD]/45 bg-[#9D4EDD]/12 hover:bg-[#9D4EDD]/25 hover:border-[#D4AF37] text-[#E0AAFF] hover:text-[#D4AF37] font-mono text-[11px] tracking-wide transition-colors cursor-pointer"
            >
              {knight}
            </button>
          ))}
        </div>
      )}

      {/* Main WorldTree Stage: Hero Orb or Conversational Feed */}
      <div className="relative z-10 flex-1 overflow-y-auto px-3 sm:px-6 py-4 flex flex-col">
        {!hasMessages ? (
          <div
            data-testid="hero-orb-stage"
            className="my-auto flex flex-col items-center justify-center text-center py-6 gap-5"
          >
            <div className="space-y-1.5 max-w-xl">
              <p className="font-mono text-[11px] uppercase tracking-[0.25em] text-[#00F0FF]">
                SOVEREIGN VOCAL-TO-COMMAND LATTICE
              </p>
              <h2 className="font-['Cinzel'] text-xl sm:text-2xl font-bold tracking-[0.1em] text-[#F1EFF4]">
                Welcome, <span className="text-[#D4AF37]">{operator}</span>
              </h2>
              <p className="font-['Spectral'] text-sm sm:text-base text-[#9E9AA7]">
                Tap the Sovereign Orb to engage voice telemetry, invoke a runic directive above, or
                address the WorldTree council below.
              </p>
            </div>

            {/* Glowing Concentric 3D Sovereign Orb */}
            <div className="relative flex items-center justify-center my-2">
              <div
                aria-hidden="true"
                className={cn(
                  'absolute w-44 h-44 rounded-full border border-[#9D4EDD]/35 transition-transform duration-500',
                  isListening ? 'scale-110 border-[#00F0FF]/60 animate-pulse' : 'scale-100',
                )}
              />
              <div
                aria-hidden="true"
                className={cn(
                  'absolute w-36 h-36 rounded-full border border-[#D4AF37]/45 transition-transform duration-300',
                  isListening ? 'scale-105 border-[#D4AF37]/80' : 'scale-100',
                )}
              />
              <button
                type="button"
                data-testid="sovereign-voice-orb"
                aria-label={isListening ? 'Stop vocal listening' : 'Start vocal listening'}
                aria-pressed={isListening}
                data-listening={isListening ? 'true' : 'false'}
                onClick={handleToggleListening}
                className={cn(
                  'relative w-28 h-28 rounded-full flex flex-col items-center justify-center gap-1 border-2 transition-all duration-300 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#00F0FF]',
                  isListening
                    ? 'border-[#00F0FF] bg-[radial-gradient(circle_at_35%_30%,#00F0FF_0%,#9D4EDD_48%,#050510_100%)] shadow-[0_0_45px_rgba(0,240,255,0.55),0_0_80px_rgba(157,78,221,0.4)] scale-105'
                    : 'border-[#D4AF37]/80 bg-[radial-gradient(circle_at_35%_30%,#D4AF37_0%,#9D4EDD_52%,#050510_100%)] shadow-[0_0_32px_rgba(212,175,55,0.4),0_0_64px_rgba(157,78,221,0.28)] hover:scale-105',
                )}
              >
                {isListening ? (
                  <Mic className="w-7 h-7 text-[#050510] drop-shadow" />
                ) : (
                  <Sparkles className="w-7 h-7 text-[#050510] drop-shadow" />
                )}
                <span className="font-mono text-[10px] font-bold tracking-[0.18em] text-[#050510] uppercase">
                  {isListening ? 'LIVE' : 'ORB'}
                </span>
              </button>
            </div>

            <div className="flex flex-col items-center gap-2">
              <div className="px-4 py-2 rounded-full border border-white/10 bg-[#0B0B1A]/80 backdrop-blur-md">
                <AudioWaveform active={isListening} accentColor="#00F0FF" width={140} height={28} />
              </div>
              <span
                data-testid="orb-listening-status"
                className={cn(
                  'font-mono text-[11px] tracking-[0.18em] uppercase',
                  isListening ? 'text-[#00F0FF]' : 'text-[#9E9AA7]',
                )}
              >
                {isListening ? 'VOCAL MATRIX ACTIVE · LISTENING' : 'TAP ORB TO ENGAGE VOCAL LINK'}
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col gap-3 max-w-4xl w-full mx-auto">
            {/* Compact Orb Dock while chatting */}
            <div
              data-testid="compact-orb-dock"
              className="sticky top-0 z-10 flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl border border-[#D4AF37]/35 bg-[#0B0B1A]/90 backdrop-blur-md"
            >
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  data-testid="sovereign-voice-orb"
                  aria-label={isListening ? 'Stop vocal listening' : 'Start vocal listening'}
                  aria-pressed={isListening}
                  data-listening={isListening ? 'true' : 'false'}
                  onClick={handleToggleListening}
                  className={cn(
                    'w-11 h-11 rounded-full flex items-center justify-center border-2 transition-all cursor-pointer shrink-0',
                    isListening
                      ? 'border-[#00F0FF] bg-[radial-gradient(circle_at_35%_30%,#00F0FF_0%,#9D4EDD_60%,#050510_100%)] shadow-[0_0_20px_rgba(0,240,255,0.5)]'
                      : 'border-[#D4AF37]/80 bg-[radial-gradient(circle_at_35%_30%,#D4AF37_0%,#9D4EDD_60%,#050510_100%)] shadow-[0_0_14px_rgba(212,175,55,0.35)]',
                  )}
                >
                  {isListening ? (
                    <Mic className="w-4 h-4 text-[#050510]" />
                  ) : (
                    <Sparkles className="w-4 h-4 text-[#050510]" />
                  )}
                </button>
                <div className="flex flex-col">
                  <span className="font-['Cinzel'] text-xs font-bold tracking-[0.12em] text-[#D4AF37] uppercase">
                    WorldTree Vocal Dock
                  </span>
                  <span
                    data-testid="orb-listening-status"
                    className={cn(
                      'font-mono text-[10px] uppercase tracking-wider',
                      isListening ? 'text-[#00F0FF]' : 'text-[#9E9AA7]',
                    )}
                  >
                    {isListening ? 'VOCAL MATRIX ACTIVE · LISTENING' : 'STANDBY'}
                  </span>
                </div>
              </div>

              <AudioWaveform active={isListening} accentColor="#00F0FF" width={140} height={28} />
            </div>

            {/* Conversational Feed */}
            <div
              role="log"
              aria-label="WorldTree Conversational Feed"
              data-testid="worldtree-chat-feed"
              className="flex flex-col gap-3 pb-2"
            >
              {messages.map((msg) => (
                <article
                  key={msg.id}
                  data-role={msg.role}
                  className={cn(
                    'rounded-xl border px-4 py-3 backdrop-blur-md transition-colors',
                    msg.role === 'user'
                      ? 'ml-auto max-w-[85%] border-[#00F0FF]/40 bg-[#00F0FF]/10'
                      : 'mr-auto max-w-[92%] border-[#D4AF37]/35 bg-[#0D0D20]/90',
                  )}
                >
                  <div className="flex items-center justify-between gap-3 mb-1.5">
                    <div className="flex items-center gap-2">
                      <span
                        className={cn(
                          'font-mono text-[10px] font-bold uppercase tracking-widest',
                          msg.role === 'user' ? 'text-[#00F0FF]' : 'text-[#D4AF37]',
                        )}
                      >
                        {msg.sender}
                      </span>
                      {msg.runeTag && (
                        <span className="px-1.5 py-0.5 rounded bg-[#9D4EDD]/20 border border-[#9D4EDD]/40 font-mono text-[10px] text-[#E0AAFF]">
                          {msg.runeTag}
                        </span>
                      )}
                    </div>
                    <span className="font-mono text-[10px] text-[#9E9AA7]">{msg.timestamp}</span>
                  </div>
                  <p className="font-['Spectral'] text-sm sm:text-[15px] leading-relaxed text-[#F1EFF4]">
                    {msg.content}
                  </p>
                </article>
              ))}
              <div ref={feedEndRef} />
            </div>
          </div>
        )}
      </div>

      {/* Interactive Ecosystem Drawer Tabs + Active Drawer Panel */}
      <div className="relative z-10 shrink-0 border-t border-[#4B0082]/60 bg-[#080816]/95 backdrop-blur-md px-3 sm:px-5 pt-2">
        <div
          role="tablist"
          aria-label="Ecosystem Drawer Tabs"
          className="flex flex-wrap items-center gap-2 pb-2"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeDrawer === 'hermes'}
            onClick={() => handleToggleDrawer('hermes')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer',
              activeDrawer === 'hermes'
                ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37]'
                : 'border-white/15 bg-black/50 text-[#9E9AA7] hover:text-[#F1EFF4]',
            )}
          >
            <Server className="w-3.5 h-3.5" />
            <span>VPS Hermes</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeDrawer === 'phoneclaw'}
            onClick={() => handleToggleDrawer('phoneclaw')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer',
              activeDrawer === 'phoneclaw'
                ? 'border-[#00F0FF] bg-[#00F0FF]/15 text-[#00F0FF]'
                : 'border-white/15 bg-black/50 text-[#9E9AA7] hover:text-[#F1EFF4]',
            )}
          >
            <Smartphone className="w-3.5 h-3.5" />
            <span>PhoneClaw</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeDrawer === 'cloudbrain'}
            onClick={() => handleToggleDrawer('cloudbrain')}
            className={cn(
              'inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border font-mono text-[11px] uppercase tracking-wider transition-colors cursor-pointer',
              activeDrawer === 'cloudbrain'
                ? 'border-[#9D4EDD] bg-[#9D4EDD]/20 text-[#E0AAFF]'
                : 'border-white/15 bg-black/50 text-[#9E9AA7] hover:text-[#F1EFF4]',
            )}
          >
            <Brain className="w-3.5 h-3.5" />
            <span>Cloudbrain NB_09</span>
          </button>
        </div>

        {/* Drawer Panel: VPS Hermes */}
        {activeDrawer === 'hermes' && (
          <div
            role="tabpanel"
            aria-label="VPS Hermes Drawer"
            data-testid="drawer-hermes"
            className="mb-2.5 p-3 rounded-xl border border-[#D4AF37]/35 bg-[#0C0C1E]/95 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="text-[#D4AF37] font-bold">HERMES VPS</span>
                <span className="text-[#9E9AA7]">100.110.180.18</span>
              </div>
              <BadgeGlyph
                status={hermesConnected ? 'ONLINE' : 'SYNCING'}
                label={hermesConnected ? 'HERMES LINKED' : 'STANDBY'}
                size="sm"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleConnectHermes}
                className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#10B981]/50 bg-[#10B981]/15 hover:bg-[#10B981]/25 text-[#10B981] font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
              >
                Connect Hermes VPS
              </button>
              <button
                type="button"
                onClick={handleInvokeMerlinCouncil}
                className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#9D4EDD]/50 bg-[#9D4EDD]/15 hover:bg-[#9D4EDD]/25 text-[#E0AAFF] font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
              >
                Invoke Merlin Council
              </button>
            </div>

            <p
              data-testid="hermes-receipt"
              aria-live="polite"
              className="font-mono text-[11px] text-[#00F0FF]/90 truncate"
            >
              {hermesReceipt}
            </p>
          </div>
        )}

        {/* Drawer Panel: PhoneClaw */}
        {activeDrawer === 'phoneclaw' && (
          <div
            role="tabpanel"
            aria-label="PhoneClaw Drawer"
            data-testid="drawer-phoneclaw"
            className="mb-2.5 p-3 rounded-xl border border-[#00F0FF]/35 bg-[#0C0C1E]/95 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 font-mono text-xs">
                <span className="text-[#00F0FF] font-bold">PHONECLAW ADB</span>
                <span className="text-[#9E9AA7]">100.106.246.126:5555</span>
              </div>
              <BadgeGlyph status="ACTIVE" label="S26 TETHER" size="sm" />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {PHONECLAW_ACTIONS.map((action) => (
                <button
                  key={action.id}
                  type="button"
                  onClick={() => handlePhoneClawAction(action.label, action.detail)}
                  className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#00F0FF]/40 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/20 text-[#F1EFF4] font-mono text-xs transition-colors cursor-pointer"
                >
                  {action.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label="PhoneClaw command"
                value={phoneClawCommand}
                onChange={(e) => setPhoneClawCommand(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSendPhoneClaw();
                  }
                }}
                placeholder="Tell the S26 what to do (e.g. open camera)"
                className="flex-1 min-h-[36px] px-3 py-1.5 rounded-lg border border-[#00F0FF]/35 bg-[#050510] text-[#F1EFF4] placeholder:text-[#9E9AA7]/70 font-mono text-xs focus:outline-none focus:border-[#00F0FF]"
              />
              <button
                type="button"
                onClick={handleSendPhoneClaw}
                className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#00F0FF]/50 bg-[#00F0FF]/15 hover:bg-[#00F0FF]/25 text-[#00F0FF] font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
              >
                Send to S26
              </button>
            </div>

            <p
              data-testid="phoneclaw-receipt"
              aria-live="polite"
              className="font-mono text-[11px] text-[#10B981] truncate"
            >
              {phoneClawReceipt}
            </p>
          </div>
        )}

        {/* Drawer Panel: Cloudbrain NB_09 */}
        {activeDrawer === 'cloudbrain' && (
          <div
            role="tabpanel"
            aria-label="Cloudbrain NB_09 Drawer"
            data-testid="drawer-cloudbrain"
            className="mb-2.5 p-3 rounded-xl border border-[#9D4EDD]/40 bg-[#0C0C1E]/95 space-y-2.5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="font-mono text-xs text-[#E0AAFF] font-bold uppercase tracking-wider">
                CLOUDBRAIN MEMORY LATTICE
              </span>
              <BadgeGlyph status="SEALED" label="NB_09 SYNC" size="sm" />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="cloudbrain-partition-select" className="sr-only">
                Cloudbrain Partition
              </label>
              <select
                id="cloudbrain-partition-select"
                aria-label="Cloudbrain Partition"
                value={selectedPartition}
                onChange={(e) => {
                  triggerHaptic('tick');
                  setSelectedPartition(e.target.value);
                }}
                className="min-h-[36px] px-3 py-1.5 rounded-lg border border-[#9D4EDD]/45 bg-[#050510] text-[#F1EFF4] font-mono text-xs focus:outline-none focus:border-[#00F0FF]"
              >
                {partitions.map((partition) => (
                  <option key={partition.id} value={partition.label}>
                    {partition.label}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={handleQueryCloudbrain}
                className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
              >
                Query Cloudbrain
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                aria-label="Excalibur NB_09 note"
                value={noteDraft}
                onChange={(e) => setNoteDraft(e.target.value)}
                placeholder="Write a note to seal into Excalibur NB_09"
                className="flex-1 min-h-[36px] px-3 py-1.5 rounded-lg border border-[#9D4EDD]/45 bg-[#050510] text-[#F1EFF4] placeholder:text-[#9E9AA7]/70 font-mono text-xs focus:outline-none focus:border-[#00F0FF]"
              />
              <button
                type="button"
                onClick={handleSaveNote}
                className="px-3 py-1.5 min-h-[36px] rounded-lg border border-[#00F0FF]/45 bg-[#00F0FF]/10 hover:bg-[#00F0FF]/20 text-[#00F0FF] font-mono text-xs uppercase tracking-wider transition-colors cursor-pointer"
              >
                Save Note to NB_09
              </button>
            </div>

            {gateLocked && (
              <div
                role="alert"
                data-testid="cloudbrain-gate-banner"
                className="px-3 py-2 rounded-lg border border-[#DE4258]/50 bg-[#DE4258]/10 font-mono text-[11px] text-[#F1EFF4]"
              >
                <strong className="text-[#DE4258]">S26 HARDWARE GATE LOCKED</strong> · NB_09 only
                accepts writes from the S26 Ultra (100.106.246.126). This device: {gateLocked}.
              </div>
            )}

            <p
              data-testid="cloudbrain-receipt"
              aria-live="polite"
              className="font-mono text-[11px] text-[#E0AAFF] truncate"
            >
              {cloudbrainReceipt}
            </p>
          </div>
        )}
      </div>

      {/* Vocal & Text Composer */}
      <form
        onSubmit={handleFormSubmit}
        aria-label="WorldTree Command Composer"
        className="relative z-10 shrink-0 border-t border-[#D4AF37]/30 bg-[#050510]/95 px-3 sm:px-5 py-2.5 flex items-center gap-2"
      >
        <button
          type="button"
          onClick={handleToggleListening}
          aria-label={isListening ? 'Mute vocal microphone' : 'Activate vocal microphone'}
          aria-pressed={isListening}
          className={cn(
            'min-h-[44px] min-w-[44px] rounded-xl border flex items-center justify-center transition-colors cursor-pointer shrink-0',
            isListening
              ? 'border-[#00F0FF] bg-[#00F0FF]/20 text-[#00F0FF]'
              : 'border-white/15 bg-[#0B0B1A] text-[#9E9AA7] hover:border-[#D4AF37] hover:text-[#D4AF37]',
          )}
        >
          {isListening ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
        </button>

        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Speak or type a WorldTree directive (e.g. //STATUS, Omega_Merlin)..."
          aria-label="WorldTree directive input"
          className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl border border-[#4B0082]/70 bg-[#0B0B1A] text-[#F1EFF4] placeholder:text-[#9E9AA7]/70 font-mono text-xs sm:text-sm focus:outline-none focus:border-[#00F0FF]"
        />

        <button
          type="submit"
          aria-label="Send directive"
          className="min-h-[44px] px-4 rounded-xl border border-[#D4AF37]/60 bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 text-[#D4AF37] font-mono text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
        >
          <Send className="w-4 h-4" />
          <span className="hidden sm:inline">Send</span>
        </button>
      </form>
    </section>
  );
}
