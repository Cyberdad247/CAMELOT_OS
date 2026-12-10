import type React from 'react';
import { triggerHaptic } from '../../lib/haptics';
import { cn } from '../../lib/utils';
import { BadgeGlyph } from '../ui/BadgeGlyph';

export type NetworkMeshNodeStatus = 'ONLINE' | 'OFFLINE' | 'SYNCING' | 'AIRGAP' | 'DEGRADED';

export interface NetworkMeshNodeProps {
  name: string;
  tailscaleIp: string;
  latencyMs: number;
  status: NetworkMeshNodeStatus;
  roleLabel?: string;
  selected?: boolean;
  onSelect?: () => void;
  className?: string;
}

const getLatencyTier = (latencyMs: number) => {
  if (latencyMs < 0) {
    return {
      text: '--ms',
      tier: 'unknown',
      classes: 'border-white/15 bg-white/5 text-[#9E9AA7]',
    };
  }
  if (latencyMs < 40) {
    return {
      text: `${Math.round(latencyMs)}ms`,
      tier: 'emerald',
      classes: 'border-[#10B981]/40 bg-[#10B981]/10 text-[#10B981]',
    };
  }
  if (latencyMs < 120) {
    return {
      text: `${Math.round(latencyMs)}ms`,
      tier: 'gold',
      classes: 'border-[#D4AF37]/40 bg-[#D4AF37]/10 text-[#D4AF37]',
    };
  }
  return {
    text: `${Math.round(latencyMs)}ms`,
    tier: 'garnet',
    classes: 'border-[#DE4258]/50 bg-[#DE4258]/10 text-[#DE4258]',
  };
};

export const NetworkMeshNode: React.FC<NetworkMeshNodeProps> = ({
  name,
  tailscaleIp,
  latencyMs,
  status,
  roleLabel,
  selected = false,
  onSelect,
  className,
}) => {
  const latency = getLatencyTier(latencyMs);

  const handleSelect = () => {
    triggerHaptic('tap');
    onSelect?.();
  };

  const containerClasses = cn(
    'flex min-h-[44px] w-full items-center justify-between gap-3 rounded-sm border bg-[#050510]/90 px-3.5 py-2.5 backdrop-blur-md transition-all duration-200',
    selected
      ? 'border-[#D4AF37] shadow-[0_0_16px_rgba(212,175,55,0.22)]'
      : 'border-white/10 hover:border-[#D4AF37]/45',
    onSelect &&
      'cursor-pointer text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]/70 active:scale-[0.99]',
    className,
  );

  const content = (
    <>
      <div className="min-w-0 flex-1">
        <div className="flex items-center gap-2">
          <span
            className="truncate text-sm font-semibold tracking-wide text-[#F1EFF4]"
            style={{ fontFamily: "'Cinzel', serif" }}
          >
            {name}
          </span>
          {roleLabel && (
            <span className="shrink-0 rounded-[2px] border border-[#D4AF37]/30 bg-[#D4AF37]/10 px-1.5 py-0.5 font-mono text-[10px] uppercase tracking-wider text-[#D4AF37]">
              {roleLabel}
            </span>
          )}
        </div>
        <div
          className="mt-0.5 truncate font-mono text-xs tabular-nums text-[#9E9AA7]"
          style={{ fontFamily: "'JetBrains Mono', monospace" }}
        >
          {tailscaleIp}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <span
          data-testid="network-latency-badge"
          data-latency-tier={latency.tier}
          className={cn(
            'inline-flex items-center rounded border px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums tracking-tight',
            latency.classes,
          )}
          style={{ fontFamily: "'JetBrains Mono', monospace" }}
        >
          {latency.text}
        </span>
        <BadgeGlyph status={status} size="sm" />
      </div>
    </>
  );

  if (onSelect) {
    return (
      <button
        type="button"
        onClick={handleSelect}
        aria-pressed={selected}
        data-selected={selected ? 'true' : 'false'}
        className={containerClasses}
      >
        {content}
      </button>
    );
  }

  return (
    <div data-selected={selected ? 'true' : 'false'} className={containerClasses}>
      {content}
    </div>
  );
};
