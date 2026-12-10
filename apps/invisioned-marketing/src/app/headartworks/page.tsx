'use client';

export const dynamic = 'force-dynamic';

import CraftTaxonomyBento from '@/components/CraftTaxonomyBento';
import FounderLedgerBento from '@/components/FounderLedgerBento';
import HeadLightsBundleEngine from '@/components/HeadLightsBundleEngine';
import PhoenixGrimoire from '@/components/PhoenixGrimoire';
import PuritySaponificationBento from '@/components/PuritySaponificationBento';
import ScentJourneyFinder from '@/components/ScentJourneyFinder';
import SensoryCartDrawer from '@/components/SensoryCartDrawer';
import SensoryHeroGateway from '@/components/SensoryHeroGateway';
import SensoryShelfGlider from '@/components/SensoryShelfGlider';
import ShopByRitualBento from '@/components/ShopByRitualBento';
import SovereignFooter from '@/components/SovereignFooter';
import SovereignHeader from '@/components/SovereignHeader';
import React, { useState, useEffect } from 'react';

interface Stockist {
  name: string;
  neighborhood: string;
  address: string;
  focus: string;
}

const STOCKISTS: Stockist[] = [
  {
    name: 'The West Side Market Artisan Annex',
    neighborhood: 'Ohio City',
    address: '1979 W 25th St, Cleveland, OH 44113',
    focus: 'Cold-Process Soaps & 8oz Soy Candles',
  },
  {
    name: 'Tremont Craft Collective & Apothecary',
    neighborhood: 'Tremont',
    address: '2406 Professor Ave, Cleveland, OH 44113',
    focus: 'The Head Lights Edit & Atmospheric Sprays',
  },
  {
    name: 'Chagrin Falls Sanctuary & Living Goods',
    neighborhood: 'Chagrin Falls',
    address: '48 N Main St, Chagrin Falls, OH 44022',
    focus: 'Royal Oud Vessels & Midnight Incense',
  },
];

export default function HeadArtworksOmniChannelPage() {
  const [selectedVessel, setSelectedVessel] = useState<
    'Matte Obsidian Ceramic' | 'Brushed Titanium Alloy' | 'Luxora Gold Relic'
  >('Matte Obsidian Ceramic');
  const [isCheckingOut, setIsCheckingOut] = useState<boolean>(false);
  const [cartDrawerOpen, setCartDrawerOpen] = useState<boolean>(false);
  const [cartCount, setCartCount] = useState<number>(1);
  const [activeRitual, setActiveRitual] = useState<number>(0);
  const [activeIngredientTab, setActiveIngredientTab] = useState<
    'ingredients' | 'notes' | 'process'
  >('ingredients');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as unknown as { __WEBMCP_REGISTRY?: unknown }).__WEBMCP_REGISTRY = {
        version: '10000.5.0-ASCENDED',
        search_by_mood: async (params: { mood?: string }) => {
          const res = await fetch('/api/headartworks/scent-search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ intent: params?.mood, mood: params?.mood }),
          });
          return await res.json();
        },
        get_cleveland_stockists: async () => {
          return STOCKISTS.map((s) => ({ ...s, inStock: true }));
        },
        get_scent_profile: async (sku: string) => {
          const skuUpper = (sku || '').toUpperCase();
          if (skuUpper.includes('OUD')) {
            return {
              sku: skuUpper,
              title: 'Royal Oud & Bergamot',
              top: 'Bergamot Rind, Pink Peppercorn',
              heart: 'Wild Agarwood, Damask Rose',
              base: 'Dark Atlas Cedar, Smoked Amber',
              throw_ft: { cold: 6, hot: 16 },
            };
          }
          return {
            sku: skuUpper || 'VAR-CANDLE-AMBER',
            title: 'Amber Cedarwood',
            top: 'Sweet Amber, Cardamom Seed',
            heart: 'Atlas Cedar, Florentine Iris',
            base: 'Sandalwood, Cashmere Musk',
            throw_ft: { cold: 5, hot: 14 },
          };
        },
        build_ritual_bundle: async (mood: string) => {
          const moodLower = (mood || '').toLowerCase();
          let selected = 'AFTERGLOW_RITUAL';
          if (
            moodLower.includes('morning') ||
            moodLower.includes('awake') ||
            moodLower.includes('light')
          ) {
            selected = 'THE_SLOW_MORNING';
          } else if (
            moodLower.includes('grand') ||
            moodLower.includes('full') ||
            moodLower.includes('suite')
          ) {
            selected = 'CLEVELAND_369';
          }
          return {
            status: 'SUCCESS',
            recommended_bundle: selected,
            discount_code: 'TRIAD_BUNDLE_15',
            checkout_endpoint: '/api/headartworks/bundle-checkout',
          };
        },
        add_bundle_to_cart: async (params: { vessel?: string }) => {
          const res = await fetch('/api/headartworks/bundle-checkout', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ vessel: params?.vessel || selectedVessel }),
          });
          return await res.json();
        },
      };
    }
  }, [selectedVessel]);

  const rituals = [
    {
      title: 'Lake Erie Solstice Reset',
      tag: 'Atmospheric Clearing',
      scent: 'Amber Cedarwood + Midnight Frankincense',
      price: '$58.00',
      description:
        'Cardamom warmth balances crisp cedarwood, while pure soy flame provides gentle negative-ion air purification.',
    },
    {
      title: 'The Sovereign Executive Shield',
      tag: 'Clarity & High Focus',
      scent: 'Royal Oud & Bergamot Atmospheric Spray',
      price: '$64.00',
      description:
        'Vibrant bergamot peel meets dry smoky agarwood and dark Atlas cedar for executive discernment.',
    },
    {
      title: 'Midnight Temple Sanctuary',
      tag: 'Sacred Reflection',
      scent: 'Midnight Raw Incense Cones & Cold-Process Bar',
      price: '$68.00',
      description:
        'Ancient frankincense tears and earthy myrrh balanced with smoked Tahitian vanilla and dark leather.',
    },
  ];

  const handleAtomicCheckout = async () => {
    setIsCheckingOut(true);
    try {
      const res = await fetch('/api/headartworks/bundle-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vessel: selectedVessel }),
      });
      const data = await res.json();
      if (data.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      }
    } catch (err) {
      console.error('Atomic checkout failed:', err);
      setIsCheckingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#0B0B0E] text-[#F8F7F4] font-sans selection:bg-[#D4AF37] selection:text-[#0B0B0E] relative overflow-x-hidden">
      {/* 1. Procedural Candle-Glow CSS Fallback Radial Gradient (Zero CLS) */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none -z-10"
        style={{
          background:
            'radial-gradient(ellipse 65% 50% at 50% 30%, rgba(200, 100, 70, 0.22) 0%, rgba(212, 175, 55, 0.08) 40%, rgba(11, 11, 14, 0.98) 75%)',
        }}
      />

      {/* 2. Sovereign Header & Cleveland Family-Crafted Telemetry Trust Badge */}
      <SovereignHeader
        cartCount={cartCount}
        batchRun="Pour Run #048 In Stock"
        onOpenCart={() => setCartDrawerOpen(true)}
      />

      {/* 3. Main Body */}
      <main className="max-w-6xl mx-auto px-6 py-12 space-y-16">
        {/* Piece 2: Sensory Hero & Lady Aurelia Concierge Ingress */}
        <SensoryHeroGateway selectedVessel={selectedVessel} onVesselChange={setSelectedVessel} />

        {/* Piece 3A: Craft Taxonomy Bento Matrix */}
        <CraftTaxonomyBento />

        {/* Piece 3B: Sensory Shelf Glider */}
        <SensoryShelfGlider />

        {/* Piece 4: The Cleveland Founder Ledger & Bento Narrative */}
        <FounderLedgerBento />

        {/* Piece 5: The Head Lights Edit: Dynamic Multi-Variant Bundle Engine & Scarcity Meter */}
        <HeadLightsBundleEngine onVesselChange={(v) => setSelectedVessel(v)} />

        {/* Piece 6: Metaphysical Intent Architecture: Shop by Ritual */}
        <ShopByRitualBento
          onSelectRitual={() => {
            setCartCount((c) => c + 1);
            setCartDrawerOpen(true);
          }}
        />

        {/* Piece 7: Live.Simple.Soap Cold-Process Saponification & Purity Transparency */}
        <PuritySaponificationBento />

        {/* Piece 8: Stage 2 (Section 5): Scent Journey Finder (Deterministic Mood Graph Router) */}
        <ScentJourneyFinder />

        {/* 10. Stage 2 (Section 6): Phoenix Portal Defragmentation Intake & Aromatherapy Grimoire */}
        <PhoenixGrimoire />
      </main>

      {/* Piece 9: Sovereign Footer Ledger & Corporate Airgap */}
      <SovereignFooter />

      {/* Sovereign Sensory Cart Drawer with 432Hz Ambient Hearth Synth */}
      <SensoryCartDrawer isOpen={cartDrawerOpen} onClose={() => setCartDrawerOpen(false)} />
    </div>
  );
}
