import React, { useState } from "react";

/**
 * Stage 2: The Cabin & Controls — Sensory Product Card Component
 * Displays Ingredients and Scent Mood Directly on the Shelf!
 * Enforces Luxury Minimalist Brutalism (#0B0B0E, #C86446, #D4AF37) with WCAG 2.1 AA accessibility.
 */

export interface SensoryProductData {
  id: string;
  title: string;
  sku: string;
  price: number;
  compareAtPrice?: number;
  scentMood: string;
  throwRadius: { cold: string; hot: string };
  triad: {
    top: string;
    heart: string;
    base: string;
  };
  keyIngredients: string;
  defaultVessel: "Matte Obsidian Ceramic" | "Brushed Titanium Alloy" | "Luxora Gold Relic";
  imageUrl?: string;
}

export const SAMPLE_PRODUCTS: SensoryProductData[] = [
  {
    id: "prod-amber",
    title: "Amber Cedarwood Artisan Soy Candle",
    sku: "VAR-CANDLE-AMBER",
    price: 34.0,
    compareAtPrice: 40.0,
    scentMood: "Restorative Unwind & Hearth Comfort",
    throwRadius: { cold: "5 ft", hot: "14 ft" },
    triad: {
      top: "Sweet Amber, Cardamom Seed",
      heart: "Atlas Cedarwood, Florentine Iris",
      base: "New Caledonian Sandalwood, Cashmere Musk",
    },
    keyIngredients: "100% Midwestern Domestic Soy Wax, Lead-Free Cotton Wick, Pure Essential Oils",
    defaultVessel: "Matte Obsidian Ceramic",
  },
  {
    id: "prod-oud",
    title: "Royal Oud & Bergamot Atmospheric Spray",
    sku: "VAR-BODYSPRAY-OUD",
    price: 28.0,
    scentMood: "Executive Clarity & Sovereign Focus",
    throwRadius: { cold: "6 ft", hot: "16 ft" },
    triad: {
      top: "Bergamot Rind, Pink Peppercorn",
      heart: "Royal Agarwood (Oud), Damascus Rose",
      base: "Dark Atlas Cedar, Smoked Amber",
    },
    keyIngredients: "Organic Cane Alcohol, Therapeutic Grade Agarwood Extract, Distilled Botanical Hydrosol",
    defaultVessel: "Brushed Titanium Alloy",
  },
  {
    id: "prod-incense",
    title: "Midnight Raw Charcoal Incense Cones",
    sku: "VAR-INCENSE-MIDNIGHT",
    price: 22.0,
    scentMood: "Sacred Meditation & Temple Reflection",
    throwRadius: { cold: "8 ft", hot: "20 ft" },
    triad: {
      top: "Raw Frankincense Tears, Black Tea",
      heart: "Somalian Myrrh Resin, Smoked Vanilla",
      base: "Rich Spanish Leather, Haitian Vetiver",
    },
    keyIngredients: "Raw Hardwood Charcoal, Makko Wood Powder, Pure Botanical Tree Resins",
    defaultVessel: "Luxora Gold Relic",
  },
];

export const SensoryShelfProductCard: React.FC<{
  product?: SensoryProductData;
  onAddToCart?: (product: SensoryProductData, vessel: string) => Promise<void> | void;
  className?: string;
}> = ({ product = SAMPLE_PRODUCTS[0], onAddToCart, className = "" }) => {
  const [selectedVessel, setSelectedVessel] = useState<string>(product.defaultVessel);
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [added, setAdded] = useState<boolean>(false);

  const handleAdd = async () => {
    setIsAdding(true);
    if (onAddToCart) {
      await onAddToCart(product, selectedVessel);
    } else {
      // Direct call fallback
      try {
        await fetch("/cart/add.js", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            items: [{ id: product.sku, quantity: 1, properties: { _vessel: selectedVessel } }],
          }),
        }).catch(() => {});
      } catch {}
    }

    setTimeout(() => {
      setIsAdding(false);
      setAdded(true);
      setTimeout(() => setAdded(false), 2500);
    }, 400);
  };

  return (
    <article
      className={`bg-[#141419] border border-[#D4AF37]/25 hover:border-[#D4AF37] text-[#F8F7F4] flex flex-col justify-between transition-all duration-300 shadow-xl group hover:-translate-y-1 ${className}`}
    >
      <div>
        {/* Media Placeholder & Mood Pill Directly on Shelf */}
        <div className="relative aspect-[4/5] bg-[#0B0B0E] p-6 flex flex-col justify-between overflow-hidden">
          <div className="flex items-center justify-between z-10">
            <span className="text-[10px] font-mono text-[#C86446] uppercase tracking-wider">
              Cleveland Family-Crafted
            </span>
            <span className="text-[9px] font-mono text-[#D4AF37] bg-[#141419]/90 border border-[#D4AF37]/30 px-2 py-0.5">
              Throw: {product.throwRadius.cold} / {product.throwRadius.hot}
            </span>
          </div>

          <div className="my-auto text-center space-y-2">
            <div className="w-16 h-16 mx-auto rounded-full border border-[#D4AF37]/40 flex items-center justify-center text-2xl group-hover:scale-110 transition-transform">
              🕯️
            </div>
            <div className="inline-block px-3 py-1 bg-[#0B0B0E]/90 border border-[#D4AF37] text-[10px] font-mono uppercase tracking-widest text-[#D4AF37]">
              ● Mood: {product.scentMood}
            </div>
          </div>

          <div className="text-[10px] font-mono text-[#F8F7F4]/50 z-10 flex justify-between">
            <span>{product.sku}</span>
            <span>Hand-Turned Vessel</span>
          </div>
        </div>

        {/* Card Body */}
        <div className="p-5 space-y-4">
          <div>
            <h3 className="text-lg font-serif text-[#F8F7F4] group-hover:text-[#D4AF37] transition-colors leading-tight">
              {product.title}
            </h3>
            <div className="flex items-baseline space-x-2 mt-1">
              <span className="text-base font-serif text-[#D4AF37] font-bold">
                ${product.price.toFixed(2)}
              </span>
              {product.compareAtPrice && (
                <span className="text-xs font-mono text-[#F8F7F4]/40 line-through">
                  ${product.compareAtPrice.toFixed(2)}
                </span>
              )}
            </div>
          </div>

          {/* Olfactory Triad Visible on Shelf */}
          <div className="p-3 bg-[#0B0B0E] border border-[#D4AF37]/15 text-xs font-mono space-y-1">
            <div className="flex gap-2">
              <span className="text-[#C86446] font-bold min-w-[38px]">Top:</span>
              <span className="text-[#F8F7F4]/80 truncate">{product.triad.top}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-[#D4AF37] font-bold min-w-[38px]">Heart:</span>
              <span className="text-[#F8F7F4]/80 truncate">{product.triad.heart}</span>
            </div>
            <div className="flex gap-2">
              <span className="text-[#F8F7F4]/60 font-bold min-w-[38px]">Base:</span>
              <span className="text-[#F8F7F4]/80 truncate">{product.triad.base}</span>
            </div>
          </div>

          {/* Raw Ingredients Visible on Shelf */}
          <div className="text-xs space-y-1">
            <span className="text-[10px] font-mono uppercase text-[#D4AF37] tracking-wider block">
              Purity Formulation:
            </span>
            <p className="text-[11px] text-[#F8F7F4]/70 font-light leading-relaxed line-clamp-2">
              {product.keyIngredients}
            </p>
          </div>

          {/* Vessel Selector Buttons on Shelf */}
          <div className="space-y-1.5 pt-1">
            <span className="text-[10px] font-mono uppercase text-[#F8F7F4]/50 block">
              Select Vessel Finish:
            </span>
            <div className="flex flex-wrap gap-1.5 text-[10px] font-mono uppercase">
              {(["Matte Obsidian Ceramic", "Brushed Titanium Alloy", "Luxora Gold Relic"] as const).map(
                (vessel) => (
                  <button
                    key={vessel}
                    type="button"
                    onClick={() => setSelectedVessel(vessel)}
                    className={`py-1 px-2 border transition-colors ${
                      selectedVessel === vessel
                        ? "bg-[#D4AF37] text-[#0B0B0E] font-bold border-[#D4AF37]"
                        : "bg-[#0B0B0E] text-[#F8F7F4] border-[#D4AF37]/20 hover:border-[#D4AF37]"
                    }`}
                  >
                    {vessel.split(" ")[0]}
                  </button>
                )
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Footer Add Button */}
      <div className="p-5 pt-0">
        <button
          type="button"
          onClick={handleAdd}
          disabled={isAdding}
          className="w-full py-2.5 px-4 bg-[#D4AF37] hover:bg-[#c29e2f] text-[#0B0B0E] font-mono font-bold text-xs uppercase tracking-widest transition-colors shadow-lg disabled:opacity-50"
        >
          {isAdding ? "Securing..." : added ? "✓ In Sanctuary Bag" : "Add to Sanctuary"}
        </button>
      </div>
    </article>
  );
};
