import { useCallback, useEffect, useRef, useState } from 'react';
import { ExternalLink, Globe, RefreshCw, Radio, Send, ShieldCheck } from 'lucide-react';
import { CartridgeId, TelemetryData } from '../../types';
import { NativeOrbConsole } from '../orb/NativeOrbConsole';
import { BadgeGlyph } from '../ui/BadgeGlyph';
import { TacticalButton } from '../ui/TacticalButton';
import { triggerHaptic } from '../../lib/haptics';

export const EXCALIBUR_ORB_URL = 'https://excalibur-s26-orb.vercel.app/';
export const EXCALIBUR_ORB_ORIGIN = 'https://excalibur-s26-orb.vercel.app';
export const EXCALIBUR_ORB_LOCAL_URL = '/orb/index.html';

export type OrbSourceMode = 'native' | 'vercel' | 'local';

export interface S26OrbCartridgeProps {
  operator: string;
  leaseId: string;
  telemetry: TelemetryData | null;
  onSelectCartridge?: (id: CartridgeId) => void;
  onExecuteRune?: (rune: string) => void;
  initialMode?: OrbSourceMode;
  hostOriginOverride?: string;
}

const QUICK_RUNES = [
  { label: '//STATUS', rune: '//STATUS' },
  { label: '//BOOT', rune: '//BOOT' },
  { label: '//SYNC_VFS', rune: '//SYNC_VFS_WORKSPACE' },
  { label: '//PLAN', rune: '//PLAN audit architecture' },
];

export function S26OrbCartridge({
  operator,
  leaseId,
  telemetry,
  onSelectCartridge,
  onExecuteRune,
  initialMode = 'native',
  hostOriginOverride,
}: S26OrbCartridgeProps) {
  const currentHostOrigin =
    hostOriginOverride ?? (typeof window !== 'undefined' ? window.location.origin : '');
  const isSelfVercelOrigin = currentHostOrigin === EXCALIBUR_ORB_ORIGIN;

  const [sourceMode, setSourceMode] = useState<OrbSourceMode>(initialMode);
  const [isLoaded, setIsLoaded] = useState(initialMode === 'native');
  const [reloadNonce, setReloadNonce] = useState(0);
  const [bridgeReceipt, setBridgeReceipt] = useState<string>(() => {
    if (initialMode === 'native') {
      return 'Native WorldTree Vocal-to-Command Console active · Zero-iframe latency';
    }
    if (initialMode === 'vercel' && isSelfVercelOrigin) {
      return 'Self-origin recursion shield active → serving local /orb/index.html mirror';
    }
    return 'Aperture standby · awaiting S26 Orb handshake...';
  });
  const iframeRef = useRef<HTMLIFrameElement | null>(null);

  const isRecursionShielded = sourceMode === 'vercel' && isSelfVercelOrigin;
  const activeUrl =
    sourceMode === 'vercel' && !isRecursionShielded ? EXCALIBUR_ORB_URL : EXCALIBUR_ORB_LOCAL_URL;

  const targetOrigin =
    sourceMode === 'vercel' && !isRecursionShielded
      ? EXCALIBUR_ORB_ORIGIN
      : currentHostOrigin || '*';

  const postToOrb = useCallback(
    (payload: Record<string, unknown>) => {
      const targetWindow = iframeRef.current?.contentWindow;
      if (!targetWindow) return false;
      try {
        targetWindow.postMessage(payload, targetOrigin);
        return true;
      } catch {
        return false;
      }
    },
    [targetOrigin],
  );

  // Send handshake when iframe loads or telemetry updates
  const sendHandshake = useCallback(() => {
    const ok = postToOrb({
      type: 'EXCALIBUR_SHELL_HANDSHAKE',
      source: 'excalibur-cmd-1',
      operator,
      leaseId,
      telemetry: telemetry
        ? {
            ramUsageMB: telemetry.ramUsageMB,
            ramCeilingMB: telemetry.ramCeilingMB,
            ramPercent: telemetry.ramPercent,
            globalLoad: telemetry.globalLoad,
          }
        : null,
      timestamp: Date.now(),
    });
    if (ok) {
      setBridgeReceipt(
        isRecursionShielded
          ? 'Self-origin recursion shield active → handshake synced to /orb/index.html'
          : `Handshake synced → ${sourceMode === 'vercel' ? 'excalibur-s26-orb.vercel.app' : 'local /orb mirror'}`,
      );
    }
  }, [isRecursionShielded, leaseId, operator, postToOrb, sourceMode, telemetry]);

  // Listen for trusted postMessage directives from the Orb aperture
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const allowedOrigins = new Set<string>([EXCALIBUR_ORB_ORIGIN]);
      if (typeof window !== 'undefined' && window.location.origin) {
        allowedOrigins.add(window.location.origin);
      }
      if (!allowedOrigins.has(event.origin)) {
        return;
      }

      const data = event.data;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'EXCALIBUR_SWITCH_CARTRIDGE' && typeof data.cartridgeId === 'string') {
        triggerHaptic('tap');
        onSelectCartridge?.(data.cartridgeId as CartridgeId);
        setBridgeReceipt(`Orb requested cartridge → ${data.cartridgeId}`);
      } else if (data.type === 'EXCALIBUR_RUNE_RESULT' && typeof data.rune === 'string') {
        setBridgeReceipt(`Orb executed ${data.rune} [${data.status || 'OK'}]`);
      } else if (data.type === 'EXCALIBUR_EXECUTE_RUNE' && typeof data.rune === 'string') {
        onExecuteRune?.(data.rune);
        setBridgeReceipt(`Dispatched host rune → ${data.rune}`);
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onExecuteRune, onSelectCartridge]);

  // Push periodic telemetry updates once iframe is loaded
  useEffect(() => {
    if (sourceMode === 'native' || !isLoaded || !telemetry) return;
    postToOrb({
      type: 'EXCALIBUR_TELEMETRY_SYNC',
      source: 'excalibur-cmd-1',
      telemetry,
    });
  }, [isLoaded, postToOrb, sourceMode, telemetry]);

  const handleDispatchRune = (rune: string) => {
    triggerHaptic('tap');
    if (sourceMode === 'native') {
      onExecuteRune?.(rune);
      setBridgeReceipt(`Dispatched ${rune} → Native WorldTree Console`);
      return;
    }
    const sent = postToOrb({
      type: 'EXCALIBUR_EXECUTE_RUNE',
      source: 'excalibur-cmd-1',
      rune,
      leaseId,
    });
    setBridgeReceipt(
      sent ? `Dispatched ${rune} → S26 Orb aperture` : `Queued ${rune} (aperture initializing)`,
    );
  };

  const handleToggleSource = (nextMode: OrbSourceMode) => {
    if (nextMode === sourceMode) return;
    triggerHaptic('tap');
    setSourceMode(nextMode);
    if (nextMode === 'native') {
      setIsLoaded(true);
      setBridgeReceipt('Native WorldTree Vocal-to-Command Console active · Zero-iframe latency');
      return;
    }
    setIsLoaded(false);
    if (nextMode === 'vercel' && isSelfVercelOrigin) {
      setBridgeReceipt(
        'Self-origin recursion shield active → serving local /orb/index.html mirror',
      );
    } else {
      setBridgeReceipt(
        nextMode === 'vercel'
          ? 'Switching aperture → https://excalibur-s26-orb.vercel.app/'
          : 'Switching aperture → Local Air-Gap Mirror (/orb/index.html)',
      );
    }
  };

  const handleRefresh = () => {
    triggerHaptic('tick');
    if (sourceMode === 'native') {
      setReloadNonce((n) => n + 1);
      setBridgeReceipt('Native WorldTree Console state refreshed.');
      return;
    }
    setIsLoaded(false);
    setReloadNonce((n) => n + 1);
    setBridgeReceipt('Reloading S26 Orb aperture...');
  };

  const badgeLabel =
    sourceMode === 'native'
      ? 'NATIVE WORLDTREE'
      : isRecursionShielded
        ? 'SHIELDED MIRROR'
        : sourceMode === 'vercel'
          ? 'VERCEL EDGE'
          : 'LOCAL MIRROR';

  return (
    <section
      aria-label="Excalibur S26 Orb Live Aperture"
      className="h-full w-full flex flex-col bg-[#050510] text-[#F1EFF4] overflow-hidden"
    >
      {/* Top Sovereign Aperture Control Strip */}
      <div className="shrink-0 border-b border-[#D4AF37]/30 bg-[#0B0B1A]/95 backdrop-blur-md px-3 sm:px-5 py-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 flex-wrap">
          <div className="flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#00F0FF]" />
            <span className="font-['Cinzel'] text-xs sm:text-sm font-bold tracking-[0.12em] text-[#D4AF37] uppercase">
              S26 ORB APERTURE
            </span>
          </div>

          <BadgeGlyph
            status={sourceMode === 'native' || isLoaded ? 'ONLINE' : 'SYNCING'}
            label={badgeLabel}
            pulse={sourceMode !== 'native' && !isLoaded}
          />

          {/* 3-Way Source Switcher */}
          <div
            role="group"
            aria-label="Orb source selector"
            className="inline-flex rounded-md border border-[#4B0082]/70 bg-black/60 p-0.5 font-mono text-[11px]"
          >
            <button
              type="button"
              onClick={() => handleToggleSource('native')}
              aria-pressed={sourceMode === 'native'}
              className={`px-2.5 py-1.5 min-h-[36px] rounded transition-colors cursor-pointer ${
                sourceMode === 'native'
                  ? 'bg-[#9D4EDD]/25 text-[#E0AAFF] font-bold'
                  : 'text-[#9E9AA7] hover:text-[#F1EFF4]'
              }`}
            >
              Native WorldTree
            </button>
            <button
              type="button"
              onClick={() => handleToggleSource('local')}
              aria-pressed={sourceMode === 'local'}
              className={`px-2.5 py-1.5 min-h-[36px] rounded transition-colors cursor-pointer ${
                sourceMode === 'local'
                  ? 'bg-[#00F0FF]/20 text-[#00F0FF] font-bold'
                  : 'text-[#9E9AA7] hover:text-[#F1EFF4]'
              }`}
            >
              Local Mirror
            </button>
            <button
              type="button"
              onClick={() => handleToggleSource('vercel')}
              aria-pressed={sourceMode === 'vercel'}
              className={`px-2.5 py-1.5 min-h-[36px] rounded transition-colors cursor-pointer ${
                sourceMode === 'vercel'
                  ? 'bg-[#D4AF37]/20 text-[#D4AF37] font-bold'
                  : 'text-[#9E9AA7] hover:text-[#F1EFF4]'
              }`}
            >
              Live Vercel
            </button>
          </div>
        </div>

        {/* Iframe Quick Runes + Refresh + External */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {sourceMode !== 'native' && (
            <>
              <div className="hidden lg:flex items-center gap-1.5">
                {QUICK_RUNES.map((item) => (
                  <button
                    key={item.rune}
                    type="button"
                    onClick={() => handleDispatchRune(item.rune)}
                    className="px-2.5 py-1.5 min-h-[36px] rounded border border-[#4B0082]/60 bg-black/50 hover:border-[#D4AF37] hover:text-[#D4AF37] text-[#F1EFF4]/85 font-mono text-[11px] flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <Send className="w-3 h-3 text-[#00F0FF]" />
                    <span>{item.label}</span>
                  </button>
                ))}
              </div>

              <TacticalButton
                variant="ghost"
                size="sm"
                icon={<RefreshCw className="w-3.5 h-3.5" />}
                onClick={handleRefresh}
                aria-label="Reload S26 Orb aperture"
              >
                Reload
              </TacticalButton>
            </>
          )}

          <a
            href={EXCALIBUR_ORB_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[36px] rounded-lg border border-[#D4AF37]/50 bg-[#D4AF37]/10 text-[#D4AF37] hover:bg-[#D4AF37]/20 font-mono text-xs uppercase tracking-wider transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Pop Out</span>
          </a>
        </div>
      </div>

      {/* Main Viewport: Native WorldTree Console or Iframe Aperture */}
      <div className="flex-1 relative bg-[#050510] overflow-hidden">
        {sourceMode === 'native' ? (
          <NativeOrbConsole
            key={`native-${reloadNonce}`}
            operator={operator}
            leaseId={leaseId}
            telemetry={telemetry}
            onSelectCartridge={onSelectCartridge}
            onExecuteRune={(rune) => {
              setBridgeReceipt(`Executed ${rune} via Native WorldTree Console`);
              onExecuteRune?.(rune);
            }}
            onOpenClassicOrb={() => handleToggleSource('local')}
          />
        ) : (
          <>
            {!isLoaded && (
              <div
                role="status"
                aria-live="polite"
                className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-[#050510]/90 backdrop-blur-md pointer-events-none gap-3"
              >
                <Radio className="w-8 h-8 text-[#00F0FF] animate-pulse" />
                <p className="font-['Cinzel'] text-sm tracking-[0.2em] text-[#D4AF37] uppercase">
                  Linking Excalibur S26 Orb...
                </p>
                <p className="font-mono text-xs text-[#9E9AA7]">{activeUrl}</p>
              </div>
            )}

            <iframe
              key={`${sourceMode}-${reloadNonce}`}
              ref={iframeRef}
              src={activeUrl}
              title="Excalibur S26 Orb — VPS World Tree"
              data-testid="s26-orb-iframe"
              allow="microphone; camera; clipboard-read; clipboard-write; autoplay"
              onLoad={() => {
                setIsLoaded(true);
                sendHandshake();
              }}
              className="w-full h-full border-0 bg-[#050510]"
            />
          </>
        )}
      </div>

      {/* Bridge Receipt Footer */}
      <div className="shrink-0 border-t border-[#4B0082]/60 bg-[#050510]/95 px-3 sm:px-5 py-1.5 flex items-center justify-between text-[11px] font-mono text-[#9E9AA7]">
        <div className="flex items-center gap-2 truncate" aria-live="polite" aria-atomic="true">
          <ShieldCheck className="w-3.5 h-3.5 text-[#10B981] shrink-0" />
          <span className="truncate">{bridgeReceipt}</span>
        </div>
        <span className="hidden sm:inline text-[#D4AF37]/80 shrink-0 ml-4">
          {EXCALIBUR_ORB_URL}
        </span>
      </div>
    </section>
  );
}
