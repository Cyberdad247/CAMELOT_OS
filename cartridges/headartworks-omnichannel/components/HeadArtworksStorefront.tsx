import React, { useState, useEffect } from "react";
import { ClevelandTrustBadge } from "./ClevelandTrustBadge";
import { CandleGlowShader } from "./CandleGlowShader";
import { SensoryMicrodataIngredients } from "./SensoryMicrodataIngredients";
import { ShopByRitual } from "./ShopByRitual";
import { SeasonalDropCountdown } from "./SeasonalDropCountdown";
import { initWebMCPRegistry, CLEVELAND_STOCKISTS, ClevelandStockist } from "../lib/webmcp_registry";
import { executeHeadLightsEditCheckout } from "../lib/HeadLightsEditMutation";

/**
 * Sir_Hydron Directive: Implement A2UI JSONL payloads and Shadcn/Tailwind v4 component trees.
 * Structure Semantic HTML5 to guarantee LCP < 1.2s via AVIF/WebP assets.
 * Enforces Luxury Minimalist Brutalism (#0B0B0E, #C86446, #D4AF37) with WCAG 2.1 AA strict contrast.
 */

export const HeadArtworksStorefront: React.FC = () => {
  const [selectedVessel, setSelectedVessel] = useState<"Matte Obsidian Ceramic" | "Brushed Titanium Alloy" | "Luxora Gold Relic">("Matte Obsidian Ceramic");
  const [stockistModalOpen, setStockistModalOpen] = useState<boolean>(false);
  const [isCheckingOut, setIsCheckingOut] = useState<boolean>(false);
  const [stockists, setStockists] = useState<ClevelandStockist[]>(CLEVELAND_STOCKISTS);

  useEffect(() => {
    // Initialize WebMCP Registry in browser environment
    initWebMCPRegistry();
  }, []);

  const handleCheckoutBundle = async () => {
    setIsCheckingOut(true);
    try {
      const res = await executeHeadLightsEditCheckout({
        vesselFinish: selectedVessel,
        candleFragrance: "Amber Cedarwood",
      });
      if (res.checkoutUrl && typeof window !== "undefined") {
        window.location.href = res.checkoutUrl;
      }
    } catch (e) {
      console.error("Bundle checkout error:", e);
      setIsCheckingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0E] text-[#F8F7F4] selection:bg-[#D4AF37] selection:text-[#0B0B0E] font-sans relative overflow-x-hidden">
      {/* 1. Procedural WebGPU Candle Glow Background (Zero CLS) */}
      <CandleGlowShader intensity={0.95} />

      {/* 2. Top-of-Page Trust Badges Above the Fold (Thrive & Shine Synthesis) */}
      <ClevelandTrustBadge batchRun="Pour #042 · Cuyahoga Equinox" />

      {/* 3. Semantic Navigation Header */}
      <header className="w-full max-w-6xl mx-auto px-6 py-6 flex items-center justify-between border-b border-[#D4AF37]/20">
        <div className="flex items-center space-x-3">
          <svg className="w-7 h-7 text-[#D4AF37]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5">
            <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
          </svg>
          <span className="text-xl font-serif tracking-widest uppercase text-[#F8F7F4]">
            Head Artworks
          </span>
          <span className="text-[10px] font-mono uppercase bg-[#141419] border border-[#D4AF37]/30 text-[#D4AF37] px-2 py-0.5 ml-2 hidden sm:inline">
            Cleveland, OH
          </span>
        </div>

        <nav aria-label="Main Navigation" className="flex items-center space-x-6 text-xs font-mono uppercase tracking-wider">
          <a href="#rituals" className="text-[#F8F7F4]/80 hover:text-[#D4AF37] transition-colors">
            Rituals
          </a>
          <a href="#sensory-ingredients" className="text-[#F8F7F4]/80 hover:text-[#D4AF37] transition-colors">
            Ingredients
          </a>
          <button
            onClick={() => setStockistModalOpen(true)}
            className="text-[#C86446] hover:text-[#D4AF37] transition-colors"
          >
            Cleveland Stockists
          </button>
          <a
            href="#head-lights-bundle"
            className="py-1.5 px-3 bg-[#D4AF37] text-[#0B0B0E] font-semibold hover:bg-[#c29e2f] transition-colors"
          >
            The Head Lights Edit
          </a>
        </nav>
      </header>

      {/* 4. Main Hero Section (Semantic HTML5 with AVIF/WebP Preloads for LCP < 1.2s) */}
      <main className="w-full max-w-6xl mx-auto px-6 py-12">
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7 space-y-6">
            <div className="inline-flex items-center space-x-2 text-xs font-mono tracking-widest text-[#C86446] uppercase">
              <span>● Cleveland Studio Pours</span>
              <span className="text-[#D4AF37]">/</span>
              <span>100% Domestic Soy Wax</span>
            </div>

            <h1 className="text-4xl sm:text-6xl font-serif tracking-tight text-[#F8F7F4] leading-[1.08]">
              Sensory Architecture <br />
              <span className="text-[#D4AF37] italic font-normal">for Sovereign Sanctuaries.</span>
            </h1>

            <p className="text-base text-[#F8F7F4]/80 font-light max-w-xl leading-relaxed">
              Hand-poured artisan soy candles, 6-week slow-cured cold-process soaps, and raw charcoal incense cones. Handcrafted in Greater Cleveland with zero synthetic phthalates, lead, or toxic extenders.
            </p>

            <div className="flex flex-wrap items-center gap-4 pt-2">
              <a
                href="#head-lights-bundle"
                className="py-3.5 px-8 bg-[#D4AF37] hover:bg-[#c29e2f] text-[#0B0B0E] text-xs font-mono font-bold uppercase tracking-widest transition-colors shadow-2xl"
              >
                Experience The Head Lights Edit →
              </a>
              <a
                href="#rituals"
                className="py-3.5 px-6 border border-[#D4AF37]/50 hover:border-[#D4AF37] text-[#F8F7F4] text-xs font-mono uppercase tracking-widest transition-colors"
              >
                Shop by Ritual Intention
              </a>
            </div>
          </div>

          {/* Hero Media Element: Guaranteed LCP < 1.2s via AVIF/WebP with explicit dimensions */}
          <div className="lg:col-span-5 relative">
            <div className="w-full aspect-[4/5] bg-[#141419] border-2 border-[#D4AF37]/30 shadow-2xl overflow-hidden relative group">
              <picture>
                <source
                  srcSet="https://headartworks.com/assets/hero-candle-amber.avif"
                  type="image/avif"
                />
                <source
                  srcSet="https://headartworks.com/assets/hero-candle-amber.webp"
                  type="image/webp"
                />
                <img
                  src="https://headartworks.com/assets/hero-candle-amber.jpg"
                  alt="Head Artworks Amber Cedarwood Candle in Hand-Turned Obsidian Ceramic Vessel"
                  width={600}
                  height={750}
                  loading="eager"
                  fetchPriority="high"
                  className="w-full h-full object-cover grayscale-[20%] group-hover:grayscale-0 transition-all duration-700"
                />
              </picture>
              <div className="absolute bottom-0 inset-x-0 p-4 bg-gradient-to-t from-[#0B0B0E] via-[#0B0B0E]/80 to-transparent">
                <span className="text-[10px] font-mono uppercase text-[#C86446] block">
                  Featured Scent Profile
                </span>
                <span className="text-sm font-serif text-[#F8F7F4]">
                  Amber Cedarwood in Matte Obsidian Ceramic
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* 5. Seasonal Drop Countdown Section (Ohio Wick House Synthesis) */}
        <SeasonalDropCountdown />

        {/* 6. The Head Lights Edit: Atomic Multi-Variant Bundle Section */}
        <section
          id="head-lights-bundle"
          aria-labelledby="bundle-heading"
          className="my-16 p-8 bg-[#141419] border-2 border-[#D4AF37] text-[#F8F7F4] shadow-2xl"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <div className="inline-block px-2.5 py-1 text-[10px] font-mono uppercase bg-[#C86446]/20 border border-[#C86446]/40 text-[#C86446]">
                The Signature Triad Bundle · 15% Savings
              </div>
              <h2 id="bundle-heading" className="text-3xl sm:text-4xl font-serif text-[#F8F7F4]">
                The Head Lights Edit
              </h2>
              <p className="text-sm text-[#F8F7F4]/75 font-light leading-relaxed">
                A unified sensory installation for your home sanctuary. Includes one 12oz Soy Candle, one 3.4oz Royal Oud Atmospheric Body Spray, and one 24-count Tin of Raw Charcoal Midnight Incense Cones.
              </p>

              {/* Vessel Selector */}
              <div className="space-y-2 pt-2">
                <span className="text-xs font-mono uppercase text-[#D4AF37] block">
                  Select Architectural Candle Vessel:
                </span>
                <div className="flex flex-wrap gap-2">
                  {(["Matte Obsidian Ceramic", "Brushed Titanium Alloy", "Luxora Gold Relic"] as const).map((vessel) => (
                    <button
                      key={vessel}
                      onClick={() => setSelectedVessel(vessel)}
                      className={`py-2 px-3.5 text-xs font-mono uppercase border transition-colors ${
                        selectedVessel === vessel
                          ? "bg-[#D4AF37] text-[#0B0B0E] font-bold border-[#D4AF37]"
                          : "bg-[#0B0B0E] text-[#F8F7F4] border-[#D4AF37]/30 hover:border-[#D4AF37]"
                      }`}
                    >
                      {vessel}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Price & Instant Checkout */}
            <div className="lg:col-span-5 p-6 bg-[#0B0B0E] border border-[#D4AF37]/40 flex flex-col items-center justify-center text-center space-y-4">
              <span className="text-xs font-mono uppercase text-[#F8F7F4]/60">Complete 3-Piece Suite</span>
              <div className="flex items-baseline space-x-3">
                <span className="text-3xl font-serif text-[#D4AF37] font-semibold">$78.00 USD</span>
                <span className="text-sm font-mono text-[#F8F7F4]/40 line-through">$92.00</span>
              </div>
              <span className="text-[11px] font-mono text-[#C86446]">
                Automatic code: TRIAD_BUNDLE_15
              </span>

              <button
                onClick={handleCheckoutBundle}
                disabled={isCheckingOut}
                className="w-full py-3.5 px-6 bg-[#D4AF37] hover:bg-[#c29e2f] text-[#0B0B0E] font-bold text-xs uppercase tracking-widest transition-colors shadow-xl disabled:opacity-50"
              >
                {isCheckingOut ? "Securing Allocation..." : "Instant Shopify Checkout →"}
              </button>

              <span className="text-[10px] text-[#F8F7F4]/50 font-mono">
                Ships same-day from Cleveland studio via USPS Priority
              </span>
            </div>
          </div>
        </section>

        {/* 7. Shop by Ritual Intention Section */}
        <div id="rituals">
          <ShopByRitual />
        </div>

        {/* 8. Sensory Microdata Ingredients Section (Live.Simple.Soap Synthesis) */}
        <div id="sensory-ingredients">
          <SensoryMicrodataIngredients />
        </div>
      </main>

      {/* 9. Cleveland Stockists Modal */}
      {stockistModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 bg-[#0B0B0E]/90 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <div className="w-full max-w-2xl bg-[#141419] border-2 border-[#D4AF37] p-6 text-[#F8F7F4] shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-[#D4AF37]/20 pb-3">
              <h3 className="text-xl font-serif text-[#F8F7F4]">
                Cleveland Artisan Retail Stockists
              </h3>
              <button
                onClick={() => setStockistModalOpen(false)}
                className="text-xs font-mono text-[#C86446] hover:text-[#D4AF37] uppercase"
              >
                [Close ✕]
              </button>
            </div>

            <div className="space-y-4">
              {stockists.map((st) => (
                <div key={st.id} className="p-3.5 bg-[#0B0B0E] border border-[#D4AF37]/20">
                  <div className="flex justify-between items-start">
                    <h4 className="text-sm font-semibold text-[#F8F7F4]">{st.name}</h4>
                    <span className="text-[10px] font-mono text-[#10B981] uppercase">Live Inventory In-Store</span>
                  </div>
                  <p className="text-xs text-[#F8F7F4]/70 mt-1">{st.address} ({st.neighborhood})</p>
                  <p className="text-[11px] font-mono text-[#D4AF37] mt-1">Focus: {st.inventoryFocus.join(", ")}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 10. Semantic Footer */}
      <footer className="w-full max-w-6xl mx-auto px-6 py-12 border-t border-[#D4AF37]/20 text-xs text-[#F8F7F4]/60 font-mono flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          © 2026 Head Artworks LLC. All Rights Reserved. Hand-poured in Cleveland, OH.
        </div>
        <div className="flex space-x-6">
          <a href="/.well-known/ucp" className="hover:text-[#D4AF37]">UCP Protocol</a>
          <a href="/llms.txt" className="hover:text-[#D4AF37]">llms.txt</a>
          <span className="text-[#D4AF37]">[Ω-TITAN-Σ:HEADARTWORKS_vMAX]</span>
        </div>
      </footer>
    </div>
  );
};
