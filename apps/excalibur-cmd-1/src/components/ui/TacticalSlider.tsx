import type React from 'react';
import { useId } from 'react';
import { triggerHaptic } from '../../lib/haptics';
import { cn } from '../../lib/utils';

export interface TacticalSliderProps {
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
  warningThreshold?: number;
  haptic?: boolean;
  disabled?: boolean;
  onChange: (value: number) => void;
  className?: string;
}

export const TacticalSlider: React.FC<TacticalSliderProps> = ({
  label,
  value,
  min = 0,
  max = 100,
  step = 1,
  unit,
  warningThreshold = 85,
  haptic = true,
  disabled = false,
  onChange,
  className,
}) => {
  const inputId = useId();

  const span = max - min;
  const rawPercentage = span > 0 ? ((value - min) / span) * 100 : 0;
  const percentage = Math.min(100, Math.max(0, rawPercentage));
  const isWarning = percentage >= warningThreshold;

  const formattedValue = unit ? (unit === '%' ? `${value}%` : `${value} ${unit}`) : `${value}`;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (disabled) return;
    const nextValue = Number(e.target.value);
    if (haptic) {
      triggerHaptic('tick');
    }
    onChange(nextValue);
  };

  return (
    <div
      data-warning={isWarning ? 'true' : 'false'}
      className={cn(
        'relative flex flex-col gap-2 px-3.5 py-2.5 rounded-lg border transition-colors duration-150',
        'bg-[#050510]/85 text-[#F1EFF4]',
        isWarning
          ? 'border-[#DE4258]/60 shadow-[0_0_16px_rgba(222,66,88,0.2)]'
          : 'border-[#D4AF37]/40 shadow-[0_0_14px_rgba(212,175,55,0.12)]',
        disabled && 'opacity-45 cursor-not-allowed',
        className,
      )}
    >
      {/* Tactical Corner Accents */}
      <span
        className={cn(
          'absolute top-0 left-0 w-1.5 h-1.5 border-t border-l pointer-events-none rounded-tl-sm',
          isWarning ? 'border-[#DE4258]/80' : 'border-[#D4AF37]/60',
        )}
      />
      <span
        className={cn(
          'absolute bottom-0 right-0 w-1.5 h-1.5 border-b border-r pointer-events-none rounded-br-sm',
          isWarning ? 'border-[#DE4258]/80' : 'border-[#D4AF37]/60',
        )}
      />

      {/* Label & Telemetry Readout */}
      <div className="flex items-center justify-between gap-3">
        <label
          htmlFor={inputId}
          className="font-mono text-xs font-medium uppercase tracking-wider text-[#F1EFF4]/80 select-none"
        >
          {label}
        </label>
        <span
          data-testid="tactical-slider-readout"
          className={cn(
            'font-mono text-sm font-semibold tabular-nums tracking-tight',
            isWarning ? 'text-[#DE4258]' : 'text-[#D4AF37]',
          )}
        >
          {formattedValue}
        </span>
      </div>

      {/* Track & Accessible Range Input (44px min touch target) */}
      <div className="relative flex items-center min-h-[44px]">
        {/* Track Background */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 h-1.5 rounded-full bg-white/10 overflow-hidden"
        >
          <div
            className={cn(
              'h-full transition-all duration-100',
              isWarning ? 'bg-[#DE4258]' : 'bg-[#D4AF37]',
            )}
            style={{ width: `${percentage}%` }}
          />
        </div>

        <input
          id={inputId}
          type="range"
          min={min}
          max={max}
          step={step}
          value={value}
          disabled={disabled}
          onChange={handleChange}
          aria-label={label}
          aria-valuemin={min}
          aria-valuemax={max}
          aria-valuenow={value}
          aria-valuetext={formattedValue}
          className={cn(
            'relative z-10 w-full min-h-[44px] bg-transparent cursor-pointer appearance-none',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-offset-[#050510] rounded',
            isWarning
              ? 'accent-[#DE4258] focus-visible:ring-[#DE4258]'
              : 'accent-[#D4AF37] focus-visible:ring-[#D4AF37]',
            disabled && 'cursor-not-allowed',
          )}
        />
      </div>
    </div>
  );
};

TacticalSlider.displayName = 'TacticalSlider';
