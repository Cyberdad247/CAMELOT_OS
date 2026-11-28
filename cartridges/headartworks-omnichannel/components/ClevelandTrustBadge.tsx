import React from "react";

/**
 * Sir_Visage Directive: Inject 'Cleveland Family-Crafted' SVG trust badges above the fold (Thrive & Shine Synthesis).
 * Enforces Luxury Minimalist Brutalism (#0B0B0E, #C86446, #D4AF37) with WCAG 2.1 AA compliance.
 * Zero Cumulative Layout Shift (CLS) via explicit dimension reservation.
 */

export interface TrustBadgeProps {
  batchRun?: string;
  className?: string;
}

export const ClevelandTrustBadge: React.FC<TrustBadgeProps> = ({
  batchRun = "Run #042 - Lake Erie Shoreline",
  className = "",
}) => {
  return (
    <aside
      aria-label="Artisan Provenance and Craft Trust Badges"
      className={`w-full max-w-5xl mx-auto py-3 px-4 border-b border-[#D4AF37]/20 bg-[#0B0B0E] text-[#F8F7F4] ${className}`}
      style={{ minHeight: "48px" }} // Explicit min-height to guarantee CLS = 0
    >
      <div className="flex flex-wrap items-center justify-between gap-4 text-xs tracking-wider uppercase">
        {/* Cleveland Family-Crafted Badge */}
        <div className="flex items-center space-x-2.5">
          <svg
            className="w-5 h-5 text-[#D4AF37] flex-shrink-0"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            {/* Heraldic Shield Anchor with Ohio Heart */}
            <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
            <path d="M12 8v4" />
            <path d="M12 16h.01" />
          </svg>
          <span className="font-semibold tracking-widest text-[#F8F7F4]">
            Cleveland Family-Crafted
          </span>
          <span className="text-[#D4AF37]/60 hidden sm:inline" aria-hidden="true">|</span>
          <span className="text-[#C86446] font-medium hidden sm:inline">
            Greater Cleveland, OH (41.4993° N, 81.6944° W)
          </span>
        </div>

        {/* Cold-Purity & Non-Toxic Micro-Badges */}
        <div className="flex items-center space-x-6 text-[11px] text-[#F8F7F4]/80">
          <div className="flex items-center space-x-1.5">
            <svg
              className="w-4 h-4 text-[#C86446]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
            </svg>
            <span>Small-Batch Purity</span>
          </div>

          <div className="flex items-center space-x-1.5">
            <svg
              className="w-4 h-4 text-[#D4AF37]"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <circle cx="12" cy="12" r="10" />
              <path d="m9 12 2 2 4-4" />
            </svg>
            <span>Phthalate & Paraben Free</span>
          </div>

          <div className="hidden md:flex items-center space-x-1.5 text-[#D4AF37]">
            <span className="inline-block w-2 h-2 rounded-full bg-[#10B981] animate-pulse" aria-hidden="true" />
            <span className="font-mono text-[10px] tracking-normal">{batchRun}</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
