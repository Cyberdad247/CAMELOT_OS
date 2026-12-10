'use client';

import type React from 'react';

export const SovereignFooter: React.FC = () => {
  return (
    <footer
      className="w-full bg-[#070709] border-t border-white/10 pt-16 pb-10 px-6 text-[#8E8E93]"
      aria-label="Storefront Ledger Footer"
    >
      <div className="max-w-6xl mx-auto">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-10 pb-14 border-b border-white/5">
          {/* Col 1: Brand & Provenance (5 cols) */}
          <div className="lg:col-span-5 space-y-4">
            <h3 className="font-serif text-2xl text-[#F5F5F7] font-medium tracking-wide">
              Head Artworks
            </h3>
            <p className="text-sm text-[#F5F5F7]/65 leading-relaxed max-w-sm">
              Sensory architecture for sovereign sanctuaries. Slow-poured domestic soy candles,
              6-week cold-process lipid bars, and botanical resin incense handcrafted in Northeast
              Ohio.
            </p>
            <div className="inline-block px-3 py-1 bg-[#D4AF37]/5 border border-[#D4AF37]/30 text-[#D4AF37] font-mono text-[10px] uppercase tracking-wider">
              PROVENANCE: GREATER CLEVELAND, OH (41.4993° N, 81.6944° W)
            </div>
          </div>

          {/* Col 2: Sensory Collections (2 cols) */}
          <div className="lg:col-span-2 space-y-3">
            <span className="block font-mono text-xs uppercase tracking-wider text-[#F5F5F7]">
              Sensory Collections
            </span>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="#featured-sensory-grid" className="hover:text-[#D4AF37] transition-colors">
                  Slow-Poured Soy
                </a>
              </li>
              <li>
                <a href="#featured-sensory-grid" className="hover:text-[#D4AF37] transition-colors">
                  Cold-Process Bars
                </a>
              </li>
              <li>
                <a href="#featured-sensory-grid" className="hover:text-[#D4AF37] transition-colors">
                  Midnight Incense
                </a>
              </li>
              <li>
                <a href="#head-lights-bundle" className="hover:text-[#D4AF37] transition-colors">
                  The Head Lights Edit
                </a>
              </li>
              <li>
                <a href="#scent-journey-finder" className="hover:text-[#D4AF37] transition-colors">
                  Sanctuary Mists
                </a>
              </li>
            </ul>
          </div>

          {/* Col 3: Sanctuary & Verification (2 cols) */}
          <div className="lg:col-span-2 space-y-3">
            <span className="block font-mono text-xs uppercase tracking-wider text-[#F5F5F7]">
              Sanctuary & Proof
            </span>
            <ul className="space-y-2 text-sm">
              <li>
                <a href="#founder-ledger" className="hover:text-[#D4AF37] transition-colors">
                  The Founder's Ledger
                </a>
              </li>
              <li>
                <a href="#scent-journey-finder" className="hover:text-[#D4AF37] transition-colors">
                  Scent Journey Finder
                </a>
              </li>
              <li>
                <a href="#phoenix-grimoire" className="hover:text-[#D4AF37] transition-colors">
                  Botanical Grimoire
                </a>
              </li>
              <li>
                <a href="#phoenix-grimoire" className="hover:text-[#D4AF37] transition-colors">
                  The Rise of Phoenix
                </a>
              </li>
              <li>
                <a href="/llms.txt" className="hover:text-[#D4AF37] transition-colors">
                  Autonomous llms.txt
                </a>
              </li>
            </ul>
          </div>

          {/* Col 4: Studio Concierge (3 cols) */}
          <div className="lg:col-span-3 space-y-3">
            <span className="block font-mono text-xs uppercase tracking-wider text-[#F5F5F7]">
              Studio Concierge
            </span>
            <div className="bg-[#0E0E12] border border-white/10 p-4 rounded-md">
              <a
                href="tel:2165864607"
                className="block font-mono text-lg font-bold text-[#D4AF37] hover:underline mb-1"
              >
                216-586-4607
              </a>
              <p className="text-xs text-[#F5F5F7]/55 leading-relaxed">
                Studio Inquiries & Bespoke Pour Reservations.
                <br />
                Greater Cleveland, OH · Direct Phone / SMS
              </p>
            </div>
          </div>
        </div>

        {/* Sub-Ledger: Corporate Airgap & Agent Links */}
        <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 font-mono text-xs text-[#8E8E93]">
          <div className="flex flex-wrap items-center gap-2">
            <span>&copy; {new Date().getFullYear()} Head Artworks LLC. All Rights Reserved.</span>
            <span>&middot;</span>
            <a
              href="https://invisionedmarketing.com"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#6E6E75] hover:text-[#D4AF37] transition-colors"
            >
              Architectural Forge: Invisioned Marketing Inc.
            </a>
          </div>

          <div className="flex items-center gap-3">
            <a
              href="/llms.txt"
              className="px-2 py-0.5 border border-[#D4AF37]/30 text-[#D4AF37] rounded hover:bg-[#D4AF37] hover:text-[#070709] transition-colors"
            >
              /llms.txt
            </a>
            <a
              href="/.well-known/ucp"
              className="px-2 py-0.5 border border-[#D4AF37]/30 text-[#D4AF37] rounded hover:bg-[#D4AF37] hover:text-[#070709] transition-colors"
            >
              /.well-known/ucp
            </a>
            <span className="text-[#D4AF37]/70 text-[10px]">[Ω-TITAN-Σ:HEADARTWORKS_NEXUS]</span>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default SovereignFooter;
