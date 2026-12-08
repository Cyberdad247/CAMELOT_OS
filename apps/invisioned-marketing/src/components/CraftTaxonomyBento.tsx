'use client';

import React from 'react';

/**
 * HEAD ARTWORKS // PIECE 3A: CRAFT TAXONOMY BENTO MATRIX
 * File: apps/invisioned-marketing/src/components/CraftTaxonomyBento.tsx
 * Lead Knights: SIR_VISAGE (Visual Resonance) & SIR_BORIS (Brutalist Architecture)
 * Scope: 5 Core Physical Craft Formulations & 2 Sovereign Portal Gateways
 * Archetype: Luxury Minimalist Brutalism (#070709, #D4AF37, #C86446, #F9F8F6)
 * Accessibility: WCAG 2.1 AA Compliant, Zero CLS Layout Lock
 */

export interface CraftCategory {
  num: string;
  badge: string;
  title: string;
  description: string;
  footerMeta: string;
  ctaText: string;
  href: string;
  colSpan: string;
  isPortal?: boolean;
  portalKey?: string;
  accentColor?: string;
}

const CATEGORIES: CraftCategory[] = [
  {
    num: '01',
    badge: 'Flagship Formulation',
    title: 'Artisan Soy Candles',
    description:
      '100% Midwestern domestic soy wax poured into hand-turned obsidian ceramic, brushed titanium, and gold relic vessels. Lead-free braided cotton wicks for a 65+ hour clean burn.',
    footerMeta: 'Cold Throw: 5ft · Hot Throw: 14ft',
    ctaText: 'Explore Pours →',
    href: '#sensory-shelf',
    colSpan: 'lg:col-span-8',
  },
  {
    num: '02',
    badge: 'Atmospheric Aura',
    title: 'Fine Body Sprays',
    description:
      'Organic sugarcane alcohol carrier infused with pure botanical extracts and agarwood resins. High-diffusion personal projection for skin, hair, and private sanctuaries.',
    footerMeta: '3.4oz Glass Flacons',
    ctaText: 'Explore Sprays →',
    href: '#sensory-shelf',
    colSpan: 'lg:col-span-4',
  },
  {
    num: '03',
    badge: 'Somatic Alchemy',
    title: 'Cold-Process Soaps',
    description:
      'Slow 6-week studio cold saponification preserving active botanical glycerin. Formulated with unrefined organic shea butter and raw castor for a dense, restorative lather.',
    footerMeta: '5.5oz Hand-Cut Bars',
    ctaText: 'Explore Bars →',
    href: '#sensory-shelf',
    colSpan: 'lg:col-span-4',
  },
  {
    num: '04',
    badge: 'Sacred Smoke',
    title: 'Raw Charcoal Incense',
    description:
      'Bamboo charcoal cones saturated with wild Somalian myrrh, frankincense, and black tea resins. Formulated with zero synthetic burning accelerants.',
    footerMeta: '24-Cone Sealed Tins',
    ctaText: 'Explore Incense →',
    href: '#sensory-shelf',
    colSpan: 'lg:col-span-4',
  },
  {
    num: '05',
    badge: 'Flameless Dispersion',
    title: 'Aromatic Wax Tarts',
    description:
      'High-throw pure soy break-apart melts for ceramic warmers. Continuous slow aromatic diffusion for private chambers and creative workspaces.',
    footerMeta: '6-Cube Snap Clamshells',
    ctaText: 'View Melts →',
    href: '#sensory-shelf',
    colSpan: 'lg:col-span-4',
  },
  {
    num: 'PORTAL 01',
    badge: '● Encrypted Archive',
    title: 'The Phoenix Portal',
    description:
      'The sovereign literature archive for high-density truth-seekers and esoteric research. Connected directly to automated customer lead defragmentation.',
    footerMeta: '[?key=truth] Ingress',
    ctaText: 'Unlock Entry ⚚',
    href: '#grimoire',
    colSpan: 'lg:col-span-6',
    isPortal: true,
    portalKey: 'TRUTH_ARCHIVE',
    accentColor: '#D4AF37',
  },
  {
    num: 'PORTAL 02',
    badge: '● Local Anchor',
    title: 'Cleveland Studio & Stockists',
    description:
      'Visit physical retail partner locations across Greater Cleveland: West Side Market Artisan Annex, Tremont Craft Collective, and Chagrin Falls Sanctuary.',
    footerMeta: '41.4993° N, 81.6944° W',
    ctaText: 'Find Stockists 📍',
    href: '#stockists',
    colSpan: 'lg:col-span-6',
    isPortal: true,
    portalKey: 'CLEVELAND_STOCKISTS',
    accentColor: '#C86446',
  },
];

export default function CraftTaxonomyBento() {
  return (
    <section id="categories" aria-labelledby="bento-box-heading" className="space-y-6">
      <div className="border-b border-[#D4AF37]/20 pb-4">
        <span className="text-[10px] font-mono uppercase tracking-widest text-[#C86446] font-semibold">
          Stage 2: The Cabin & Controls
        </span>
        <h3 id="bento-box-heading" className="text-3xl sm:text-4xl font-serif text-[#F9F8F6] mt-1">
          The Craft Taxonomy (Bento Matrix)
        </h3>
        <p className="text-xs sm:text-sm text-[#F9F8F6]/70 font-light mt-1">
          5 Core Physical Formulations & 2 Sovereign Portal Gateways Handcrafted in Cleveland, Ohio
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {CATEGORIES.map((cat) => (
          <a
            key={cat.title}
            href={cat.href}
            className={`${cat.colSpan} p-6 sm:p-7 ${
              cat.isPortal
                ? cat.accentColor === '#D4AF37'
                  ? 'bg-gradient-to-br from-[#0E0E12] to-[#1c1810] border-2 border-[#D4AF37]'
                  : 'bg-gradient-to-br from-[#0E0E12] to-[#1a1210] border-2 border-[#C86446]'
                : 'bg-[#0E0E12] border border-[#D4AF37]/25 hover:border-[#D4AF37]'
            } transition-all duration-300 flex flex-col justify-between group shadow-xl hover:-translate-y-1`}
          >
            <div>
              <div className="flex items-center justify-between text-xs font-mono uppercase mb-3.5">
                <span
                  className={`font-bold tracking-wider ${
                    cat.isPortal
                      ? cat.accentColor === '#D4AF37'
                        ? 'text-[#D4AF37]'
                        : 'text-[#C86446]'
                      : 'text-[#D4AF37]'
                  }`}
                >
                  {cat.num}
                </span>
                <span
                  className={`text-[10px] tracking-widest font-semibold ${
                    cat.isPortal
                      ? cat.accentColor === '#D4AF37'
                        ? 'text-[#D4AF37]'
                        : 'text-[#C86446]'
                      : 'text-[#F9F8F6]/60'
                  }`}
                >
                  {cat.badge}
                </span>
              </div>
              <h4
                className={`text-xl sm:text-2xl font-serif mb-2.5 transition-colors ${
                  cat.isPortal
                    ? cat.accentColor === '#D4AF37'
                      ? 'text-[#D4AF37] group-hover:text-[#F9F8F6]'
                      : 'text-[#C86446] group-hover:text-[#F9F8F6]'
                    : 'text-[#F9F8F6] group-hover:text-[#D4AF37]'
                }`}
              >
                {cat.title}
              </h4>
              <p className="text-xs sm:text-sm text-[#F9F8F6]/75 font-light leading-relaxed">
                {cat.description}
              </p>
            </div>

            <div
              className={`mt-6 pt-3.5 border-t ${
                cat.isPortal
                  ? cat.accentColor === '#D4AF37'
                    ? 'border-[#D4AF37]/30'
                    : 'border-[#C86446]/30'
                  : 'border-[#D4AF37]/15'
              } flex items-center justify-between text-xs font-mono`}
            >
              <span className="text-[#F9F8F6]/50 text-[11px]">{cat.footerMeta}</span>
              <span
                className={`font-bold tracking-wider group-hover:translate-x-1 transition-transform ${
                  cat.isPortal
                    ? cat.accentColor === '#D4AF37'
                      ? 'text-[#D4AF37]'
                      : 'text-[#C86446]'
                    : 'text-[#D4AF37]'
                }`}
              >
                {cat.ctaText}
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
}
