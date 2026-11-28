'use client';

import React, { useState } from 'react';

export interface RitualCard {
  id: string;
  title: string;
  tag: string;
  scent: string;
  price: string;
  priceNumber: number;
  description: string;
  ritualNote: string;
  chamber: string;
  burnTime: string;
}

const RITUALS: RitualCard[] = [
  {
    id: 'solstice-reset',
    title: 'Lake Erie Solstice Reset',
    tag: 'Atmospheric Clearing',
    scent: 'Amber Cedarwood + Midnight Frankincense',
    price: '$58.00',
    priceNumber: 58.0,
    description:
      'Cardamom warmth balances crisp cedarwood, while pure soy flame provides gentle negative-ion air purification. Formulated for space reset following intense creative or commercial cycles.',
    ritualNote: 'Light at dusk; allow the melt pool to reach the vessel perimeter before entering meditation.',
    chamber: 'Hearth / Great Room',
    burnTime: '65+ Hours',
  },
  {
    id: 'executive-shield',
    title: 'The Sovereign Executive Shield',
    tag: 'Clarity & High Focus',
    scent: 'Royal Oud & Bergamot Atmospheric Spray',
    price: '$64.00',
    priceNumber: 64.0,
    description:
      'Vibrant Italian bergamot peel meets dry smoky agarwood and dark Atlas cedar for executive discernment. Shields cognitive bandwidth from digital fatigue.',
    ritualNote: 'Mist three pumps across workspace perimeter prior to high-stakes architecture reviews.',
    chamber: 'Private Study / Terminal Sanctum',
    burnTime: '800+ Atomized Sprays',
  },
  {
    id: 'midnight-temple',
    title: 'Midnight Temple Sanctuary',
    tag: 'Sacred Reflection',
    scent: 'Midnight Raw Incense Cones & Cold-Process Bar',
    price: '$68.00',
    priceNumber: 68.0,
    description:
      'Ancient frankincense tears and earthy myrrh balanced with smoked Tahitian vanilla and dark leather. Anchors the nervous system during deep evening contemplative rites.',
    ritualNote: 'Ignite charcoal tip on heat-resistant stone plate; allow smoke column to rise undisturbed.',
    chamber: 'Inner Sanctuary / Bedchamber',
    burnTime: '45 Mins per Cone · 24 Count',
  },
];

interface ShopByRitualBentoProps {
  onSelectRitual?: (ritual: RitualCard) => void;
  className?: string;
}

export const ShopByRitualBento: React.FC<ShopByRitualBentoProps> = ({
  onSelectRitual,
  className = '',
}) => {
  const [activeRitualIndex, setActiveRitualIndex] = useState<number>(0);
  const [addedRitualId, setAddedRitualId] = useState<string | null>(null);

  const active = RITUALS[activeRitualIndex];

  const handleInfuse = (ritual: RitualCard) => {
    setAddedRitualId(ritual.id);
    if (onSelectRitual) {
      onSelectRitual(ritual);
    }
    setTimeout(() => setAddedRitualId(null), 2000);
  };

  return (
    <section
      id="rituals"
      aria-label="Metaphysical Intent Architecture: Shop by Ritual"
      className={`space-y-6 ${className}`}
    >
      <div className="border-b border-[#D4AF37]/20 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-[10px] font-mono uppercase tracking-widest text-[#C86446] font-semibold block">
            Metaphysical Intent Architecture
          </span>
          <h2 className="text-3xl sm:text-4xl font-serif text-[#F8F7F4] mt-1 tracking-tight">
            Shop by Ritual
          </h2>
        </div>
        <p className="text-xs font-mono text-[#D4AF37]/80 max-w-md sm:text-right">
          Formulated to match biological circadian cadence and sacred intentional workspaces.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {RITUALS.map((r, i) => {
          const isSelected = activeRitualIndex === i;
          return (
            <div
              key={r.id}
              role="button"
              tabIndex={0}
              onClick={() => setActiveRitualIndex(i)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  setActiveRitualIndex(i);
                }
              }}
              className={`p-6 border transition-all cursor-pointer flex flex-col justify-between ${
                isSelected
                  ? 'bg-[#141419] border-[#D4AF37] ring-1 ring-[#D4AF37] shadow-xl'
                  : 'bg-[#0B0B0E] border-[#D4AF37]/20 hover:border-[#D4AF37]/50'
              }`}
            >
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-mono uppercase text-[#C86446] font-bold tracking-wider">
                    {r.tag}
                  </span>
                  <span className="text-[10px] font-mono text-[#D4AF37] uppercase">
                    {r.chamber}
                  </span>
                </div>

                <h3 className="text-xl font-serif text-[#F8F7F4] leading-snug">{r.title}</h3>
                
                <p className="text-xs font-mono text-[#D4AF37]/90 font-medium">
                  {r.scent}
                </p>

                <p className="text-xs text-[#F8F7F4]/70 font-light leading-relaxed">
                  {r.description}
                </p>

                <div className="p-2.5 bg-[#0B0B0E] border border-white/5 text-[11px] font-mono text-[#F8F7F4]/60 italic">
                  &ldquo;{r.ritualNote}&rdquo;
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#D4AF37]/15 flex justify-between items-center text-xs font-mono">
                <div>
                  <span className="text-base font-serif font-bold text-[#D4AF37] block">
                    {r.price} USD
                  </span>
                  <span className="text-[10px] text-[#F8F7F4]/50">{r.burnTime}</span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleInfuse(r);
                  }}
                  className="py-2 px-3.5 bg-[#D4AF37] hover:bg-[#c29e2f] text-[#0B0B0E] font-mono text-[10px] uppercase font-bold tracking-wider transition-colors shadow"
                >
                  {addedRitualId === r.id ? '✓ In Sanctuary Bag' : 'Infuse Suite →'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

export default ShopByRitualBento;
