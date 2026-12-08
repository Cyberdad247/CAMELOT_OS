'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface HeroDarkmodeVideoProps {
  posterUrl?: string;
  videoUrl?: string;
  heading?: string;
  subheading?: string;
  primaryCtaText?: string;
  primaryCtaUrl?: string;
  secondaryCtaText?: string;
  secondaryCtaUrl?: string;
}

/**
 * Head Artworks // Progressive Hydrated Video Hero
 * Architecture:
 *   - Layer 0: Preloaded Poster Still (LCP < 0.8s, zero CLS)
 *   - Layer 1: Silent Hardware-Accelerated Video (GPU decode, zero layout jump)
 *   - Layer 2: Radial Gradient Vignette & Persuasion HUD (WCAG 2.1 AA Scrim + Cleveland Trust Badge + Dual-Intent CTAs)
 * Eliminates naked "browser does not support the video tag" text flash.
 */
export default function HeroDarkmodeVideo({
  posterUrl = 'https://i.postimg.cc/m2WcrNYx/Screenshot-20261022-235744-Cap-Cut-2.jpg',
  videoUrl = 'https://cdn.shopify.com/videos/c/o/v/placeholder-darkmode-intro.mp4',
  heading = 'Sensory Architecture for Sovereign Sanctuaries.',
  subheading = 'Hand-poured artisan soy candles, 6-week slow-cured cold-process soaps, and raw charcoal incense cones. Handcrafted in Greater Cleveland with zero synthetic phthalates, lead, or toxic extenders.',
  primaryCtaText = 'Experience The Head Lights Edit →',
  primaryCtaUrl = '#head-lights-bundle',
  secondaryCtaText = 'Explore Bento Taxonomy',
  secondaryCtaUrl = '#categories',
}: HeroDarkmodeVideoProps) {
  const stageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hasSaveData =
      typeof navigator !== 'undefined' &&
      'connection' in navigator &&
      (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

    if (motionQuery.matches || hasSaveData) {
      setPrefersReducedMotion(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const video = videoRef.current;
          if (entry.isIntersecting) {
            if (!isHydrated && video) {
              const source = video.querySelector('source');
              if (source && source.dataset.src) {
                source.src = source.dataset.src;
                video.load();
                setIsHydrated(true);
              }
            }
            if (video && video.paused) {
              video
                .play()
                .then(() => {
                  setIsPlaying(true);
                })
                .catch(() => {
                  setIsPlaying(false);
                });
            }
          } else {
            // Scarcity Protocol: pause video offscreen to conserve CPU/GPU
            if (video && !video.paused) {
              video.pause();
              setIsPlaying(false);
            }
          }
        });
      },
      { threshold: 0.15 },
    );

    if (stageRef.current) {
      observer.observe(stageRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, [isHydrated]);

  return (
    <div
      ref={stageRef}
      className="relative w-full min-h-[85vh] flex items-center justify-center bg-[#0B0B0E] overflow-hidden"
    >
      {/* [LAYER 0: PRELOADED POSTER STILL] (LCP < 0.8s, Zero CLS) */}
      <img
        src={posterUrl}
        alt="Head Artworks Cleveland Studio Craft"
        width={1920}
        height={1080}
        loading="eager"
        fetchPriority="high"
        decoding="async"
        className={`absolute inset-0 w-full h-full object-cover object-center z-10 brightness-[0.68] contrast-[1.1] transition-opacity duration-800 ${
          isPlaying && !prefersReducedMotion ? 'opacity-0 pointer-events-none' : 'opacity-100'
        }`}
      />

      {/* [LAYER 1: SILENT HARDWARE-ACCELERATED VIDEO] (GPU decode, zero layout jump) */}
      {!prefersReducedMotion && (
        <video
          ref={videoRef}
          className={`absolute inset-0 w-full h-full object-cover object-center z-20 brightness-[0.68] contrast-[1.1] transition-opacity duration-1000 ease-out pointer-events-none ${
            isPlaying ? 'opacity-100' : 'opacity-0'
          }`}
          muted
          loop
          playsInline
          preload="none"
          aria-hidden="true"
          tabIndex={-1}
        >
          <source data-src={videoUrl} type="video/mp4" />
        </video>
      )}

      {/* [LAYER 2: RADIAL GRADIENT VIGNETTE] (WCAG 2.1 AA Scrim) */}
      <div
        className="absolute inset-0 z-30 pointer-events-none bg-[radial-gradient(circle_at_center,rgba(11,11,14,0.3)_0%,rgba(11,11,14,0.75)_65%,rgba(11,11,14,0.98)_100%)]"
        aria-hidden="true"
      />

      {/* [LAYER 2: PERSUASION HUD & DUAL-INTENT CTAS] */}
      <div className="relative z-40 max-w-[900px] mx-auto px-6 py-12 text-center flex flex-col items-center">
        {/* Cleveland Trust Badge */}
        <div className="inline-flex items-center gap-2 font-mono text-xs uppercase tracking-widest text-[#D4AF37] bg-[#0B0B0E]/85 border border-[#D4AF37]/40 px-3.5 py-1.5 rounded mb-6 backdrop-blur-md shadow-2xl">
          <span className="text-[#10B981] animate-pulse" aria-hidden="true">
            ●
          </span>
          <span>Cleveland Studio Pours · 100% Domestic Soy Wax</span>
        </div>

        {/* Heading */}
        <h1 className="font-serif text-4xl sm:text-6xl text-[#F5F5F7] leading-[1.15] mb-5 font-medium drop-shadow-2xl">
          {heading}
        </h1>

        {/* Subheading */}
        <p className="text-sm sm:text-base text-[#B0B0B5] max-w-[620px] leading-relaxed mb-9 font-light drop-shadow-md">
          {subheading}
        </p>

        {/* Dual Actions */}
        <div className="flex flex-wrap items-center justify-center gap-4 w-full">
          <a
            href={primaryCtaUrl}
            className="inline-flex items-center justify-center bg-[#D4AF37] text-[#0B0B0E] border border-[#D4AF37] py-3.5 px-8 rounded font-mono font-bold text-xs uppercase tracking-wider transition-all duration-200 hover:bg-[#C29E2F] hover:border-[#C29E2F] hover:-translate-y-0.5 shadow-[0_4px_20px_rgba(212,175,55,0.25)] hover:shadow-[0_6px_24px_rgba(212,175,55,0.4)]"
          >
            {primaryCtaText}
          </a>
          <a
            href={secondaryCtaUrl}
            className="inline-flex items-center justify-center bg-[#0B0B0E]/75 text-[#F5F5F7] border border-[#D4AF37]/40 py-3.5 px-8 rounded font-mono text-xs uppercase tracking-wider backdrop-blur-md transition-all duration-200 hover:border-[#D4AF37] hover:text-[#D4AF37] hover:-translate-y-0.5 hover:bg-[#D4AF37]/10"
          >
            {secondaryCtaText}
          </a>
        </div>
      </div>
    </div>
  );
}
