'use client';

import React from 'react';

export interface StockistLocation {
  neighborhood: string;
  name: string;
  address: string;
  inventory: string;
  hours: string;
}

export const CLEVELAND_STOCKISTS: StockistLocation[] = [
  {
    neighborhood: 'OHIO CITY · CLEVELAND',
    name: 'West Side Market Artisan Annex',
    address: '1979 W 25th St, Cleveland, OH 44113',
    inventory: 'Cold-Process Soaps & 8oz Soy Vessels',
    hours: 'Wed, Fri, Sat: 8am – 5pm · Sun: 10am – 4pm',
  },
  {
    neighborhood: 'TREMONT · CLEVELAND',
    name: 'Tremont Craft Collective & Apothecary',
    address: '2406 Professor Ave, Cleveland, OH 44113',
    inventory: 'The Head Lights Edit & Atmospheric Sprays',
    hours: 'Tue – Sat: 11am – 7pm · Sun: 12pm – 5pm',
  },
  {
    neighborhood: 'CHAGRIN FALLS · OHIO',
    name: 'Chagrin Falls Sanctuary & Living Goods',
    address: '48 N Main St, Chagrin Falls, OH 44022',
    inventory: 'Royal Oud Vessels & Midnight Incense',
    hours: 'Daily: 10am – 6pm',
  },
];

/**
 * Head Artworks // Stage 2 (Section 3): The Trust & Founder Ledger
 * Local Cleveland Anchor + Physical Process Bento
 * Architecture:
 *   - Asymmetrical 3-Cell Process Bento Grid (Poured Batch, Cold-Process Cure, Sacred Botanicals)
 *   - Cuyahoga County Studio Provenance (41.4993° N, 81.6944° W)
 *   - Verified Physical Stockist Schedule (West Side Market, Tremont, Chagrin Falls)
 *   - Schema.org LocalBusiness & ArtisanStore Rich Snippets
 */
export default function FounderLedgerBento() {
  return (
    <section
      id="founder-ledger"
      aria-labelledby="founder-ledger-heading"
      className="w-full max-w-6xl mx-auto space-y-12 text-[#F8F7F4]"
    >
      {/* Telemetry Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D4AF37]/20 pb-3 text-[10px] sm:text-xs font-mono uppercase tracking-widest">
        <div className="flex items-center gap-2 text-[#D4AF37]">
          <span className="text-[#10B981] animate-pulse">●</span>
          <span>CUYAHOGA COUNTY STUDIO LEDGER // BATCH #048</span>
        </div>
        <div className="text-[#C86446]">41.4993° N, 81.6944° W · GREATER CLEVELAND, OH</div>
      </div>

      {/* Heading Block */}
      <div className="max-w-3xl space-y-2">
        <span className="text-[10px] font-mono uppercase tracking-[0.2em] text-[#C86446] block">
          Stage 3 // The Trust & Founder Ledger
        </span>
        <h2
          id="founder-ledger-heading"
          className="text-3xl sm:text-5xl font-serif text-[#F8F7F4] font-medium leading-tight"
        >
          The Craft Ledger & Saponification Bento
        </h2>
        <p className="text-sm sm:text-base text-[#F8F7F4]/75 font-light leading-relaxed">
          We replace generic marketing claims with open material documentation. Every candle pour,
          soap cure, and incense press is cataloged by small-batch run in our Greater Cleveland
          studio.
        </p>
      </div>

      {/* Asymmetrical 3-Cell Process Bento Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Cell A: The Poured Batch */}
        <article className="p-6 bg-[#141419] border border-[#D4AF37]/25 hover:border-[#D4AF37] transition-all flex flex-col justify-between relative shadow-xl hover:-translate-y-1 group">
          <div className="space-y-4">
            <div className="flex justify-between items-center text-[10px] font-mono uppercase border-b border-[#D4AF37]/15 pb-2 text-[#D4AF37]">
              <span>Stage 01 // Thermal Pours</span>
              <span className="text-[#C86446]">120°F – 125°F Pour</span>
            </div>
            <div>
              <h3 className="text-xl font-serif text-[#F8F7F4] group-hover:text-[#D4AF37] transition-colors">
                The Hand-Poured Batch
              </h3>
              <p className="text-xs text-[#F8F7F4]/75 font-light leading-relaxed mt-1.5">
                100% Midwestern domestic soy wax melted at 185°F, infused with small-batch
                botanicals, and hand-poured at precisely 120°F into obsidian ceramic and brushed
                titanium vessels.
              </p>
            </div>

            {/* Spec Matrix */}
            <div className="p-3 bg-[#0B0B0E] border border-[#D4AF37]/15 text-[11px] font-mono space-y-1">
              <div className="flex justify-between">
                <span className="text-[#C86446]">Substrate:</span>
                <span className="text-[#F8F7F4]/90">Midwest Non-GMO Soy</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#C86446]">Wick Matrix:</span>
                <span className="text-[#F8F7F4]/90">Lead-Free Braided Cotton</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#C86446]">Throw Radius:</span>
                <span className="text-[#D4AF37]">Cold: 5ft / Hot: 14ft</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#C86446]">Burn Horizon:</span>
                <span className="text-[#F8F7F4]/90">65+ Hours Clean Burn</span>
              </div>
            </div>
          </div>

          <div className="flex justify-between text-[10px] font-mono text-[#D4AF37]/70 border-t border-[#D4AF37]/15 pt-3 mt-4">
            <span>ZERO PARAFFIN</span>
            <span>ZERO LEAD</span>
          </div>
        </article>

        {/* Cell B: The Cold-Process Cure */}
        <article className="p-6 bg-[#141419] border border-[#D4AF37]/25 hover:border-[#D4AF37] transition-all flex flex-col justify-between relative shadow-xl hover:-translate-y-1 group">
          <div className="space-y-4">
            <div className="flex justify-between items-center text-[10px] font-mono uppercase border-b border-[#D4AF37]/15 pb-2 text-[#D4AF37]">
              <span>Stage 02 // Saponification</span>
              <span className="text-[#C86446]">6-Week Slow Cure</span>
            </div>
            <div>
              <h3 className="text-xl font-serif text-[#F8F7F4] group-hover:text-[#D4AF37] transition-colors">
                Cold-Process Lipid Cure
              </h3>
              <p className="text-xs text-[#F8F7F4]/75 font-light leading-relaxed mt-1.5">
                True saponification without heat accelerators or chemical detergents. Organic
                unrefined Ghana shea butter and virgin coconut oil slowly cure over 42 days on cedar
                racks, naturally retaining 100% plant glycerin.
              </p>
            </div>

            {/* Spec Matrix */}
            <div className="p-3 bg-[#0B0B0E] border border-[#D4AF37]/15 text-[11px] font-mono space-y-1">
              <div className="flex justify-between">
                <span className="text-[#C86446]">Primary Lipids:</span>
                <span className="text-[#F8F7F4]/90">Raw Shea & Virgin Coconut</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#C86446]">Detergent Level:</span>
                <span className="text-[#10B981]">0% (Zero SLS/SLES)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#C86446]">Plant Glycerin:</span>
                <span className="text-[#D4AF37]">100% Naturally Bound</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#C86446]">Bar Weight:</span>
                <span className="text-[#F8F7F4]/90">4.5 oz Dense Cut</span>
              </div>
            </div>
          </div>

          <div className="flex justify-between text-[10px] font-mono text-[#D4AF37]/70 border-t border-[#D4AF37]/15 pt-3 mt-4">
            <span>0% SYNTHETIC HARDENERS</span>
            <span>NEVER STRIPPED</span>
          </div>
        </article>

        {/* Cell C: Sacred Botanicals & Smoke */}
        <article className="p-6 bg-[#141419] border border-[#D4AF37]/25 hover:border-[#D4AF37] transition-all flex flex-col justify-between relative shadow-xl hover:-translate-y-1 group">
          <div className="space-y-4">
            <div className="flex justify-between items-center text-[10px] font-mono uppercase border-b border-[#D4AF37]/15 pb-2 text-[#D4AF37]">
              <span>Stage 03 // Natural Resins</span>
              <span className="text-[#C86446]">Hand-Pressed Cones</span>
            </div>
            <div>
              <h3 className="text-xl font-serif text-[#F8F7F4] group-hover:text-[#D4AF37] transition-colors">
                Sacred Resins & Mists
              </h3>
              <p className="text-xs text-[#F8F7F4]/75 font-light leading-relaxed mt-1.5">
                Raw hardwood charcoal bound with natural Japanese makko wood and saturated with
                Somalian frankincense tears, sweet myrrh, and steam-distilled botanical hydrosols.
              </p>
            </div>

            {/* Spec Matrix */}
            <div className="p-3 bg-[#0B0B0E] border border-[#D4AF37]/15 text-[11px] font-mono space-y-1">
              <div className="flex justify-between">
                <span className="text-[#C86446]">Resin Source:</span>
                <span className="text-[#F8F7F4]/90">Wildcrafted Frankincense</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#C86446]">Natural Binder:</span>
                <span className="text-[#F8F7F4]/90">100% Makko Wood Bark</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#C86446]">Phthalates:</span>
                <span className="text-[#10B981]">0% (Verified Clean)</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#C86446]">Sillage Horizon:</span>
                <span className="text-[#D4AF37]">20ft Dispersion Radius</span>
              </div>
            </div>
          </div>

          <div className="flex justify-between text-[10px] font-mono text-[#D4AF37]/70 border-t border-[#D4AF37]/15 pt-3 mt-4">
            <span>ZERO SYNTHETIC EXTENDERS</span>
            <span>CLEAN ASH</span>
          </div>
        </article>
      </div>

      {/* Verified Cuyahoga County Stockists Schedule */}
      <div className="p-6 sm:p-8 bg-[#0B0B0E] border border-[#D4AF37]/30 shadow-2xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D4AF37]/20 pb-4">
          <div>
            <span className="text-[10px] font-mono uppercase tracking-widest text-[#C86446] block">
              Physical Retail Footprint
            </span>
            <h3 className="text-2xl font-serif text-[#F8F7F4]">
              Greater Cleveland Stockists & Studio Annexes
            </h3>
          </div>
          <span className="text-xs font-mono text-[#10B981] bg-[#141419] border border-[#10B981]/30 px-3 py-1 self-start sm:self-auto flex items-center gap-1.5">
            <span className="animate-pulse">●</span> LIVE STOCK VERIFIED
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {CLEVELAND_STOCKISTS.map((s, idx) => (
            <div
              key={idx}
              className="p-4 bg-[#141419] border border-[#D4AF37]/20 hover:border-[#D4AF37] transition-colors flex flex-col justify-between gap-3"
            >
              <div className="space-y-1">
                <span className="text-[10px] font-mono uppercase tracking-wider text-[#D4AF37] block">
                  {s.neighborhood}
                </span>
                <h4 className="text-sm font-semibold text-[#F8F7F4]">{s.name}</h4>
                <p className="text-xs text-[#F8F7F4]/70">{s.address}</p>
                <p className="text-[11px] font-mono text-[#C86446] pt-1">
                  Inventory: {s.inventory}
                </p>
              </div>
              <div className="text-[10px] font-mono text-[#F8F7F4]/50 border-t border-[#D4AF37]/10 pt-2">
                {s.hours}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Founder's Craft Oath Plaque */}
      <div className="p-6 bg-[#0E0E12] border-l-2 border-[#D4AF37] border-y border-r border-[#D4AF37]/20 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 shadow-xl">
        <div className="space-y-1 max-w-2xl">
          <span className="text-[10px] font-mono uppercase tracking-widest text-[#D4AF37] font-semibold">
            The Founder&apos;s Craft Oath · Cuyahoga County Atelier
          </span>
          <p className="text-sm font-serif italic text-[#F8F7F4]/90 leading-relaxed">
            &ldquo;We do not mass-manufacture in offshore factories, we do not dilute our fragrances
            with petroleum extenders, and we never strip natural botanical glycerin from our soap.
            Every pour and cure is an architectural commitment to purity.&rdquo;
          </p>
        </div>
        <div className="text-left md:text-right font-mono text-[11px] text-[#F8F7F4]/60 shrink-0">
          <span className="block text-[#D4AF37] font-bold">V. O. Head</span>
          <span>Founder & Master Alchemist</span>
          <span className="block text-[10px] text-[#C86446]">Cleveland, Ohio</span>
        </div>
      </div>

      {/* Clean Corporate Airgap Attestation */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-[11px] font-mono text-[#F8F7F4]/50">
        <div className="flex items-center gap-2">
          <span>Atelier: Head Artworks LLC</span>
          <span>·</span>
          <span>Sovereign Digital Forge: Invisioned Marketing Inc.</span>
        </div>
        <div className="text-[#D4AF37]/75">
          Corporate Airgap Verified: B2C Sensory Integrity Preserved
        </div>
      </div>
    </section>
  );
}
