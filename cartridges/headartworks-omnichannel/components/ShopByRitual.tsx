import React, { useState } from "react";

/**
 * Lady_Vivienne Directive: Deploy 'Shop by Ritual' metaphysical mapping infrastructure for deep topological search intent.
 * Enforces Luxury Minimalist Brutalism (#0B0B0E, #C86446, #D4AF37) with WCAG 2.1 AA accessibility.
 * Maps human emotional states and energetic shifts directly to physical artisan craft.
 */

export interface RitualDefinition {
  id: string;
  title: string;
  archetype: string;
  intention: string;
  atmosphericDescription: string;
  recommendedScents: string[];
  ritualElements: {
    candle: string;
    incenseOrSpray: string;
    vesselFinish: string;
  };
  seoTopologicalKeywords: string[];
  bundleSku: string;
  priceUsd: number;
}

export const RITUAL_TOPOLOGY: RitualDefinition[] = [
  {
    id: "solstice-reset",
    title: "Lake Erie Solstice Reset",
    archetype: "Atmospheric Clearing & Grounding",
    intention: "Purge heavy cognitive static and transition into cold-weather sanctuary.",
    atmosphericDescription:
      "Inspired by the twilight chill over Lake Erie. Cardamom warmth balances crisp cedarwood, while pure soy flame provides gentle negative-ion air purification.",
    recommendedScents: ["Amber Cedarwood", "Midnight Incense"],
    ritualElements: {
      candle: "Amber Cedarwood 12oz Soy Candle",
      incenseOrSpray: "Midnight Frankincense Cones (24ct)",
      vesselFinish: "Matte Obsidian Ceramic",
    },
    seoTopologicalKeywords: [
      "cleveland metaphysical candles",
      "ohio winter solstice ritual",
      "negative ion soy candle cleansing",
      "artisan energetic clearing",
    ],
    bundleSku: "RITUAL-SOLSTICE-RESET",
    priceUsd: 58.0,
  },
  {
    id: "sovereign-shield",
    title: "The Sovereign Executive Shield",
    archetype: "Mental Clarity & High Focus",
    intention: "Sharpen discernment, command physical presence, and reject ambient distraction.",
    atmosphericDescription:
      "Vibrant bergamot peel meets dry smoky agarwood and dark Atlas cedar. Formulated to stimulate alpha brainwave states and command spatial authority.",
    recommendedScents: ["Royal Oud & Bergamot"],
    ritualElements: {
      candle: "Royal Oud Titanium Candle (10oz)",
      incenseOrSpray: "Fine Body & Atmosphere Spray (3.4oz)",
      vesselFinish: "Brushed Titanium Alloy",
    },
    seoTopologicalKeywords: [
      "focus aromatherapy candle",
      "executive presence oud spray",
      "cleveland artisan luxury scent",
      "grounding cedarwood ritual",
    ],
    bundleSku: "RITUAL-SOVEREIGN-SHIELD",
    priceUsd: 64.0,
  },
  {
    id: "midnight-sanctuary",
    title: "Midnight Temple Sanctuary",
    archetype: "Sacred Truth-Seeking & Quiet Reflection",
    intention: "Quiet the discursive mind and open an acoustic/aromatic doorway to deep inner truth.",
    atmosphericDescription:
      "Ancient raw frankincense tears and earthy Somalian myrrh balanced with smoked Tahitian vanilla and dark leather notes. The ultimate meditative hearth.",
    recommendedScents: ["Midnight Incense", "Amber Cedarwood"],
    ritualElements: {
      candle: "Midnight Incense Luxora Relic (14oz)",
      incenseOrSpray: "Cold-Process Saponified Soap Bar",
      vesselFinish: "Luxora Gold Relic",
    },
    seoTopologicalKeywords: [
      "meditation incense ohio",
      "temple frankincense cones",
      "truth seeker artisan candle",
      "cleveland handmade metaphysical shop",
    ],
    bundleSku: "RITUAL-MIDNIGHT-SANCTUARY",
    priceUsd: 68.0,
  },
];

export const ShopByRitual: React.FC<{
  onSelectRitual?: (ritual: RitualDefinition) => void;
  className?: string;
}> = ({ onSelectRitual, className = "" }) => {
  const [selectedRitualId, setSelectedRitualId] = useState<string>("solstice-reset");
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [addedSuccess, setAddedSuccess] = useState<boolean>(false);

  const active = RITUAL_TOPOLOGY.find((r) => r.id === selectedRitualId) || RITUAL_TOPOLOGY[0];

  const handleAddToCart = async () => {
    setIsAdding(true);
    if (onSelectRitual) onSelectRitual(active);

    // Call WebMCP registry if available
    if (typeof window !== "undefined" && window.__WEBMCP_REGISTRY) {
      await window.__WEBMCP_REGISTRY.add_bundle_to_cart({
        bundle_id: active.bundleSku,
        vessel: active.ritualElements.vesselFinish,
      });
    }

    setTimeout(() => {
      setIsAdding(false);
      setAddedSuccess(true);
      setTimeout(() => setAddedSuccess(false), 3000);
    }, 400);
  };

  return (
    <section
      aria-labelledby="ritual-heading"
      className={`w-full max-w-5xl mx-auto my-12 p-8 bg-[#0B0B0E] border border-[#D4AF37]/30 text-[#F8F7F4] shadow-2xl relative ${className}`}
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between border-b border-[#D4AF37]/20 pb-4 mb-8 gap-4">
        <div>
          <span className="text-[10px] uppercase font-mono tracking-widest text-[#C86446]">
            Metaphysical Intent Architecture
          </span>
          <h2 id="ritual-heading" className="text-3xl font-serif text-[#F8F7F4] mt-1">
            Shop by Intention & Ritual
          </h2>
        </div>
        <p className="text-xs font-mono text-[#D4AF37]/80 uppercase">
          Topological Sensory Index · Cleveland, OH
        </p>
      </div>

      {/* Ritual Selector Buttons */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8" role="tablist">
        {RITUAL_TOPOLOGY.map((ritual) => {
          const isCurrent = ritual.id === selectedRitualId;
          return (
            <button
              key={ritual.id}
              role="tab"
              aria-selected={isCurrent}
              onClick={() => setSelectedRitualId(ritual.id)}
              className={`p-4 text-left border transition-all ${
                isCurrent
                  ? "bg-[#141419] border-[#D4AF37] ring-1 ring-[#D4AF37]"
                  : "bg-[#0B0B0E] border-[#D4AF37]/20 hover:border-[#D4AF37]/50"
              }`}
            >
              <span className="text-[10px] font-mono uppercase text-[#C86446] block mb-1">
                {ritual.archetype}
              </span>
              <h3 className="text-base font-semibold text-[#F8F7F4]">{ritual.title}</h3>
              <span className="text-xs font-mono text-[#D4AF37] mt-2 block">
                ${ritual.priceUsd.toFixed(2)} USD
              </span>
            </button>
          );
        })}
      </div>

      {/* Active Ritual Deep Details */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center bg-[#141419] p-6 border border-[#D4AF37]/15">
        <div className="md:col-span-7 space-y-4">
          <div className="inline-block px-2.5 py-0.5 text-[10px] font-mono uppercase bg-[#C86446]/20 border border-[#C86446]/40 text-[#C86446]">
            Intention: {active.intention}
          </div>
          <h4 className="text-xl font-serif text-[#F8F7F4]">{active.title}</h4>
          <p className="text-xs text-[#F8F7F4]/75 font-light leading-relaxed">
            {active.atmosphericDescription}
          </p>

          {/* Elemental Ritual Artifacts */}
          <div className="space-y-2 pt-2 border-t border-[#D4AF37]/15 text-xs font-mono">
            <div className="flex items-center justify-between text-[#F8F7F4]/90">
              <span className="text-[#D4AF37]">· Flame Element:</span>
              <span>{active.ritualElements.candle}</span>
            </div>
            <div className="flex items-center justify-between text-[#F8F7F4]/90">
              <span className="text-[#C86446]">· Aromatic Dispersion:</span>
              <span>{active.ritualElements.incenseOrSpray}</span>
            </div>
            <div className="flex items-center justify-between text-[#F8F7F4]/90">
              <span className="text-[#F8F7F4]/60">· Vessel Matrix:</span>
              <span className="text-[#F8F7F4]">{active.ritualElements.vesselFinish}</span>
            </div>
          </div>
        </div>

        {/* Action Panel */}
        <div className="md:col-span-5 flex flex-col justify-center items-center p-6 bg-[#0B0B0E] border border-[#D4AF37]/25 text-center space-y-4">
          <span className="text-[10px] font-mono uppercase tracking-widest text-[#F8F7F4]/60">
            Curated 2-Piece Ritual Set
          </span>
          <div className="text-3xl font-serif text-[#D4AF37]">
            ${active.priceUsd.toFixed(2)}
          </div>
          <span className="text-[11px] text-[#C86446] font-mono">
            Includes Complimentary Small-Batch Batch Card
          </span>

          <button
            onClick={handleAddToCart}
            disabled={isAdding}
            className="w-full py-3 px-6 bg-[#D4AF37] hover:bg-[#c29e2f] text-[#0B0B0E] font-semibold text-xs tracking-widest uppercase transition-colors flex items-center justify-center space-x-2 shadow-lg disabled:opacity-50"
          >
            {isAdding ? (
              <span>Preparing Bundle...</span>
            ) : addedSuccess ? (
              <span className="text-[#0B0B0E] font-bold">✓ Added to Sanctuary Bag</span>
            ) : (
              <span>Begin This Ritual</span>
            )}
          </button>
        </div>
      </div>
    </section>
  );
};
