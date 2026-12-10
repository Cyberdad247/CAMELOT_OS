'use client';

import type React from 'react';
import { useEffect, useState } from 'react';

export type VesselFinish =
  | 'Matte Obsidian Ceramic'
  | 'Brushed Titanium Alloy'
  | 'Luxora Gold Relic';

interface VesselOption {
  id: VesselFinish;
  label: string;
  sublabel: string;
  swatchBg: string;
  borderColor: string;
}

const VESSEL_OPTIONS: VesselOption[] = [
  {
    id: 'Matte Obsidian Ceramic',
    label: 'Matte Obsidian Ceramic',
    sublabel: 'Tactile volcanic micro-glaze · Double-thick thermal wall',
    swatchBg: 'bg-[#141419]',
    borderColor: 'border-[#3F3F46]',
  },
  {
    id: 'Brushed Titanium Alloy',
    label: 'Brushed Titanium Alloy',
    sublabel: 'Aerospace satin-finish rim · Resonant chime damping',
    swatchBg: 'bg-[#52525B]',
    borderColor: 'border-[#71717A]',
  },
  {
    id: 'Luxora Gold Relic',
    label: 'Luxora Gold Relic',
    sublabel: '24K gold-leaf electroplate patina · Architectural heirloom',
    swatchBg: 'bg-[#D4AF37]',
    borderColor: 'border-[#D4AF37]',
  },
];

interface HeadLightsBundleEngineProps {
  onVesselChange?: (vessel: VesselFinish) => void;
  className?: string;
}

export const HeadLightsBundleEngine: React.FC<HeadLightsBundleEngineProps> = ({
  onVesselChange,
  className = '',
}) => {
  const [selectedVessel, setSelectedVessel] = useState<VesselFinish>('Matte Obsidian Ceramic');
  const [isCheckingOut, setIsCheckingOut] = useState<boolean>(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  // Scarcity & Countdown Telemetry (Studio Pour Batch #048)
  const totalUnits = 50;
  const remainingUnits = 14;
  const percentageRemaining = Math.round((remainingUnits / totalUnits) * 100);

  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
  }>({ days: 3, hours: 2, minutes: 18, seconds: 45 });

  useEffect(() => {
    const target = Date.now() + 1000 * (60 * 60 * 74 + 18 * 60 + 45); // ~74 hours target
    const interval = setInterval(() => {
      const diff = Math.max(0, target - Date.now());
      setTimeLeft({
        days: Math.floor(diff / (1000 * 60 * 60 * 24)),
        hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
        minutes: Math.floor((diff / 1000 / 60) % 60),
        seconds: Math.floor((diff / 1000) % 60),
      });
    }, 1000);
    return () => clearInterval(interval);
  }, []);

  const handleSelectVessel = (vessel: VesselFinish) => {
    setSelectedVessel(vessel);
    if (onVesselChange) {
      onVesselChange(vessel);
    }
  };

  const handleAtomicCheckout = async () => {
    setIsCheckingOut(true);
    setCheckoutError(null);
    try {
      const res = await fetch('/api/headartworks/bundle-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vessel: selectedVessel }),
      });
      const data = await res.json();
      if (data?.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        throw new Error(data?.error || 'No checkout destination returned');
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Checkout unavailable';
      console.error('[HeadLightsBundleEngine] Checkout failure:', msg);
      setCheckoutError('Studio gateway offline. Redirecting to direct cart reservation...');
      setTimeout(() => {
        window.location.href = 'https://headartwork.myshopify.com/cart?discount=TRIAD_BUNDLE_15';
      }, 1200);
    } finally {
      setIsCheckingOut(false);
    }
  };

  return (
    <section
      id="head-lights-bundle"
      aria-label="The Head Lights Edit Bundle Engine"
      className={`p-6 sm:p-10 bg-[#0B0B0E] border-2 border-[#D4AF37] text-[#F8F7F4] shadow-2xl relative overflow-hidden ${className}`}
    >
      {/* Decorative Atelier Corner Badge */}
      <div className="absolute top-0 right-0 w-24 h-24 pointer-events-none overflow-hidden hidden sm:block">
        <div className="bg-[#D4AF37] text-[#0B0B0E] text-[10px] font-mono font-bold py-1.5 w-36 text-center transform rotate-45 translate-x-9 translate-y-4 shadow-md tracking-wider">
          BATCH #048
        </div>
      </div>

      {/* Header Telemetry & Scarcity Countdown Banner */}
      <div className="border-b border-[#D4AF37]/25 pb-6 mb-8 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#C86446] animate-pulse" />
              <span className="text-[11px] font-mono uppercase tracking-widest text-[#C86446] font-semibold">
                Studio Pour Reservation Active · Cleveland Atelier
              </span>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#D4AF37] hidden sm:inline-block">
                WebMCP Autonomous Node Ready
              </span>
            </div>
            <h2 className="text-3xl sm:text-4xl font-serif text-[#F8F7F4] tracking-tight">
              The Head Lights Edit
            </h2>
            <p className="text-xs sm:text-sm font-light text-[#F8F7F4]/75 max-w-2xl leading-relaxed">
              Complete atmospheric installation for your private sanctuary: hand-poured 12oz
              Midwestern soy candle in architectural vessel, 3.4oz Royal Oud & Bergamot botanical
              mist, and 24 sealed raw charcoal midnight incense cones.
            </p>
          </div>

          {/* Real-Time Ticker Units */}
          <div className="flex items-center space-x-2 text-center font-mono self-start md:self-auto">
            <div className="p-2 bg-[#141419] border border-[#D4AF37]/30 min-w-[50px]">
              <span className="text-lg sm:text-xl font-bold text-[#F8F7F4] block">
                {String(timeLeft.days).padStart(2, '0')}
              </span>
              <span className="text-[9px] text-[#F8F7F4]/60 uppercase">Days</span>
            </div>
            <span className="text-[#D4AF37] font-bold">:</span>
            <div className="p-2 bg-[#141419] border border-[#D4AF37]/30 min-w-[50px]">
              <span className="text-lg sm:text-xl font-bold text-[#F8F7F4] block">
                {String(timeLeft.hours).padStart(2, '0')}
              </span>
              <span className="text-[9px] text-[#F8F7F4]/60 uppercase">Hours</span>
            </div>
            <span className="text-[#D4AF37] font-bold">:</span>
            <div className="p-2 bg-[#141419] border border-[#D4AF37]/30 min-w-[50px]">
              <span className="text-lg sm:text-xl font-bold text-[#F8F7F4] block">
                {String(timeLeft.minutes).padStart(2, '0')}
              </span>
              <span className="text-[9px] text-[#F8F7F4]/60 uppercase">Mins</span>
            </div>
            <span className="text-[#D4AF37] font-bold">:</span>
            <div className="p-2 bg-[#141419] border border-[#D4AF37]/30 min-w-[50px]">
              <span className="text-lg sm:text-xl font-bold text-[#C86446] block">
                {String(timeLeft.seconds).padStart(2, '0')}
              </span>
              <span className="text-[9px] text-[#F8F7F4]/60 uppercase">Secs</span>
            </div>
          </div>
        </div>

        {/* Live Studio Scarcity Bar */}
        <div className="pt-2 space-y-2">
          <div className="flex justify-between items-center text-xs font-mono">
            <span className="text-[#F8F7F4]/75">
              Batch Allocation: <strong className="text-[#D4AF37]">{remainingUnits}</strong> of{' '}
              {totalUnits} Vessels Remaining in Studio Curing Racks
            </span>
            <span className="text-[#C86446] font-semibold tracking-wider">
              {percentageRemaining}% Available
            </span>
          </div>
          <div className="w-full h-2 bg-[#141419] border border-[#D4AF37]/30 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-[#C86446] via-[#D4AF37] to-[#D4AF37] transition-all duration-500"
              style={{ width: `${percentageRemaining}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Grid: Triad Breakdown & Vessel Matrix vs. Instant Checkout Card */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Triad Components + Architectural Vessel Selector */}
        <div className="lg:col-span-7 space-y-6">
          {/* Triad Formulation Breakdown */}
          <div className="space-y-3">
            <span className="text-xs font-mono uppercase tracking-widest text-[#D4AF37] block font-semibold">
              The Sovereign Triad Suite Formulation:
            </span>
            <div className="grid grid-cols-1 gap-3">
              <div className="p-3.5 bg-[#141419] border border-white/10 flex items-start space-x-3.5">
                <span className="font-mono text-sm font-bold text-[#D4AF37] bg-[#D4AF37]/10 px-2 py-0.5 border border-[#D4AF37]/30">
                  01
                </span>
                <div className="space-y-0.5">
                  <h4 className="font-serif text-sm font-semibold text-[#F8F7F4]">
                    12oz Artisan Soy Candle in Chosen Vessel Finish
                  </h4>
                  <p className="text-[11px] font-mono text-[#F8F7F4]/70">
                    100% Non-GMO Midwest Soy Wax · 65+ Hr Burn Time · Hand-Centered Lead-Free Cotton
                    Wick
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-[#141419] border border-white/10 flex items-start space-x-3.5">
                <span className="font-mono text-sm font-bold text-[#D4AF37] bg-[#D4AF37]/10 px-2 py-0.5 border border-[#D4AF37]/30">
                  02
                </span>
                <div className="space-y-0.5">
                  <h4 className="font-serif text-sm font-semibold text-[#F8F7F4]">
                    3.4oz Royal Oud & Bergamot Atmospheric Body Mist
                  </h4>
                  <p className="text-[11px] font-mono text-[#F8F7F4]/70">
                    Italian Bergamot Rind · Wild Damask Rose · Dark Atlas Cedar · Heavyweight Glass
                    Flacon
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-[#141419] border border-white/10 flex items-start space-x-3.5">
                <span className="font-mono text-sm font-bold text-[#D4AF37] bg-[#D4AF37]/10 px-2 py-0.5 border border-[#D4AF37]/30">
                  03
                </span>
                <div className="space-y-0.5">
                  <h4 className="font-serif text-sm font-semibold text-[#F8F7F4]">
                    24-Count Sealed Tin Midnight Raw Charcoal Incense Cones
                  </h4>
                  <p className="text-[11px] font-mono text-[#F8F7F4]/70">
                    Somalian Frankincense Resin · Pure Myrrh Gum · Zero Petrochemical DPG or
                    Synthetic Fixatives
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Vessel Finish Selector */}
          <div className="space-y-3 pt-2">
            <div className="flex justify-between items-center">
              <span className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] font-semibold">
                Select Architectural Vessel Finish:
              </span>
              <span className="text-[10px] font-mono text-[#F8F7F4]/60 uppercase">
                Active: {selectedVessel}
              </span>
            </div>

            <div
              className="grid grid-cols-1 sm:grid-cols-3 gap-3"
              role="radiogroup"
              aria-label="Architectural Vessel Finish Options"
            >
              {VESSEL_OPTIONS.map((v) => {
                const isSelected = selectedVessel === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => handleSelectVessel(v.id)}
                    className={`p-3 text-left border transition-all relative ${
                      isSelected
                        ? 'bg-[#18181F] border-[#D4AF37] shadow-lg ring-1 ring-[#D4AF37]'
                        : 'bg-[#141419] border-white/15 hover:border-[#D4AF37]/60'
                    }`}
                  >
                    <div className="flex items-center space-x-2.5 mb-1.5">
                      <span
                        className={`w-3.5 h-3.5 rounded-full border ${v.swatchBg} ${v.borderColor} inline-block`}
                      />
                      <span className="font-serif text-xs font-semibold text-[#F8F7F4]">
                        {v.label}
                      </span>
                    </div>
                    <p className="text-[10px] font-mono text-[#F8F7F4]/60 leading-tight">
                      {v.sublabel}
                    </p>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Column: Instant Checkout Card & WebMCP Telemetry */}
        <div className="lg:col-span-5 p-6 bg-[#141419] border border-[#D4AF37] text-center space-y-5 shadow-2xl">
          <div className="inline-block px-3 py-1 text-[10px] font-mono uppercase bg-[#C86446]/20 border border-[#C86446]/50 text-[#C86446] font-semibold tracking-wider">
            Signature Triad Suite · 15% Savings
          </div>

          <div className="space-y-1">
            <span className="text-xs font-mono uppercase text-[#F8F7F4]/60 block tracking-wider">
              Complete 3-Piece Atmospheric Suite
            </span>
            <div className="flex items-baseline justify-center space-x-3 pt-1">
              <span className="text-4xl font-serif text-[#D4AF37] font-semibold tracking-tight">
                $78.00 USD
              </span>
              <span className="text-base font-mono text-[#F8F7F4]/40 line-through">$92.00</span>
            </div>
            <span className="text-[11px] font-mono text-[#C86446] block font-medium">
              Auto-Applied Coupon: TRIAD_BUNDLE_15 (Atomic Mutation)
            </span>
          </div>

          <div className="p-3 bg-[#0B0B0E] border border-white/10 text-left space-y-1 text-[11px] font-mono">
            <div className="flex justify-between text-[#F8F7F4]/80">
              <span>Selected Vessel:</span>
              <span className="text-[#D4AF37] font-semibold">{selectedVessel}</span>
            </div>
            <div className="flex justify-between text-[#F8F7F4]/80">
              <span>Fulfillment Node:</span>
              <span className="text-[#F8F7F4]">Cleveland Atelier (41.49° N)</span>
            </div>
            <div className="flex justify-between text-[#F8F7F4]/80">
              <span>Shipping Tier:</span>
              <span className="text-[#34D399]">USPS Priority (Free &gt;$75)</span>
            </div>
          </div>

          {checkoutError && (
            <div className="p-2.5 bg-[#C86446]/10 border border-[#C86446] text-[#C86446] text-xs font-mono">
              {checkoutError}
            </div>
          )}

          <button
            type="button"
            onClick={handleAtomicCheckout}
            disabled={isCheckingOut}
            className="w-full py-4 px-6 bg-[#D4AF37] hover:bg-[#c29e2f] active:bg-[#a98725] text-[#0B0B0E] font-bold text-xs uppercase tracking-widest transition-all shadow-xl disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
          >
            {isCheckingOut ? (
              <>
                <span className="w-3.5 h-3.5 border-2 border-[#0B0B0E] border-t-transparent rounded-full animate-spin" />
                <span>Securing Batch Allocation...</span>
              </>
            ) : (
              <span>Instant Shopify Checkout →</span>
            )}
          </button>

          <div className="space-y-1 text-[10px] text-[#F8F7F4]/60 font-mono">
            <p>Ships same-day from Cleveland studio · 100% plastic-free recyclable packaging</p>
            <p className="text-[9px] text-[#D4AF37]/80">
              Agentic Order Ingress: window.__WEBMCP_REGISTRY.add_bundle_to_cart
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeadLightsBundleEngine;
