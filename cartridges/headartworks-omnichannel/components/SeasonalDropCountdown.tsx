import React, { useState, useEffect } from "react";

/**
 * Sir_Gareth Directive: Build automated 'Seasonal Drop' countdown components (Ohio Wick House Synthesis).
 * Enforces Luxury Minimalist Brutalism (#0B0B0E, #C86446, #D4AF37) with WCAG 2.1 AA accessibility.
 * Creates clean, authentic urgency around real small-batch studio production runs.
 */

export interface SeasonalDropProps {
  dropName?: string;
  batchNumber?: string;
  targetDateIso?: string;
  totalPourUnits?: number;
  remainingUnits?: number;
  className?: string;
}

export const SeasonalDropCountdown: React.FC<SeasonalDropProps> = ({
  dropName = "Winter Solstice Hearth Pour",
  batchNumber = "Batch #048",
  targetDateIso = new Date(Date.now() + 1000 * 60 * 60 * 74).toISOString(), // ~3 days out
  totalPourUnits = 50,
  remainingUnits = 14,
  className = "",
}) => {
  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  }>({ days: 0, hours: 0, minutes: 0, seconds: 0 });

  useEffect(() => {
    function calculate() {
      const diff = Math.max(0, new Date(targetDateIso).getTime() - Date.now());
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((diff / 1000 / 60) % 60);
      const seconds = Math.floor((diff / 1000) % 60);
      setTimeLeft({ days, hours, minutes, seconds });
    }

    calculate();
    const interval = setInterval(calculate, 1000);
    return () => clearInterval(interval);
  }, [targetDateIso]);

  const percentageRemaining = Math.max(0, Math.min(100, (remainingUnits / totalPourUnits) * 100));

  return (
    <div
      aria-label="Seasonal Studio Drop Countdown"
      className={`w-full max-w-4xl mx-auto my-8 p-6 bg-[#0B0B0E] border-2 border-[#D4AF37]/40 text-[#F8F7F4] shadow-2xl relative overflow-hidden ${className}`}
    >
      {/* Decorative Corner Flashes */}
      <div className="absolute top-0 right-0 w-16 h-16 pointer-events-none overflow-hidden">
        <div className="bg-[#D4AF37] text-[#0B0B0E] text-[9px] font-mono font-bold py-1 w-24 text-center transform rotate-45 translate-x-6 translate-y-3">
          LIMITED
        </div>
      </div>

      <div className="flex flex-col md:flex-row md:items-center justify-between gap-6 border-b border-[#D4AF37]/20 pb-5">
        <div>
          <div className="flex items-center space-x-2">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#C86446] animate-ping" />
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#C86446]">
              Studio Pour Reservation Active
            </span>
          </div>
          <h3 className="text-2xl font-serif text-[#F8F7F4] mt-1">{dropName}</h3>
          <p className="text-xs font-mono text-[#D4AF37] mt-0.5">
            {batchNumber} · Handcrafted in Cleveland, Ohio
          </p>
        </div>

        {/* Real-time Ticker Units */}
        <div className="flex items-center space-x-3 text-center font-mono">
          <div className="p-2.5 bg-[#141419] border border-[#D4AF37]/20 min-w-[54px]">
            <span className="text-xl font-bold text-[#F8F7F4] block">
              {String(timeLeft.days).padStart(2, "0")}
            </span>
            <span className="text-[9px] text-[#F8F7F4]/50 uppercase">Days</span>
          </div>
          <span className="text-[#D4AF37] font-bold">:</span>
          <div className="p-2.5 bg-[#141419] border border-[#D4AF37]/20 min-w-[54px]">
            <span className="text-xl font-bold text-[#F8F7F4] block">
              {String(timeLeft.hours).padStart(2, "0")}
            </span>
            <span className="text-[9px] text-[#F8F7F4]/50 uppercase">Hours</span>
          </div>
          <span className="text-[#D4AF37] font-bold">:</span>
          <div className="p-2.5 bg-[#141419] border border-[#D4AF37]/20 min-w-[54px]">
            <span className="text-xl font-bold text-[#F8F7F4] block">
              {String(timeLeft.minutes).padStart(2, "0")}
            </span>
            <span className="text-[9px] text-[#F8F7F4]/50 uppercase">Mins</span>
          </div>
          <span className="text-[#D4AF37] font-bold">:</span>
          <div className="p-2.5 bg-[#141419] border border-[#D4AF37]/20 min-w-[54px]">
            <span className="text-xl font-bold text-[#C86446] block">
              {String(timeLeft.seconds).padStart(2, "0")}
            </span>
            <span className="text-[9px] text-[#F8F7F4]/50 uppercase">Secs</span>
          </div>
        </div>
      </div>

      {/* Scarcity Bar & Reserve CTAs */}
      <div className="mt-5 space-y-3">
        <div className="flex justify-between items-center text-xs font-mono">
          <span className="text-[#F8F7F4]/70">
            Batch Allocation: <strong className="text-[#D4AF37]">{remainingUnits}</strong> of {totalPourUnits} Vessels Remaining
          </span>
          <span className="text-[#C86446] font-semibold">{percentageRemaining.toFixed(0)}% Left</span>
        </div>

        {/* Progress Bar */}
        <div className="w-full h-2 bg-[#141419] border border-[#D4AF37]/30 rounded-none overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-[#C86446] to-[#D4AF37] transition-all duration-500"
            style={{ width: `${percentageRemaining}%` }}
          />
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
          <p className="text-[11px] text-[#F8F7F4]/60 font-light">
            Once this pour cures and sells out, the formulation archives until next seasonal turn.
          </p>
          <a
            href="#head-lights-bundle"
            className="inline-block py-2 px-5 bg-transparent border border-[#D4AF37] hover:bg-[#D4AF37] hover:text-[#0B0B0E] text-[#D4AF37] text-xs font-mono uppercase tracking-wider transition-colors text-center"
          >
            Reserve From This Batch →
          </a>
        </div>
      </div>
    </div>
  );
};
