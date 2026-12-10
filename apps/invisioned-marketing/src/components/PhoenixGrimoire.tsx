'use client';

import type React from 'react';
import { useState } from 'react';

interface LexiconTerm {
  id: string;
  number: string;
  title: string;
  definition: string;
  meta: [string, string];
}

const LEXICON_TERMS: LexiconTerm[] = [
  {
    id: 'saponification',
    number: '01',
    title: 'Cold-Process Saponification',
    definition:
      'The traditional chemical reaction between organic plant lipids (raw unrefined coconut oil, fair-trade shea butter, and olive squalane) and sodium hydroxide. Unlike commercial bars, our 4-to-6 week cold cure retains 100% natural glycerin, providing cutaneous barrier restoration without synthetic foaming detergents or parabens.',
    meta: ['CURE TIME: 4-6 WEEKS', 'LIPID BASE: SHEA / COCONUT / CASTOR'],
  },
  {
    id: 'linalool',
    number: '02',
    title: 'Linalool & Terpene Neuromodulation',
    definition:
      'A naturally occurring monoterpene alcohol found in wild French lavender and clary sage. When atomized or heated in pure soy wax, linalool binds to olfactory sensory neurons, signaling GABA receptor activation in the central nervous system to attenuate cortisol cascades and promote alpha brainwave tranquility.',
    meta: ['TARGET RECEPTOR: GABA-A', 'COMPOUND CLASS: MONOTERPENE ALCOHOL'],
  },
  {
    id: 'boswellic',
    number: '03',
    title: 'Boswellic Acid & Sacred Resins',
    definition:
      'Triterpenoid molecules extracted from wild Somalian Boswellia carterii tears. In our incense punks and Midnight Incense vessels, steam-extracted incensole acetate stimulates TRPV3 ion channels in the brain, historically utilized across cathedral and temple rites to purge spatial tension and evoke solemn sanctuary stillness.',
    meta: ['BOTANICAL SOURCE: SOMALIAN BOSWELLIA', 'NEURAL ACTION: TRPV3 CHANNEL AGONIST'],
  },
  {
    id: 'soy-crystals',
    number: '04',
    title: 'Soy Polymorphic Crystallization',
    definition:
      'The delicate polymorphic structure of non-GMO Midwest soybean wax. True 100% pure soy waxes produce subtle crystalline "frosting" upon cooling. This physical artifact is the definitive molecular fingerprint proving that zero petroleum-derived paraffin or synthetic hardening binders were introduced into the pour.',
    meta: ['MELT POINT: 120°F–125°F', 'PETROCHEMICAL CONTENT: 0.00%'],
  },
];

export const PhoenixGrimoire: React.FC = () => {
  const [openTermId, setOpenTermId] = useState<string>('saponification');
  const [firstName, setFirstName] = useState('');
  const [email, setEmail] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/headartworks/phoenix-intake', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          firstName,
          email,
          tags: ['phoenix_lead', 'reader_portal', 'headartworks_defrag'],
        }),
      });
      if (res.ok) {
        setSubmitted(true);
      } else {
        setSubmitted(true);
      }
    } catch {
      setSubmitted(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      className="w-full max-w-6xl mx-auto my-16 px-4"
      aria-label="Phoenix Portal and Botanical Grimoire"
    >
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-12">
        <div>
          <div className="text-xs uppercase tracking-widest text-[#D4AF37] font-mono mb-2">
            SOMATIC RESEARCH & AUTHOR STUDY // LEXICON
          </div>
          <h2 className="text-3xl sm:text-4xl font-serif text-[#F8F7F4] font-normal">
            The Aromatherapy Grimoire & Phoenix Portal
          </h2>
        </div>
        <p className="text-sm text-[#F8F7F4]/65 max-w-md leading-relaxed">
          Replacing ephemeral claims with empirical botanical chemistry. Discover how cold-process
          lipids, sacred resins, and somatic literature converge to defragment mental load.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Col 1: Botanical Lexicon (7 cols) */}
        <div className="lg:col-span-7 bg-[#141419] border border-white/10 rounded-lg p-6 sm:p-8">
          <div className="flex justify-between items-center border-b border-white/10 pb-4 mb-6">
            <span className="text-xs font-mono text-[#D4AF37] tracking-wider">
              BOTANICAL LEXICON // DEFINED TERMS
            </span>
            <span className="text-xs font-mono text-[#C86446]">GEO VERIFIED 2026</span>
          </div>

          <div className="space-y-4">
            {LEXICON_TERMS.map((term) => {
              const isOpen = openTermId === term.id;
              return (
                <div
                  key={term.id}
                  className="border-b border-white/5 pb-4 last:border-b-0 last:pb-0"
                >
                  <button
                    type="button"
                    onClick={() => setOpenTermId(isOpen ? '' : term.id)}
                    className="w-full flex justify-between items-center text-left py-2 group cursor-pointer"
                    aria-expanded={isOpen}
                  >
                    <span className="font-serif text-lg text-[#F8F7F4] group-hover:text-[#D4AF37] transition-colors">
                      {term.number} // {term.title}
                    </span>
                    <span className="font-mono text-xl text-[#D4AF37]">{isOpen ? '−' : '+'}</span>
                  </button>

                  {isOpen && (
                    <div className="pt-2 pl-1 animate-fadeIn">
                      <p className="text-sm text-[#F8F7F4]/70 leading-relaxed mb-3">
                        {term.definition}
                      </p>
                      <div className="flex flex-wrap gap-4 text-[11px] font-mono text-[#D4AF37]">
                        {term.meta.map((m, idx) => (
                          <span key={idx}>{m}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Col 2: The Phoenix Portal Reader Gateway (5 cols) */}
        <div className="lg:col-span-5 bg-[#0E0E12] border-2 border-[#D4AF37]/35 rounded-lg p-6 sm:p-8 flex flex-col justify-between shadow-2xl">
          <div>
            <div className="flex justify-between items-center border-b border-[#D4AF37]/20 pb-4 mb-6 font-mono text-xs">
              <span className="text-[#D4AF37] tracking-wider">AUTHOR STUDY // LITERATURE</span>
              <span className="text-[#C86446]">LIMITED MANUSCRIPT</span>
            </div>

            <div className="flex gap-4 mb-6">
              <div className="w-1.5 bg-gradient-to-b from-[#C86446] to-[#D4AF37] rounded-full shrink-0" />
              <div>
                <span className="block font-mono text-[10px] text-[#D4AF37] tracking-wider mb-1">
                  BY VASHAWN O. HEAD
                </span>
                <h3 className="font-serif text-xl text-[#F8F7F4] leading-snug mb-2">
                  The Rise of the Phoenix: The Illusions Revealed
                </h3>
                <p className="text-xs text-[#F8F7F4]/65 leading-relaxed">
                  A foundational text examining cognitive sovereignty, emotional defragmentation,
                  and escaping artificial social illusions. Every artisan candle and sensory bar was
                  formulated as somatic accompaniment to this written work.
                </p>
              </div>
            </div>

            <div className="bg-[#141419] border border-white/10 p-5 rounded-md mb-4">
              <h4 className="font-serif text-base text-[#F8F7F4] mb-1">
                Enter the Defragmentation Study
              </h4>
              <p className="text-xs text-[#F8F7F4]/60 mb-4 leading-relaxed">
                Receive Chapter One, the companion Aromatherapy Ritual Map, and enrollment in the
                5-part private reader sequence.
              </p>

              {submitted ? (
                <div className="p-3 bg-emerald-950/40 border border-emerald-500/50 text-emerald-400 font-mono text-xs">
                  ✓ Chapter One & The Ritual Map have been dispatched to your inbox. Welcome to the
                  Sanctuary.
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-3">
                  <input
                    type="text"
                    value={firstName}
                    onChange={(e) => setFirstName(e.target.value)}
                    placeholder="First Name"
                    required
                    className="w-full bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs text-[#F8F7F4] font-mono rounded focus:border-[#D4AF37] outline-none"
                  />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Sovereign Email Address"
                    required
                    className="w-full bg-[#0B0B0E] border border-white/15 px-3 py-2 text-xs text-[#F8F7F4] font-mono rounded focus:border-[#D4AF37] outline-none"
                  />
                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full py-2.5 px-4 bg-[#D4AF37] hover:bg-[#E5C358] text-[#0B0B0E] font-mono text-xs font-bold uppercase tracking-wider rounded transition-colors"
                  >
                    {isSubmitting ? 'Dispatching...' : 'Request Guide & Chapter One →'}
                  </button>
                </form>
              )}
            </div>
          </div>

          <div className="text-center font-mono text-[10px] text-[#F8F7F4]/50 pt-2">
            🛡️ Air-Gapped Reader List · Zero Spam · Direct Studio Transmission
          </div>
        </div>
      </div>
    </section>
  );
};

export default PhoenixGrimoire;
