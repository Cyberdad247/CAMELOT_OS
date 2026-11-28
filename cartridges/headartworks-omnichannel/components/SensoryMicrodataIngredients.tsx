import React, { useState } from "react";

/**
 * Sir_Visage Directive: Build 'Sensory Microdata' ingredient layout featuring cold-process purity transparency
 * (Live.Simple.Soap Synthesis).
 * Enforces Luxury Minimalist Brutalism with Schema.org Microdata & WCAG 2.1 AA accessibility.
 */

export interface IngredientDetail {
  name: string;
  source: string;
  purityScore: string;
  purpose: string;
  botanicalOrAlloy: string;
}

export interface FormulationMicrodata {
  productName: string;
  productType: "SOAP" | "CANDLE" | "BODY_SPRAY" | "INCENSE";
  coldProcessPurity: string;
  throwRadiusFeet: { cold: number; hot: number };
  cureTimeWeeks: number;
  ingredients: IngredientDetail[];
  olfactoryTriad: {
    top: string[];
    heart: string[];
    base: string[];
  };
}

export const SAMPLE_SOAP_FORMULATION: FormulationMicrodata = {
  productName: "Amber Cedarwood Artisan Cold-Process Bar",
  productType: "SOAP",
  coldProcessPurity: "100% Saponified Food-Grade Oils · 0% Detergent · 0% Synthetic Hardeners",
  throwRadiusFeet: { cold: 4, hot: 10 },
  cureTimeWeeks: 6,
  olfactoryTriad: {
    top: ["Sweet Golden Amber", "Cardamom Seed"],
    heart: ["Atlas Cedar Bark", "Florentine Iris"],
    base: ["New Caledonian Sandalwood", "Cashmere Musk"],
  },
  ingredients: [
    {
      name: "Organic Raw Shea Butter",
      source: "Fair-Trade Ghana Women's Co-op",
      purityScore: "Grade A Unrefined",
      purpose: "Deep dermal lipid replenishment and creamy dense lather",
      botanicalOrAlloy: "Butyrospermum Parkii",
    },
    {
      name: "Virgin Cold-Pressed Coconut Oil",
      source: "Single-Estate Organic Grove",
      purityScore: "100% Pure Extra Virgin",
      purpose: "Antimicrobial fatty acid cleansing and hard long-lasting bar structure",
      botanicalOrAlloy: "Cocos Nucifera",
    },
    {
      name: "Cold-Pressed High-Oleic Sunflower",
      source: "Midwestern USA Regional Farms",
      purityScore: "Non-GMO Cold-Expeller",
      purpose: "Vitamin E antioxidant barrier and conditioning glide",
      botanicalOrAlloy: "Helianthus Annuus",
    },
    {
      name: "Pure Atlas Cedarwood Essential Oil",
      source: "Moroccan Atlas Mountains",
      purityScore: "Steam Distilled Therapeutic Grade",
      purpose: "Grounding neuro-sensory aroma and natural astringent balance",
      botanicalOrAlloy: "Cedrus Atlantica",
    },
    {
      name: "Cosmetic Grade Gold Mica Mineral",
      source: "Ethically Mined, Child-Labor Free",
      purityScore: "99.9% Elemental Mineral Purity",
      purpose: "Subtle Luxora Gold architectural vein throughout obsidian swirl",
      botanicalOrAlloy: "Natural Potassium Aluminum Silicate",
    },
  ],
};

export const SensoryMicrodataIngredients: React.FC<{
  formulation?: FormulationMicrodata;
  className?: string;
}> = ({ formulation = SAMPLE_SOAP_FORMULATION, className = "" }) => {
  const [activeTab, setActiveTab] = useState<"ingredients" | "notes" | "process">("ingredients");

  return (
    <section
      itemScope
      itemType="https://schema.org/Product"
      aria-labelledby="sensory-purity-heading"
      className={`w-full max-w-4xl mx-auto my-8 p-6 bg-[#0B0B0E] border border-[#D4AF37]/30 text-[#F8F7F4] shadow-2xl ${className}`}
    >
      <meta itemProp="name" content={formulation.productName} />
      <meta itemProp="category" content={formulation.productType} />

      {/* Header with Competitor Synthesis: Live.Simple.Soap Cold-Process Purity */}
      <div className="border-b border-[#D4AF37]/20 pb-4 mb-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <span className="text-[10px] uppercase font-mono tracking-widest text-[#C86446]">
              Sensory Transparency Specification
            </span>
            <h2
              id="sensory-purity-heading"
              className="text-2xl font-serif tracking-tight text-[#F8F7F4] mt-1"
            >
              Cold-Process Purity & Sensory Architecture
            </h2>
          </div>
          <div className="text-right">
            <span className="inline-block px-2.5 py-1 text-[11px] font-mono uppercase bg-[#141419] border border-[#D4AF37]/40 text-[#D4AF37]">
              Cure: {formulation.cureTimeWeeks} Weeks Slow-Cured
            </span>
          </div>
        </div>

        <p className="text-sm text-[#F8F7F4]/70 mt-2 font-light">
          {formulation.coldProcessPurity}. Zero synthetic sulfates, zero artificial stabilizers, zero animal testing.
        </p>
      </div>

      {/* Interactive Sensory Tabs */}
      <div className="flex border-b border-[#D4AF37]/20 mb-6" role="tablist">
        <button
          role="tab"
          aria-selected={activeTab === "ingredients"}
          onClick={() => setActiveTab("ingredients")}
          className={`pb-2.5 px-4 text-xs font-mono uppercase tracking-wider transition-colors ${
            activeTab === "ingredients"
              ? "border-b-2 border-[#D4AF37] text-[#D4AF37] font-semibold"
              : "text-[#F8F7F4]/60 hover:text-[#F8F7F4]"
          }`}
        >
          Raw Ingredients ({formulation.ingredients.length})
        </button>
        <button
          role="tab"
          aria-selected={activeTab === "notes"}
          onClick={() => setActiveTab("notes")}
          className={`pb-2.5 px-4 text-xs font-mono uppercase tracking-wider transition-colors ${
            activeTab === "notes"
              ? "border-b-2 border-[#D4AF37] text-[#D4AF37] font-semibold"
              : "text-[#F8F7F4]/60 hover:text-[#F8F7F4]"
          }`}
        >
          Olfactory Triad & Throw
        </button>
        <button
          role="tab"
          aria-selected={activeTab === "process"}
          onClick={() => setActiveTab("process")}
          className={`pb-2.5 px-4 text-xs font-mono uppercase tracking-wider transition-colors ${
            activeTab === "process"
              ? "border-b-2 border-[#D4AF37] text-[#D4AF37] font-semibold"
              : "text-[#F8F7F4]/60 hover:text-[#F8F7F4]"
          }`}
        >
          Artisan Cold Saponification
        </button>
      </div>

      {/* Tab Panels */}
      {activeTab === "ingredients" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {formulation.ingredients.map((ing, idx) => (
              <div
                key={idx}
                itemProp="ingredient"
                className="p-3.5 bg-[#141419] border border-[#D4AF37]/15 hover:border-[#D4AF37]/40 transition-colors"
              >
                <div className="flex items-start justify-between">
                  <h3 className="text-sm font-semibold text-[#F8F7F4]">{ing.name}</h3>
                  <span className="text-[10px] font-mono text-[#C86446]">{ing.purityScore}</span>
                </div>
                <p className="text-[11px] font-mono italic text-[#D4AF37]/80 mt-0.5">
                  {ing.botanicalOrAlloy}
                </p>
                <p className="text-xs text-[#F8F7F4]/80 mt-2 font-light">{ing.purpose}</p>
                <div className="text-[10px] text-[#F8F7F4]/50 mt-1 font-mono uppercase">
                  Source: {ing.source}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {activeTab === "notes" && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div className="p-4 bg-[#141419] border-t-2 border-[#C86446]">
              <span className="text-[10px] font-mono uppercase text-[#C86446]">01. Top Notes</span>
              <p className="text-xs text-[#F8F7F4]/60 mb-2">Immediate sensory impression (0 - 15 min)</p>
              <ul className="text-sm font-medium text-[#F8F7F4] space-y-1">
                {formulation.olfactoryTriad.top.map((note, idx) => (
                  <li key={idx} className="flex items-center space-x-1.5">
                    <span className="text-[#C86446]">·</span>
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 bg-[#141419] border-t-2 border-[#D4AF37]">
              <span className="text-[10px] font-mono uppercase text-[#D4AF37]">02. Heart Notes</span>
              <p className="text-xs text-[#F8F7F4]/60 mb-2">Sovereign aromatic core (15 min - 3 hrs)</p>
              <ul className="text-sm font-medium text-[#F8F7F4] space-y-1">
                {formulation.olfactoryTriad.heart.map((note, idx) => (
                  <li key={idx} className="flex items-center space-x-1.5">
                    <span className="text-[#D4AF37]">·</span>
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-4 bg-[#141419] border-t-2 border-[#F8F7F4]/50">
              <span className="text-[10px] font-mono uppercase text-[#F8F7F4]/70">03. Base Notes</span>
              <p className="text-xs text-[#F8F7F4]/60 mb-2">Persistent atmospheric resonance (3 - 12+ hrs)</p>
              <ul className="text-sm font-medium text-[#F8F7F4] space-y-1">
                {formulation.olfactoryTriad.base.map((note, idx) => (
                  <li key={idx} className="flex items-center space-x-1.5">
                    <span className="text-[#D4AF37]/60">·</span>
                    <span>{note}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Scent Throw Radius */}
          <div className="p-4 bg-[#141419] border border-[#D4AF37]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs font-mono uppercase tracking-wider text-[#D4AF37]">
                Room Throw Dynamics
              </span>
              <p className="text-xs text-[#F8F7F4]/70 mt-0.5">
                Calibrated for high ceiling loft apartments and intimate private sanctuaries.
              </p>
            </div>
            <div className="flex items-center space-x-6 text-xs font-mono">
              <div>
                <span className="text-[#F8F7F4]/50">Cold Throw: </span>
                <span className="text-[#D4AF37] font-semibold">{formulation.throwRadiusFeet.cold} ft radius</span>
              </div>
              <div>
                <span className="text-[#F8F7F4]/50">Hot Dispersion: </span>
                <span className="text-[#C86446] font-semibold">{formulation.throwRadiusFeet.hot} ft radius</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "process" && (
        <div className="space-y-4 text-xs font-light text-[#F8F7F4]/80 leading-relaxed">
          <p>
            Our traditional cold-process soapmaking preserves the naturally occurring vegetable glycerin often stripped out of mass-produced commercial detergents. Hand-blended in small 24-bar wooden molds in our Cleveland studio, each block cures in climate-regulated rooms for a minimum of 42 days.
          </p>
          <div className="p-3 bg-[#141419] border-l-2 border-[#D4AF37] font-mono text-[11px] text-[#D4AF37]">
            [ZERO_STRIP_PLEDGE]: No sodium lauryl sulfate (SLS), no synthetic preservatives (parabens), and no phthalate-laden fixatives. 100% biodegradable and septic-safe.
          </div>
        </div>
      )}
    </section>
  );
};
