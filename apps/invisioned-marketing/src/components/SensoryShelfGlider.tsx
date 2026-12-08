'use client';

import React from 'react';

/**
 * HEAD ARTWORKS // PIECE 3B: SENSORY SHELF GLIDER (SNAP CAROUSEL & BRUTALIST GRID)
 * File: apps/invisioned-marketing/src/components/SensoryShelfGlider.tsx
 * Lead Knights: SIR_VISAGE (Visual Resonance) & SIR_GARETH (ROI Cartography)
 * Scope: Direct-on-Shelf Formulation Cards with Cold/Hot Throw, Scent Triad, and Purity Ingredients
 * Performance: CSS Scroll-Snap (zero JS animation lag), Zero CLS
 */

export interface SensoryProduct {
  id: string;
  sku: string;
  icon: string;
  title: string;
  subtitle: string;
  priceUsd: string;
  originalPriceUsd?: string;
  moodTag: string;
  specLabel: string;
  coldThrow: string;
  hotThrow: string;
  topNotes: string;
  heartNotes: string;
  baseNotes: string;
  ingredients: string;
}

const PRODUCTS: SensoryProduct[] = [
  {
    id: 'amber-cedarwood',
    sku: 'VAR-CANDLE-AMBER',
    icon: '🕯️',
    title: 'Amber Cedarwood Candle',
    subtitle: '100% Midwestern Domestic Soy Wax',
    priceUsd: '$34.00',
    originalPriceUsd: '$40.00',
    moodTag: 'Restorative Unwind',
    specLabel: '12oz Hand-Poured Glass',
    coldThrow: '5ft',
    hotThrow: '14ft',
    topNotes: 'Sweet Amber, Cardamom',
    heartNotes: 'Atlas Cedar, Iris',
    baseNotes: 'Sandalwood, Cashmere',
    ingredients:
      '100% Midwestern domestic soy wax, lead-free braided cotton wick, therapeutic grade essential oils.',
  },
  {
    id: 'royal-oud-spray',
    sku: 'VAR-BODYSPRAY-OUD',
    icon: '✨',
    title: 'Royal Oud Fine Body Spray',
    subtitle: 'Organic Sugarcane Alcohol Infusion',
    priceUsd: '$28.00',
    moodTag: 'Sovereign Focus',
    specLabel: '3.4oz Glass Flacon',
    coldThrow: '6ft',
    hotThrow: '16ft',
    topNotes: 'Bergamot, Pink Peppercorn',
    heartNotes: 'Royal Agarwood, Rose',
    baseNotes: 'Dark Cedar, Smoked Amber',
    ingredients:
      'Organic cane alcohol, therapeutic grade agarwood extract, distilled botanical hydrosols. Zero phthalates.',
  },
  {
    id: 'midnight-incense',
    sku: 'VAR-INCENSE-MIDNIGHT',
    icon: '🪔',
    title: 'Midnight Raw Incense Cones',
    subtitle: 'Hardwood Charcoal & Sacred Tree Resins',
    priceUsd: '$22.00',
    moodTag: 'Midnight Sanctuary',
    specLabel: '24ct Sealed Tin',
    coldThrow: '8ft',
    hotThrow: '20ft',
    topNotes: 'Raw Frankincense, Black Tea',
    heartNotes: 'Somalian Myrrh, Vanilla',
    baseNotes: 'Rich Leather, Vetiver',
    ingredients:
      'Raw hardwood charcoal, natural makko wood binder, pure Somalian botanical tree resins.',
  },
];

export interface SensoryShelfGliderProps {
  onAddToCart?: (sku: string, title: string) => void;
}

export default function SensoryShelfGlider({ onAddToCart }: SensoryShelfGliderProps) {
  const handleAdd = (product: SensoryProduct) => {
    if (onAddToCart) {
      onAddToCart(product.sku, product.title);
    } else {
      alert(`Added ${product.title} to your bag.`);
    }
  };

  return (
    <section id="sensory-shelf" aria-labelledby="shelf-grid-heading" className="space-y-6">
      {/* Section Header with Telemetry Tags */}
      <div className="border-b border-[#D4AF37]/20 pb-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-[#C86446] font-semibold">
            Direct-on-Shelf Formulation
          </span>
          <h3
            id="shelf-grid-heading"
            className="text-3xl sm:text-4xl font-serif text-[#F9F8F6] mt-1"
          >
            The Sensory Shelf
          </h3>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-[11px] font-mono text-[#D4AF37] sm:hidden flex items-center gap-1.5 animate-pulse bg-[#0E0E12] px-3 py-1 border border-[#D4AF37]/30">
            <span>Swipe Formulations</span> ➔
          </span>
          <span className="text-xs font-mono text-[#D4AF37] bg-[#0E0E12] border border-[#D4AF37]/30 px-3.5 py-1 hidden sm:inline-block">
            Top / Heart / Base & Ingredients Visible
          </span>
        </div>
      </div>

      {/* The Gliding Shelf Container (Mobile Snap Carousel // Desktop 3-Col Grid) */}
      <div className="flex md:grid overflow-x-auto md:overflow-x-visible snap-x snap-mandatory md:snap-none scroll-smooth pb-6 md:pb-0 gap-6 no-scrollbar touch-pan-x -mx-4 px-4 sm:-mx-6 sm:px-6 md:mx-0 md:px-0 md:grid-cols-3">
        {PRODUCTS.map((product) => (
          <article
            key={product.id}
            className="min-w-[85vw] sm:min-w-[340px] md:min-w-0 snap-center md:snap-align-none bg-[#0E0E12] border border-[#D4AF37]/25 hover:border-[#D4AF37] p-5 sm:p-6 flex flex-col justify-between transition-all duration-300 shadow-xl group hover:-translate-y-1.5"
          >
            <div className="space-y-3.5">
              {/* Product Aspect Card Anchor */}
              <div className="relative aspect-[4/5] bg-[#070709] p-4 flex flex-col justify-between overflow-hidden border border-[#D4AF37]/15">
                <div className="flex justify-between items-center text-[10px] font-mono text-[#C86446]">
                  <span className="font-semibold tracking-wider">CLEVELAND CRAFT</span>
                  <span className="text-[#D4AF37]">
                    Throw: {product.coldThrow} / {product.hotThrow}
                  </span>
                </div>

                <div className="my-auto text-center space-y-2.5">
                  <div className="w-16 h-16 mx-auto rounded-full border border-[#D4AF37]/40 flex items-center justify-center text-3xl group-hover:scale-110 transition-transform bg-black/40 shadow-[0_0_20px_rgba(212,175,55,0.15)]">
                    {product.icon}
                  </div>
                  <div className="inline-block px-2.5 py-0.5 bg-[#0E0E12] border border-[#D4AF37] text-[9px] font-mono uppercase text-[#D4AF37] tracking-wider font-semibold">
                    ● Mood: {product.moodTag}
                  </div>
                </div>

                <div className="text-[9px] font-mono text-[#F9F8F6]/50 flex justify-between pt-1 border-t border-white/5">
                  <span>{product.sku}</span>
                  <span>{product.specLabel}</span>
                </div>
              </div>

              {/* Product Title & Pricing */}
              <div>
                <h4 className="text-xl font-serif text-[#F9F8F6] group-hover:text-[#D4AF37] transition-colors">
                  {product.title}
                </h4>
                <div className="flex items-baseline space-x-2 mt-1">
                  <span className="text-lg font-serif text-[#D4AF37] font-bold">
                    {product.priceUsd} USD
                  </span>
                  {product.originalPriceUsd && (
                    <span className="text-xs font-mono text-[#F9F8F6]/40 line-through">
                      {product.originalPriceUsd}
                    </span>
                  )}
                </div>
              </div>

              {/* Scent Triad Direct on Shelf */}
              <div className="p-3 bg-[#070709] border border-[#D4AF37]/15 text-[11px] font-mono space-y-1">
                <div className="flex gap-2">
                  <span className="text-[#C86446] font-bold min-w-[42px]">Top:</span>
                  <span className="text-[#F9F8F6]/80 truncate">{product.topNotes}</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-[#D4AF37] font-bold min-w-[42px]">Heart:</span>
                  <span className="text-[#F9F8F6]/80 truncate">{product.heartNotes}</span>
                </div>
                <div className="flex gap-2">
                  <span className="text-[#F9F8F6]/60 font-bold min-w-[42px]">Base:</span>
                  <span className="text-[#F9F8F6]/80 truncate">{product.baseNotes}</span>
                </div>
              </div>

              {/* Ingredients Direct on Shelf */}
              <div className="text-xs space-y-1">
                <span className="text-[9px] font-mono uppercase text-[#D4AF37] tracking-wider block font-semibold">
                  Purity Formulation:
                </span>
                <p className="text-[11px] text-[#F9F8F6]/75 font-light leading-relaxed">
                  {product.ingredients}
                </p>
              </div>
            </div>

            {/* Direct Add to Sanctuary CTA */}
            <button
              type="button"
              onClick={() => handleAdd(product)}
              className="mt-5 w-full py-2.5 bg-[#D4AF37] hover:bg-[#c49f2b] text-[#070709] font-mono font-bold text-xs uppercase tracking-widest transition-all shadow-md hover:shadow-[0_0_15px_rgba(212,175,55,0.3)]"
            >
              Add to Sanctuary
            </button>
          </article>
        ))}
      </div>
    </section>
  );
}
