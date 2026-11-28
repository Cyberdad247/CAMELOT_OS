import React from "react";

/**
 * Stage 2: The Cabin & Controls — Interactive Bento Box Component
 * Displays:
 *  - 5 Main Categories: Artisan Soy Candles, Wax Tarts, Raw Incense Cones, Cold-Process Soaps, Fine Body Sprays
 *  - 2 Portal Links: The Phoenix Portal (?key=truth) & Cleveland Studio / Stockists Portal
 * Enforces Luxury Minimalist Brutalism (#0B0B0E, #C86446, #D4AF37) with WCAG 2.1 AA accessibility.
 */

export interface BentoCategory {
  index: string;
  badge: string;
  title: string;
  description: string;
  footerTag: string;
  actionText: string;
  href: string;
  gridSpanClass: string;
  bgGlowClass?: string;
  isPortal?: boolean;
}

export const BENTO_CATEGORIES: BentoCategory[] = [
  {
    index: "01",
    badge: "Flagship Formulation",
    title: "Artisan Soy Candles",
    description:
      "100% Midwestern domestic soy wax poured into hand-turned obsidian ceramic, brushed titanium, and gold relic vessels. Lead-free braided cotton wicks for a 65+ hour clean burn.",
    footerTag: "Cold Throw: 5ft · Hot Throw: 14ft",
    actionText: "Explore Pours →",
    href: "#candles",
    gridSpanClass: "lg:col-span-8",
  },
  {
    index: "02",
    badge: "Personal & Atmospheric",
    title: "Fine Body Sprays",
    description:
      "High-concentration eau de parfum atmospheric mists. Royal Oud, Bergamot, and Cardamom formulated for all-day intimate sillage.",
    footerTag: "3.4oz Glass Flacon",
    actionText: "Discover →",
    href: "#sprays",
    gridSpanClass: "lg:col-span-4",
  },
  {
    index: "03",
    badge: "6-Week Slow Cured",
    title: "Cold-Process Soaps",
    description:
      "Unrefined organic Ghana shea butter and extra virgin coconut oil. 100% naturally retained vegetable glycerin for zero dermal stripping.",
    footerTag: "4.5oz Cut Bars",
    actionText: "Shop Soaps →",
    href: "#soaps",
    gridSpanClass: "lg:col-span-4",
  },
  {
    index: "04",
    badge: "Temple Resins",
    title: "Raw Incense Cones",
    description:
      "Hand-rolled raw charcoal cones steeped in Somalian frankincense tears, myrrh resin, and dark smoked Tahitian vanilla.",
    footerTag: "24ct Sealed Tins",
    actionText: "Ignite →",
    href: "#incense",
    gridSpanClass: "lg:col-span-4",
  },
  {
    index: "05",
    badge: "Flameless Dispersion",
    title: "Aromatic Wax Tarts",
    description:
      "High-throw pure soy break-apart melts for warmers. Continuous slow aromatic diffusion for private chambers and creative workspaces.",
    footerTag: "6-Cube Snap Clamshells",
    actionText: "View Melts →",
    href: "#tarts",
    gridSpanClass: "lg:col-span-4",
  },
  {
    index: "PORTAL 01",
    badge: "● ENCRYPTED PORTAL",
    title: "The Phoenix Portal",
    description:
      "The sovereign archive for high-density truth-seekers and esoteric research. Accessible only via sacred access key or verified glyph.",
    footerTag: "[?key=truth]",
    actionText: "Unlock Entry ⚚",
    href: "/phoenix?key=truth",
    gridSpanClass: "lg:col-span-6",
    isPortal: true,
    bgGlowClass: "border-[#D4AF37] bg-gradient-to-br from-[#141419] to-[#1e1910]",
  },
  {
    index: "PORTAL 02",
    badge: "● LOCAL ANCHOR",
    title: "Cleveland Studio & Stockists",
    description:
      "Visit physical retail partner locations across Greater Cleveland: West Side Market Artisan Annex, Tremont Craft Collective, and Chagrin Falls Sanctuary.",
    footerTag: "41.4993° N, 81.6944° W",
    actionText: "Find Stockists 📍",
    href: "#stockists",
    gridSpanClass: "lg:col-span-6",
    isPortal: true,
    bgGlowClass: "border-[#C86446] bg-gradient-to-br from-[#141419] to-[#1c1210]",
  },
];

export const InteractiveBentoBox: React.FC<{ className?: string }> = ({ className = "" }) => {
  return (
    <section aria-labelledby="bento-box-heading" className={`w-full max-w-6xl mx-auto my-12 ${className}`}>
      {/* Header */}
      <div className="border-b border-[#D4AF37]/20 pb-4 mb-8">
        <span className="text-[10px] font-mono uppercase tracking-widest text-[#C86446]">
          The Cabin & Controls · Stage 2
        </span>
        <h2 id="bento-box-heading" className="text-3xl font-serif text-[#F8F7F4] mt-1">
          The Craft Taxonomy
        </h2>
        <p className="text-xs text-[#F8F7F4]/70 font-light mt-1">
          5 Core Physical Formulations & 2 Sovereign Portal Gateways
        </p>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {BENTO_CATEGORIES.map((cat, idx) => (
          <a
            key={idx}
            href={cat.href}
            className={`p-6 bg-[#141419] border border-[#D4AF37]/25 hover:border-[#D4AF37] transition-all duration-300 flex flex-col justify-between group shadow-xl hover:-translate-y-0.5 ${
              cat.gridSpanClass
            } ${cat.bgGlowClass || ""}`}
          >
            <div>
              <div className="flex items-center justify-between text-xs font-mono uppercase mb-3">
                <span className={cat.isPortal ? "text-[#D4AF37] font-bold" : "text-[#D4AF37]"}>
                  {cat.index}
                </span>
                <span className={cat.isPortal ? "text-[#C86446] font-semibold" : "text-[#F8F7F4]/60"}>
                  {cat.badge}
                </span>
              </div>
              <h3 className={`text-xl font-serif mb-2 transition-colors ${
                cat.isPortal ? "text-[#D4AF37] group-hover:text-[#F8F7F4]" : "text-[#F8F7F4] group-hover:text-[#D4AF37]"
              }`}>
                {cat.title}
              </h3>
              <p className="text-xs text-[#F8F7F4]/75 font-light leading-relaxed">
                {cat.description}
              </p>
            </div>

            <div className="mt-6 pt-3 border-t border-[#D4AF37]/15 flex items-center justify-between text-xs font-mono">
              <span className="text-[#F8F7F4]/50">{cat.footerTag}</span>
              <span className="text-[#D4AF37] font-bold group-hover:translate-x-1 transition-transform">
                {cat.actionText}
              </span>
            </div>
          </a>
        ))}
      </div>
    </section>
  );
};
