import type React from 'react';
import { cn } from '../../lib/utils';

export interface MemoryGaugeProps {
  usedMB: number;
  ceilingMB?: number;
  variant?: 'linear' | 'circular';
  label?: string;
  warningThresholdPercent?: number;
  className?: string;
}

const GOLD_HEX = '#D4AF37';
const GARNET_HEX = '#DE4258';

export const MemoryGauge: React.FC<MemoryGaugeProps> = ({
  usedMB,
  ceilingMB = 4096,
  variant = 'linear',
  label = 'NODE RAM',
  warningThresholdPercent = 85,
  className,
}) => {
  const safeCeiling = ceilingMB > 0 ? ceilingMB : 4096;
  const rawPercent = (usedMB / safeCeiling) * 100;
  const clampedPercent = Math.min(100, Math.max(0, rawPercent));
  const roundedPercent = Math.round(clampedPercent);
  const isWarning = clampedPercent >= warningThresholdPercent;

  const accentColor = isWarning ? GARNET_HEX : GOLD_HEX;
  const glowColor = isWarning ? 'rgba(222, 66, 88, 0.45)' : 'rgba(212, 175, 55, 0.35)';
  const ariaLabel = `${label}: ${Math.round(usedMB)} MB of ${safeCeiling} MB (${roundedPercent}%)`;

  if (variant === 'circular') {
    const dimension = 88;
    const strokeWidth = 6;
    const radius = (dimension - strokeWidth) / 2 - 4;
    const circumference = 2 * Math.PI * radius;
    const strokeDashoffset = circumference - (clampedPercent / 100) * circumference;

    return (
      <div
        role="meter"
        aria-valuemin={0}
        aria-valuemax={safeCeiling}
        aria-valuenow={usedMB}
        aria-label={ariaLabel}
        data-variant="circular"
        data-warning={isWarning ? 'true' : 'false'}
        className={cn(
          'inline-flex flex-col items-center justify-center rounded-sm border bg-[#050510]/90 p-3 backdrop-blur-md select-none transition-colors duration-300',
          isWarning ? 'border-[#DE4258]/60' : 'border-[#D4AF37]/30',
          className,
        )}
      >
        <div
          className="relative flex items-center justify-center"
          style={{ width: dimension, height: dimension }}
        >
          <svg
            width={dimension}
            height={dimension}
            viewBox={`0 0 ${dimension} ${dimension}`}
            className="-rotate-90"
            aria-hidden="true"
          >
            <circle
              cx={dimension / 2}
              cy={dimension / 2}
              r={radius}
              fill="transparent"
              stroke="rgba(241, 239, 244, 0.12)"
              strokeWidth={strokeWidth}
            />
            <circle
              cx={dimension / 2}
              cy={dimension / 2}
              r={radius}
              fill="transparent"
              stroke={accentColor}
              strokeWidth={strokeWidth}
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              strokeLinecap="butt"
              className="transition-all duration-300 ease-out"
              style={{
                filter: `drop-shadow(0 0 6px ${glowColor})`,
              }}
            />
          </svg>

          <div
            className="absolute inset-0 flex flex-col items-center justify-center font-mono tabular-nums"
            aria-live="polite"
            aria-atomic="true"
          >
            <span
              className="text-sm font-bold leading-none tracking-tight"
              style={{ color: accentColor }}
            >
              {roundedPercent}%
            </span>
            <span className="mt-1 text-[10px] text-[#9E9AA7]">
              {Math.round(usedMB)}/{safeCeiling}
            </span>
          </div>
        </div>

        <span className="mt-2 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#9E9AA7]">
          {label}
        </span>
      </div>
    );
  }

  return (
    <div
      role="meter"
      aria-valuemin={0}
      aria-valuemax={safeCeiling}
      aria-valuenow={usedMB}
      aria-label={ariaLabel}
      data-variant="linear"
      data-warning={isWarning ? 'true' : 'false'}
      className={cn(
        'w-full rounded-sm border bg-[#050510]/90 p-3 backdrop-blur-md transition-colors duration-300',
        isWarning ? 'border-[#DE4258]/60' : 'border-[#D4AF37]/30',
        className,
      )}
    >
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="font-mono text-[11px] font-semibold uppercase tracking-[0.16em] text-[#9E9AA7]">
          {label}
        </span>
        <span
          className="font-mono text-xs font-bold tabular-nums tracking-tight"
          style={{ color: accentColor }}
          aria-live="polite"
          aria-atomic="true"
        >
          {Math.round(usedMB)} / {safeCeiling} MB ({roundedPercent}%)
        </span>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-[2px] border border-white/10 bg-white/5">
        <div
          data-testid="memory-gauge-fill"
          className="h-full transition-all duration-300 ease-out"
          style={{
            width: `${clampedPercent}%`,
            backgroundColor: accentColor,
            boxShadow: `0 0 10px ${glowColor}`,
          }}
        />
      </div>
    </div>
  );
};
