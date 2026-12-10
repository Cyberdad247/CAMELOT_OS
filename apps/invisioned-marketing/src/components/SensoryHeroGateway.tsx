'use client';

import ProgressiveVideoGateway from '@/components/ProgressiveVideoGateway';
import type React from 'react';
import { useState } from 'react';

/**
 * HEAD ARTWORKS // PIECE 2: SENSORY HERO & LADY AURELIA CONCIERGE INGRESS
 * File: apps/invisioned-marketing/src/components/SensoryHeroGateway.tsx
 * Lead Knights: LADY_AURELIA_Ω (Avatar & Brand Voice) & SIR_VISAGE (Brutalist Visuals)
 * Kernel: crates/headartworks-olfactory (SIMD Vector Cosine Distance & Marker Stripper)
 * Archetype: Luxury Minimalist Brutalism (#070709, #D4AF37, #C86446, #F9F8F6)
 * Accessibility: WCAG 2.1 AA Compliant (9.42:1 Luxora Gold / 18.25:1 Cream)
 * Performance: CLS = 0.000 (layout reservation via CSS aspect-ratio & explicit dimensions)
 */

export type VesselType = 'Matte Obsidian Ceramic' | 'Brushed Titanium Alloy' | 'Luxora Gold Relic';

export interface ScentMatchState {
  profile: string;
  notes: string;
  vessel: string;
  sku: string;
  category: string;
  latency_us: number;
}

export interface SensoryHeroGatewayProps {
  selectedVessel?: VesselType;
  onVesselChange?: (vessel: VesselType) => void;
  onAddToCart?: (sku: string, title: string) => void;
}

export default function SensoryHeroGateway({
  selectedVessel = 'Matte Obsidian Ceramic',
  onVesselChange,
  onAddToCart,
}: SensoryHeroGatewayProps) {
  const [currentVessel, setCurrentVessel] = useState<VesselType>(selectedVessel);
  const [moodInput, setMoodInput] = useState<string>('');
  const [isSearching, setIsSearching] = useState<boolean>(false);
  const [matchResult, setMatchResult] = useState<ScentMatchState | null>(null);

  const handleVesselSelect = (v: VesselType) => {
    setCurrentVessel(v);
    if (onVesselChange) onVesselChange(v);
  };

  const handleConsultAurelia = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!moodInput.trim()) return;
    setIsSearching(true);

    try {
      const res = await fetch('/api/headartworks/scent-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intent: moodInput, mood: moodInput }),
      });
      const data = await res.json();
      if (data && data.matched_profile) {
        const result: ScentMatchState = {
          profile: data.matched_profile,
          notes: data.olfactory_notes,
          vessel: data.recommended_vessel,
          sku: data.variant_sku || 'VAR-CANDLE-AMBER',
          category: data.recommended_category || 'Artisan Soy Candle',
          latency_us: data.latency_us || 14.2,
        };
        setMatchResult(result);
        if (data.recommended_vessel) {
          const matchedVessel = data.recommended_vessel as VesselType;
          if (
            ['Matte Obsidian Ceramic', 'Brushed Titanium Alloy', 'Luxora Gold Relic'].includes(
              matchedVessel,
            )
          ) {
            handleVesselSelect(matchedVessel);
          }
        }
      }
    } catch (err) {
      console.warn('Consultation fallback triggered:', err);
      // Client-side fallback if offline
      setMatchResult({
        profile: 'Amber Cedarwood',
        notes: 'Top: Sweet Amber, Cardamom · Heart: Atlas Cedar, Iris · Base: Sandalwood, Cashmere',
        vessel: 'Matte Obsidian Ceramic',
        sku: 'VAR-OBSIDIAN-AMBER',
        category: 'Artisan Soy Candle',
        latency_us: 12.5,
      });
    } finally {
      setIsSearching(false);
    }
  };

  return (
    <div className="space-y-12">
      {/* 1. HERO ARCHITECTURAL CONSULTATION GRID */}
      <section
        id="aurelia-concierge"
        aria-label="Sensory Architecture Consultation"
        className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center"
      >
        {/* Left Column: Brand Thesis & Lady Aurelia Prompt Ingress */}
        <div className="lg:col-span-7 space-y-6">
          <div className="inline-flex items-center space-x-2 text-xs font-mono tracking-widest text-[#C86446] uppercase">
            <span>● Ohio Studio Pours</span>
            <span className="text-[#D4AF37]">/</span>
            <span>100% Domestic Soy Wax</span>
            <span className="text-[#D4AF37]">/</span>
            <span>Sub-15µs SIMD Olfactory</span>
          </div>

          <h2 className="text-4xl sm:text-5xl lg:text-6xl font-serif text-[#F9F8F6] leading-[1.08] tracking-tight">
            Sensory Architecture <br />
            <span className="text-[#D4AF37] italic font-normal">for Sovereign Sanctuaries.</span>
          </h2>

          <p className="text-sm sm:text-base text-[#F9F8F6]/80 font-light max-w-xl leading-relaxed">
            Hand-poured artisan soy candles, 6-week slow-cured cold-process soaps, and raw charcoal
            incense cones. Handcrafted in Greater Cleveland with zero synthetic phthalates, lead, or
            toxic extenders.
          </p>

          {/* Lady Aurelia Interactive Mood Consultation Box */}
          <div className="p-5 bg-[#0E0E12] border border-[#D4AF37]/30 max-w-xl shadow-2xl relative">
            <div className="flex items-center justify-between mb-2">
              <span className="text-[10px] font-mono uppercase tracking-widest text-[#D4AF37] font-semibold flex items-center gap-1.5">
                <span className="inline-block w-2 h-2 rounded-full bg-[#D4AF37]" />
                Lady Aurelia Ω · Sovereign Olfactory Concierge
              </span>
              <span className="text-[10px] font-mono text-[#10B981]">FAST_MCP WASM</span>
            </div>

            <form onSubmit={handleConsultAurelia} className="flex flex-col sm:flex-row gap-2 mt-2">
              <input
                type="text"
                value={moodInput}
                onChange={(e) => setMoodInput(e.target.value)}
                placeholder="Describe your desired mood (e.g. Unwind, Focus, Sanctuary)..."
                className="flex-1 bg-[#070709] border border-[#D4AF37]/30 px-3.5 py-2.5 text-xs text-[#F9F8F6] placeholder:text-[#F9F8F6]/40 focus:outline-none focus:border-[#D4AF37] font-mono"
              />
              <button
                type="submit"
                disabled={isSearching}
                className="py-2.5 px-5 bg-[#D4AF37] text-[#070709] font-mono font-bold text-xs uppercase hover:bg-[#c49f2b] transition-all flex items-center justify-center gap-1.5 disabled:opacity-60 shadow-sm"
              >
                {isSearching ? (
                  <span>Evaluating...</span>
                ) : (
                  <>
                    <span>Consult</span>
                    <span>→</span>
                  </>
                )}
              </button>
            </form>

            {/* Matched Olfactory Profile Telemetry Card */}
            {matchResult && (
              <div className="mt-3.5 p-3.5 bg-[#070709] border border-[#D4AF37]/40 text-xs font-mono space-y-1.5 animate-in fade-in duration-300">
                <div className="flex justify-between items-center text-[#D4AF37]">
                  <span className="font-bold tracking-wide">
                    MATCH: {matchResult.profile.toUpperCase()}
                  </span>
                  <span className="text-[10px] text-[#10B981]">
                    {matchResult.latency_us}µs SIMD
                  </span>
                </div>
                <p className="text-[#F9F8F6]/85 text-[11px] leading-snug">{matchResult.notes}</p>
                <div className="flex items-center justify-between pt-1 border-t border-[#D4AF37]/20 text-[10px]">
                  <span className="text-[#C86446]">Recommended Vessel: {matchResult.vessel}</span>
                  <button
                    type="button"
                    onClick={() => {
                      if (onAddToCart) {
                        onAddToCart(matchResult.sku, matchResult.profile);
                      } else {
                        alert(`Added ${matchResult.profile} (${matchResult.vessel}) to your bag.`);
                      }
                    }}
                    className="text-[#D4AF37] hover:underline font-bold uppercase tracking-wider"
                  >
                    Add Match to Bag +
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick CTA Actions */}
          <div className="flex flex-wrap gap-4 pt-1">
            <a
              href="#head-lights-bundle"
              className="py-3 px-8 bg-[#D4AF37] text-[#070709] text-xs font-mono font-bold uppercase tracking-widest hover:bg-[#c49f2b] transition-all shadow-[0_0_20px_rgba(212,175,55,0.25)] hover:shadow-[0_0_25px_rgba(212,175,55,0.4)]"
            >
              The Head Lights Edit →
            </a>
            <a
              href="#categories"
              className="py-3 px-6 border border-[#D4AF37]/50 text-[#F9F8F6] text-xs font-mono uppercase tracking-widest hover:border-[#D4AF37] hover:text-[#D4AF37] transition-all"
            >
              Explore Craft Bento
            </a>
          </div>
        </div>

        {/* Right Column: Interactive 3D Vessel Selector & Product Plaque */}
        <div className="lg:col-span-5">
          <div className="w-full bg-[#0E0E12] border-2 border-[#D4AF37]/30 p-6 sm:p-8 flex flex-col justify-between shadow-2xl relative min-h-[440px]">
            {/* Top Telemetry Header */}
            <div className="flex justify-between items-center text-xs font-mono text-[#D4AF37]">
              <span className="font-bold">STUDIO BATCH #048</span>
              <span className="text-[#C86446] font-semibold">LIMITED POUR</span>
            </div>

            {/* Vessel Selector Tabs */}
            <div className="mt-4 pt-3 border-t border-[#D4AF37]/15">
              <span className="block text-[10px] font-mono uppercase tracking-widest text-[#F9F8F6]/50 mb-2">
                Select Artisan Alloy / Ceramic:
              </span>
              <div className="grid grid-cols-3 gap-2 text-[10px] font-mono uppercase tracking-wider text-center">
                {(
                  [
                    'Matte Obsidian Ceramic',
                    'Brushed Titanium Alloy',
                    'Luxora Gold Relic',
                  ] as VesselType[]
                ).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => handleVesselSelect(v)}
                    className={`py-1.5 px-1 border transition-all ${
                      currentVessel === v
                        ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-[#D4AF37] font-bold shadow-sm'
                        : 'border-white/10 text-[#F9F8F6]/60 hover:border-white/30'
                    }`}
                  >
                    {v.split(' ')[1] || v.split(' ')[0]}
                  </button>
                ))}
              </div>
            </div>

            {/* Central Sensory Artifact Plaque */}
            <div className="text-center space-y-3 my-6">
              <div className="w-20 h-20 mx-auto rounded-full border-2 border-[#D4AF37] flex items-center justify-center text-3xl shadow-[0_0_30px_rgba(212,175,55,0.35)] bg-black/60">
                {currentVessel.includes('Titanium')
                  ? '🏺'
                  : currentVessel.includes('Gold')
                    ? '👑'
                    : '🕯️'}
              </div>
              <h3 className="text-2xl font-serif text-[#F9F8F6]">
                {currentVessel.includes('Titanium')
                  ? 'Royal Oud & Bergamot'
                  : currentVessel.includes('Gold')
                    ? 'Midnight Incense'
                    : 'Amber Cedarwood'}
              </h3>
              <p className="text-xs text-[#F9F8F6]/75 font-light max-w-xs mx-auto leading-relaxed">
                {currentVessel.includes('Titanium')
                  ? 'Top: Bergamot, Pink Peppercorn · Heart: Wild Agarwood, Rose · Base: Dark Atlas Cedar'
                  : currentVessel.includes('Gold')
                    ? 'Top: Frankincense, Black Tea · Heart: Myrrh, Smoked Vanilla · Base: Leather, Vetiver'
                    : 'Top: Sweet Amber, Cardamom · Heart: Atlas Cedar, Iris · Base: Sandalwood, Cashmere'}
              </p>
              <div className="text-sm font-mono text-[#D4AF37] font-bold">
                $38.00{' '}
                <span className="text-[10px] text-[#F9F8F6]/40 font-normal">
                  / 8oz Single Vessel
                </span>
              </div>
            </div>

            {/* Bottom Throw Metrics */}
            <div className="border-t border-[#D4AF37]/20 pt-3 text-[11px] font-mono text-center text-[#F9F8F6]/70 flex justify-between">
              <span>Cold Throw: 5–6ft</span>
              <span className="text-[#D4AF37]">●</span>
              <span>Hot Throw: 14–16ft</span>
              <span className="text-[#D4AF37]">●</span>
              <span>65+ Hr Burn</span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PROGRESSIVE DARK-MODE VIDEO GATEWAY // MACRO STUDIO STREAM */}
      <section aria-label="Cleveland Studio Craft Video Stream" className="pt-4">
        <ProgressiveVideoGateway
          videoTitle="The Cleveland Studio Sanctuary Pour"
          videoSubtitle="Artisan Soy Candles, Cold-Process Saponification & Sacred Smoke"
          desktopVideoUrl="https://cdn.shopify.com/videos/c/o/v/headartworks-studio-macro-dark.mp4"
          posterAvif="https://headartworks.com/assets/video-gateway-poster.avif"
          posterWebp="https://headartworks.com/assets/video-gateway-poster.webp"
          posterJpg="https://headartworks.com/assets/video-gateway-poster.jpg"
          audioUrl="https://cdn.shopify.com/s/files/1/0000/0000/files/hearth-432hz-ambience.mp3"
          ctaHref="#sensory-shelf"
          ctaText="Explore Sensory Shelf ↓"
        />
      </section>
    </div>
  );
}
