'use client';

import type React from 'react';
import { useState } from 'react';

type IngredientTab = 'ingredients' | 'notes' | 'process';

export const PuritySaponificationBento: React.FC<{ className?: string }> = ({ className = '' }) => {
  const [activeTab, setActiveTab] = useState<IngredientTab>('ingredients');

  return (
    <section
      id="ingredients"
      aria-label="Live.Simple.Soap Cold-Process Saponification & Purity Transparency"
      className={`p-6 sm:p-8 bg-[#141419] border border-[#D4AF37]/35 space-y-6 shadow-xl ${className}`}
    >
      {/* Header with 6-Week Cure Badge */}
      <div className="border-b border-[#D4AF37]/20 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-[#C86446] font-semibold block">
            Live.Simple.Soap Cold-Process Synthesis
          </span>
          <h2 className="text-2xl sm:text-3xl font-serif text-[#F8F7F4] mt-0.5">
            Purity & Saponification Transparency
          </h2>
        </div>
        <div className="flex items-center space-x-2">
          <span className="w-2 h-2 rounded-full bg-[#10B981] animate-pulse" />
          <span className="text-xs font-mono text-[#D4AF37] bg-[#0B0B0E] border border-[#D4AF37]/40 px-3 py-1 font-medium">
            6-Week Slow Cure Regimen
          </span>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-[#D4AF37]/20 gap-2">
        <button
          type="button"
          onClick={() => setActiveTab('ingredients')}
          className={`pb-2.5 px-4 text-xs font-mono uppercase transition-colors ${
            activeTab === 'ingredients'
              ? 'border-b-2 border-[#D4AF37] text-[#D4AF37] font-bold'
              : 'text-[#F8F7F4]/60 hover:text-[#F8F7F4]'
          }`}
        >
          Raw Oils & Butters
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('notes')}
          className={`pb-2.5 px-4 text-xs font-mono uppercase transition-colors ${
            activeTab === 'notes'
              ? 'border-b-2 border-[#D4AF37] text-[#D4AF37] font-bold'
              : 'text-[#F8F7F4]/60 hover:text-[#F8F7F4]'
          }`}
        >
          Olfactory Triad
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('process')}
          className={`pb-2.5 px-4 text-xs font-mono uppercase transition-colors ${
            activeTab === 'process'
              ? 'border-b-2 border-[#D4AF37] text-[#D4AF37] font-bold'
              : 'text-[#F8F7F4]/60 hover:text-[#F8F7F4]'
          }`}
        >
          Zero-Strip Pledge
        </button>
      </div>

      {/* Tab 1: Raw Ingredients */}
      {activeTab === 'ingredients' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
          <div className="p-4 bg-[#0B0B0E] border border-[#D4AF37]/20 space-y-1">
            <div className="flex justify-between items-center">
              <span className="font-bold text-[#F8F7F4]">Unrefined Organic Shea Butter</span>
              <span className="font-mono text-[10px] text-[#D4AF37]">GHANA FAIR-TRADE</span>
            </div>
            <p className="text-[11px] text-[#F8F7F4]/70 leading-relaxed">
              Harvested by women’s co-operatives in West Africa. Cold-pressed to preserve
              unsaponifiables that deliver deep dermal lipid replenishment without synthetic
              emulsifiers.
            </p>
          </div>

          <div className="p-4 bg-[#0B0B0E] border border-[#D4AF37]/20 space-y-1">
            <div className="flex justify-between items-center">
              <span className="font-bold text-[#F8F7F4]">Cold-Pressed Virgin Coconut Oil</span>
              <span className="font-mono text-[10px] text-[#D4AF37]">SINGLE-ESTATE</span>
            </div>
            <p className="text-[11px] text-[#F8F7F4]/70 leading-relaxed">
              Single-estate cold expeller pressed. Yields a rich, antimicrobial micro-lather with
              natural lauric acids that gently cleanse without stripping cutaneous sebum.
            </p>
          </div>

          <div className="p-4 bg-[#0B0B0E] border border-[#D4AF37]/20 space-y-1">
            <div className="flex justify-between items-center">
              <span className="font-bold text-[#F8F7F4]">100% Midwestern Domestic Soy Wax</span>
              <span className="font-mono text-[10px] text-[#D4AF37]">USA GROWN</span>
            </div>
            <p className="text-[11px] text-[#F8F7F4]/70 leading-relaxed">
              Grown from non-GMO domestic soybean crops. Zero petroleum paraffin, zero chemical
              hardening agents, delivering an ultra-clean 65+ hour burn with natural crystalline
              frosting.
            </p>
          </div>

          <div className="p-4 bg-[#0B0B0E] border border-[#D4AF37]/20 space-y-1">
            <div className="flex justify-between items-center">
              <span className="font-bold text-[#F8F7F4]">Therapeutic Grade Essential Oils</span>
              <span className="font-mono text-[10px] text-[#D4AF37]">STEAM-DISTILLED</span>
            </div>
            <p className="text-[11px] text-[#F8F7F4]/70 leading-relaxed">
              Steam-distilled Italian bergamot peel, wild Moroccan Atlas cedarwood, and resinous
              Somalian frankincense tears. Zero synthetic phthalates or artificial fixatives.
            </p>
          </div>
        </div>
      )}

      {/* Tab 2: Olfactory Triad */}
      {activeTab === 'notes' && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs font-mono">
          <div className="p-4 bg-[#0B0B0E] border-t-2 border-[#C86446] space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-[#C86446] font-bold uppercase">Top: 0 - 15 Mins</span>
              <span className="text-[10px] text-[#F8F7F4]/50">Volatile Esters</span>
            </div>
            <p className="text-[#F8F7F4] font-medium">
              Sweet Amber, Italian Bergamot Peel, Cardamom Seed
            </p>
            <p className="text-[10px] text-[#F8F7F4]/60">
              Initial atmospheric release upon wick ignition or atomization.
            </p>
          </div>

          <div className="p-4 bg-[#0B0B0E] border-t-2 border-[#D4AF37] space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-[#D4AF37] font-bold uppercase">Heart: 15m - 3 Hrs</span>
              <span className="text-[10px] text-[#F8F7F4]/50">Somatic Core</span>
            </div>
            <p className="text-[#F8F7F4] font-medium">
              Atlas Cedarwood, Royal Wild Agarwood, Florentine Iris
            </p>
            <p className="text-[10px] text-[#F8F7F4]/60">
              Substantive body of the formulation that anchors room presence.
            </p>
          </div>

          <div className="p-4 bg-[#0B0B0E] border-t-2 border-[#F8F7F4]/60 space-y-2">
            <div className="flex justify-between items-center">
              <span className="text-[#F8F7F4]/80 font-bold uppercase">Base: 3 - 12+ Hrs</span>
              <span className="text-[10px] text-[#F8F7F4]/50">Resinous Bed</span>
            </div>
            <p className="text-[#F8F7F4] font-medium">
              New Caledonian Sandalwood, Warm Cashmere, Vetiver Root
            </p>
            <p className="text-[10px] text-[#F8F7F4]/60">
              Long-tail grounding resin notes that linger across private sanctuaries.
            </p>
          </div>
        </div>
      )}

      {/* Tab 3: Zero-Strip Pledge */}
      {activeTab === 'process' && (
        <div className="p-4 bg-[#0B0B0E] border border-white/10 space-y-3 text-xs">
          <p className="text-[#F8F7F4]/80 font-light leading-relaxed">
            Industrial commercial soaps extract naturally occurring glycerin during boiling to sell
            as a separate high-margin commodity in lotions and moisturizers. Our traditional 6-week
            cold-process saponification retains 100% of the natural botanical glycerin inside every
            bar.
          </p>
          <div className="p-3 bg-[#141419] border border-[#D4AF37]/30 font-mono text-[11px] text-[#D4AF37] space-y-1">
            <span className="font-bold block uppercase">[ZERO_STRIP_PLEDGE]:</span>
            <p className="text-[#F8F7F4]/80">
              0% Parabens · 0% Sulfates (SLS / SLES) · 0% Phthalates · 0% Petrochemical Hardening
              Agents · 100% Biodegradable Cuyahoga Watershed Safe.
            </p>
          </div>
        </div>
      )}
    </section>
  );
};

export default PuritySaponificationBento;
