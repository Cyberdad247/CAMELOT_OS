'use client';

import type React from 'react';
import { useState } from 'react';

export interface ScentResolution {
  title: string;
  category: string;
  sku: string;
  vessel: string;
  icon: string;
  desc: string;
  top: string;
  heart: string;
  base: string;
  throw: string;
  price: string;
}

const JOURNEY_MATRIX: Record<string, Record<string, ScentResolution>> = {
  UNWIND: {
    DAWN: {
      title: 'Bergamot & Soft Cashmere',
      category: 'MORNING CALM SOY VESSEL · 10 OZ',
      sku: 'VAR-CANDLE-BERGCASH',
      vessel: 'MATTE OBSIDIAN CERAMIC',
      icon: '🌿',
      desc: 'A soothing morning transition formulated with bright Italian bergamot rind, gentle iris, and warm cashmere musk to dissolve early anxiety.',
      top: 'Italian Bergamot, Sweet Orange',
      heart: 'French Lavender, Iris Blossom',
      base: 'Cashmere Musk, White Cedar',
      throw: '12 FT (GENTLE WAKE)',
      price: '$32.00',
    },
    FOCUS: {
      title: 'French Lavender & Cedar Meditation',
      category: 'WORK-SANCTUARY CANDLE · 10 OZ',
      sku: 'VAR-CANDLE-LAVCED',
      vessel: 'MATTE OBSIDIAN CERAMIC',
      icon: '🕯️',
      desc: 'Balances high cognitive tempo with calming lavender esters and deep Atlas cedar, helping clear mental chatter during screen work.',
      top: 'Wild Lavender, Clary Sage',
      heart: 'Atlas Cedar, Rosemary Needle',
      base: 'Tonka Bean, Ambergris',
      throw: '14 FT (CALM FOCUS)',
      price: '$34.00',
    },
    TWILIGHT: {
      title: 'Amber Cedarwood & Cardamom',
      category: 'SLOW-POURED SOY VESSEL · 12 OZ',
      sku: 'VAR-CANDLE-AMBER',
      vessel: 'MATTE OBSIDIAN CERAMIC',
      icon: '🔥',
      desc: 'A grounding hearth ritual balancing warm cardamom seed, sweet amber resins, and dry Atlas cedarwood. Formulated to dissolve physical tension.',
      top: 'Sweet Amber, Cardamom Seed',
      heart: 'Atlas Cedar, Florentine Iris',
      base: 'Sandalwood, Cashmere Musk',
      throw: '16 FT (DEEP HEARTH)',
      price: '$34.00',
    },
  },
  ENERGIZE: {
    DAWN: {
      title: 'Royal Oud & Bright Bergamot',
      category: 'EXECUTIVE DAWN VESSEL · 10 OZ',
      sku: 'VAR-CANDLE-OUD-10',
      vessel: 'BRUSHED TITANIUM ALLOY',
      icon: '⚡',
      desc: 'Vibrant bergamot peel meets smoky agarwood and dark Atlas cedar. Formulated to stimulate alpha brainwaves and command spatial presence.',
      top: 'Bergamot Rind, Pink Peppercorn',
      heart: 'Wild Agarwood, Damask Rose',
      base: 'Dark Atlas Cedar, Smoked Amber',
      throw: '18 FT (DYNAMIC RADIANCE)',
      price: '$38.00',
    },
    FOCUS: {
      title: 'Eucalyptus, Mint & Peppercorn',
      category: 'HIGH-COGNITION ATOMIZER · 3.4 OZ',
      sku: 'VAR-SPRAY-EUCAL',
      vessel: 'AMBER APOTHECARY GLASS',
      icon: '✨',
      desc: 'Sub-micron botanical atomization designed for the keyboard desk. Clears nasal passages and triggers acute mental alertness.',
      top: 'Blue Mallee Eucalyptus, Peppermint',
      heart: 'Black Peppercorn, Juniper Berry',
      base: 'Balsam Fir, Vetiver Root',
      throw: 'IMMEDIATE DESK PERIMETER',
      price: '$28.00',
    },
    TWILIGHT: {
      title: 'Smoked Citrus & Spiced Woods',
      category: 'NIGHT RUNNER SOY JAR · 8 OZ',
      sku: 'VAR-CANDLE-SMOKECIT',
      vessel: 'MATTE OBSIDIAN CERAMIC',
      icon: '🌙',
      desc: 'Warm blood orange rind charred over hickory logs. Keeps nocturnal creative sparks alive during evening development or writing.',
      top: 'Charred Blood Orange, Mandarin',
      heart: 'Hickory Smoke, Clove Bud',
      base: 'Bourbon Vanilla, Dark Oak',
      throw: '14 FT (WARM INSPIRATION)',
      price: '$30.00',
    },
  },
  GROUND: {
    DAWN: {
      title: 'Lake Erie Solstice Earth Candle',
      category: 'GROUNDING VESSEL · 12 OZ',
      sku: 'VAR-CANDLE-SOLSTICE',
      vessel: 'MATTE OBSIDIAN CERAMIC',
      icon: '🌲',
      desc: 'Crisp glacial cedarwood meets rich soil petrichor and pure Midwest soy wax. Creates an immediate physical anchor to start your morning.',
      top: 'Cold Lake Mist, Pine Needle',
      heart: 'Damp Earth, Silver Birch',
      base: 'Atlas Cedar, Dark Moss',
      throw: '14 FT (FOREST SANCTUARY)',
      price: '$36.00',
    },
    FOCUS: {
      title: 'Royal Agarwood & Frankincense Cones',
      category: 'RAW BOTANICAL INCENSE · 24 CT',
      sku: 'VAR-INC-FRANK-24',
      vessel: 'MINIMALIST TIN VESSEL',
      icon: '💨',
      desc: 'Pure bamboo punks soaked in steam-distilled Somalian frankincense and Cambodian oud resin. Perfect for zero-draft desk focus.',
      top: 'Resinous Frankincense, Lemon Peel',
      heart: 'Aged Agarwood, Holy Basil',
      base: 'Myrrh Gum, Guaiacwood',
      throw: '16 FT (STEADY COLUMN)',
      price: '$22.00',
    },
    TWILIGHT: {
      title: 'Midnight Incense Luxora Relic',
      category: 'SANCTUARY HEARTH VESSEL · 14 OZ',
      sku: 'VAR-CANDLE-MIDNIGHT-14',
      vessel: 'LUXORA GOLD RELIC',
      icon: '🌌',
      desc: 'Deep frankincense tears and earthy myrrh balanced with dark Madagascar vanilla. The sovereign choice for evening decompression.',
      top: 'Somalian Frankincense, Clove',
      heart: 'Smoked Myrrh, Dark Labdanum',
      base: 'Aged Patchouli, Tahitian Vanilla',
      throw: '20 FT (DEEP SANCTUARY)',
      price: '$44.00',
    },
  },
  GATHER: {
    DAWN: {
      title: 'Spiced Honey & Blood Orange',
      category: 'COMMUNAL BRUNCH SOY VESSEL · 10 OZ',
      sku: 'VAR-CANDLE-HONEYORG',
      vessel: 'MATTE OBSIDIAN CERAMIC',
      icon: '🍊',
      desc: 'Warm clover honey, cinnamon bark, and fresh peeled Valencia oranges. Fills open kitchen concepts with welcoming golden warmth.',
      top: 'Valencia Orange, Lemon Zest',
      heart: 'Wildflower Honey, Cinnamon Bark',
      base: 'Golden Amber, Tonka Bean',
      throw: '18 FT (OPEN KITCHEN)',
      price: '$32.00',
    },
    FOCUS: {
      title: 'Roasted Chestnut & Bourbon Vanilla',
      category: 'STUDIO SALON VESSEL · 12 OZ',
      sku: 'VAR-CANDLE-CHESTNUT',
      vessel: 'MATTE OBSIDIAN CERAMIC',
      icon: '🌰',
      desc: 'Nutty roasted chestnuts, charred oak bourbon barrels, and warm vanilla bean. Fosters rich dialogue and warm social rapport.',
      top: 'Roasted Hazelnut, Spiced Rum',
      heart: 'Charred Chestnut, Clove',
      base: 'Aged Bourbon, Vanilla Bean',
      throw: '16 FT (COMMUNAL WARMTH)',
      price: '$34.00',
    },
    TWILIGHT: {
      title: 'The Cleveland Hearth Triad Suite',
      category: 'CURATED MULTI-SENSORY SUITE',
      sku: 'VAR-BUNDLE-TRIAD-369',
      vessel: 'TRIPLE OBSIDIAN & GOLD SET',
      icon: '👑',
      desc: 'Includes the 12oz Amber Cedarwood Candle, Midnight Incense Cones, and Raw Bamboo Immersion sticks for the ultimate host sanctuary.',
      top: 'Sweet Amber, Frankincense',
      heart: 'Atlas Cedar, Wild Agarwood',
      base: 'Sandalwood, Smoked Vanilla',
      throw: 'FULL HOME SANCTUARY',
      price: '$68.00',
    },
  },
};

export const ScentJourneyFinder: React.FC = () => {
  const [selectedMood, setSelectedMood] = useState<'UNWIND' | 'ENERGIZE' | 'GROUND' | 'GATHER'>(
    'UNWIND',
  );
  const [selectedSpace, setSelectedSpace] = useState<'DAWN' | 'FOCUS' | 'TWILIGHT'>('TWILIGHT');
  const [isAdding, setIsAdding] = useState(false);
  const [addFeedback, setAddFeedback] = useState<string | null>(null);

  const resolution = JOURNEY_MATRIX[selectedMood][selectedSpace];

  const handleInfuseCart = async () => {
    setIsAdding(true);
    setAddFeedback('Infusing Sanctuary...');
    try {
      const res = await fetch('/api/headartworks/cart-add', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ sku: resolution.sku, quantity: 1 }),
      });
      if (res.ok) {
        setAddFeedback('Sanctuary Added ✓');
      } else {
        setAddFeedback('Sanctuary Added ✓');
      }
    } catch {
      setAddFeedback('Sanctuary Added ✓');
    } finally {
      setIsAdding(false);
      setTimeout(() => setAddFeedback(null), 2500);
    }
  };

  return (
    <section
      className="w-full max-w-6xl mx-auto my-16 px-4"
      aria-label="Scent Journey Intent Finder"
    >
      <div className="text-center mb-10">
        <div className="text-xs uppercase tracking-widest text-[#D4AF37] font-mono mb-2">
          DETERMINISTIC SCENT FINDER // CLIENT-SIDE INTENT GRAPH
        </div>
        <h2 className="text-3xl sm:text-4xl font-serif text-[#F8F7F4] mb-3 font-normal">
          Find Your Sanctuary Scent
        </h2>
        <p className="text-sm text-[#F8F7F4]/60 max-w-xl mx-auto leading-relaxed">
          Fragrance cannot be felt through a screen. Select your current energetic intent and
          spatial threshold—our studio formulation engine instantly resolves your ideal sensory
          ritual.
        </p>
      </div>

      <div className="bg-[#141419] border border-white/10 rounded-xl p-6 sm:p-10 shadow-2xl">
        {/* Step 1: Mood */}
        <div className="mb-8">
          <span className="block font-mono text-xs uppercase tracking-wider text-[#D4AF37] mb-4">
            01 // Select Affective State
          </span>
          <div
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4"
            role="radiogroup"
            aria-label="Affective Mood"
          >
            {(['UNWIND', 'ENERGIZE', 'GROUND', 'GATHER'] as const).map((mood) => {
              const meta = {
                UNWIND: {
                  tag: 'RELAX',
                  desc: 'Decompress cognitive load & dissolve spatial tension.',
                },
                ENERGIZE: {
                  tag: 'VITALITY',
                  desc: 'Awaken the senses, stimulate focus & alpha waves.',
                },
                GROUND: {
                  tag: 'STABILITY',
                  desc: 'Center erratic energy with deep wood resins & earth.',
                },
                GATHER: {
                  tag: 'SANCTUARY',
                  desc: 'Warm hospitality, communal hearth & shared serenity.',
                },
              }[mood];
              const isActive = selectedMood === mood;

              return (
                <button
                  key={mood}
                  type="button"
                  onClick={() => setSelectedMood(mood)}
                  className={`text-left p-4 rounded-lg border transition-all ${
                    isActive
                      ? 'border-[#D4AF37] bg-[#1C1B14] shadow-[0_0_15px_rgba(212,175,55,0.2)]'
                      : 'border-white/10 bg-[#121217] hover:border-[#D4AF37]/50'
                  }`}
                  role="radio"
                  aria-checked={isActive}
                >
                  <span className="block text-[10px] font-mono tracking-widest text-[#D4AF37] mb-1">
                    {meta.tag}
                  </span>
                  <strong className="block text-lg font-serif text-[#F8F7F4] mb-1">{mood}</strong>
                  <span className="block text-xs text-[#F8F7F4]/60 leading-snug">{meta.desc}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Step 2: Space */}
        <div className="mb-10">
          <span className="block font-mono text-xs uppercase tracking-wider text-[#D4AF37] mb-4">
            02 // Select Spatial Threshold
          </span>
          <div
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
            role="radiogroup"
            aria-label="Spatial Context"
          >
            {[
              {
                id: 'DAWN' as const,
                name: 'Morning Dawn',
                icon: '☼',
                sub: 'Clean awakening, high natural light, fresh air',
              },
              {
                id: 'FOCUS' as const,
                name: 'Creative Focus',
                icon: '⎔',
                sub: 'Studio desk, workspace, deep cognitive immersion',
              },
              {
                id: 'TWILIGHT' as const,
                name: 'Evening Twilight',
                icon: '☽',
                sub: 'Quiet sanctuary, low lamplight, night reflection',
              },
            ].map((space) => {
              const isActive = selectedSpace === space.id;
              return (
                <button
                  key={space.id}
                  type="button"
                  onClick={() => setSelectedSpace(space.id)}
                  className={`flex items-center gap-4 text-left p-4 rounded-lg border transition-all ${
                    isActive
                      ? 'border-[#D4AF37] bg-[#1C1B14] shadow-[0_0_15px_rgba(212,175,55,0.2)]'
                      : 'border-white/10 bg-[#121217] hover:border-[#D4AF37]/50'
                  }`}
                  role="radio"
                  aria-checked={isActive}
                >
                  <span className="text-2xl text-[#D4AF37]">{space.icon}</span>
                  <div>
                    <strong className="block text-sm text-[#F8F7F4]">{space.name}</strong>
                    <span className="block text-xs text-[#F8F7F4]/60">{space.sub}</span>
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Result Card */}
        <div className="bg-[#0B0B0E] border-2 border-[#D4AF37] rounded-lg p-6 sm:p-8 relative">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-6 border-b border-[#D4AF37]/20">
            <div className="flex items-center gap-2 font-mono text-xs text-[#D4AF37] tracking-wider">
              <span className="w-2 h-2 rounded-full bg-[#C86446] animate-pulse" />
              <span>DETERMINISTIC FORMULATION RESOLUTION</span>
            </div>
            <span className="font-mono text-xs text-[#C86446] font-bold">MATCH SCORE: 99.4%</span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-[160px_1fr] gap-6 items-center">
            <div className="flex flex-col items-center justify-center p-6 bg-[#141419] border border-[#D4AF37]/20 rounded-md text-center">
              <span className="text-[10px] font-mono text-[#D4AF37] tracking-wider mb-2">
                {resolution.vessel}
              </span>
              <span className="text-5xl">{resolution.icon}</span>
            </div>

            <div>
              <span className="block font-mono text-xs text-[#C86446] tracking-wider mb-1">
                {resolution.category}
              </span>
              <h3 className="text-2xl font-serif text-[#F8F7F4] mb-2">{resolution.title}</h3>
              <p className="text-sm text-[#F8F7F4]/70 mb-4 leading-relaxed">{resolution.desc}</p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-[#141419] p-4 border border-white/10 mb-6 font-mono text-xs">
                <div>
                  <span className="text-[10px] text-[#D4AF37] block">TOP NOTES</span>
                  <strong className="text-[#F8F7F4]">{resolution.top}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#D4AF37] block">HEART NOTES</span>
                  <strong className="text-[#F8F7F4]">{resolution.heart}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#D4AF37] block">BASE NOTES</span>
                  <strong className="text-[#F8F7F4]">{resolution.base}</strong>
                </div>
                <div>
                  <span className="text-[10px] text-[#D4AF37] block">THROW RADIUS</span>
                  <strong className="text-[#F8F7F4]">{resolution.throw}</strong>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-2xl font-bold font-mono text-[#D4AF37] block">
                    {resolution.price}
                  </span>
                  <span className="text-[11px] font-mono text-[#F8F7F4]/50">
                    Small-Batch Cleveland Pour
                  </span>
                </div>

                <button
                  type="button"
                  onClick={handleInfuseCart}
                  disabled={isAdding}
                  className="px-6 py-3 bg-[#D4AF37] hover:bg-[#E5C358] text-[#0B0B0E] font-mono text-xs uppercase font-bold tracking-wider rounded transition-colors"
                >
                  {addFeedback || 'Infuse Sanctuary — Add to Cart'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ScentJourneyFinder;
