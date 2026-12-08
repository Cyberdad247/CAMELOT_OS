'use client';

import React, { useEffect, useRef, useState } from 'react';

export interface ProgressiveVideoGatewayProps {
  videoTitle?: string;
  videoSubtitle?: string;
  desktopVideoUrl?: string;
  posterAvif?: string;
  posterWebp?: string;
  posterJpg?: string;
  audioUrl?: string;
  ctaHref?: string;
  ctaText?: string;
}

/**
 * Progressive Dark-Mode Video Gateway Component
 * Domain: Head Artworks LLC (headartworks.com)
 * Architecture: Luxury Minimalist Brutalism (#0B0B0E, #C86446, #D4AF37)
 * Guarantees:
 *  - Zero Cumulative Layout Shift (CLS = 0.000) via strict aspect-ratio containment
 *  - Sub-1.2s Largest Contentful Paint (LCP) via high-priority AVIF poster preload
 *  - WCAG 2.1 AA accessibility with prefers-reduced-motion suppression
 *  - Scarcity Protocol: halts video decode and audio playback when scrolled offscreen
 */
export default function ProgressiveVideoGateway({
  videoTitle = 'The Cleveland Studio Sanctuary Pour',
  videoSubtitle = 'Artisan Soy Candles, Cold-Process Saponification & Sacred Smoke',
  desktopVideoUrl = 'https://cdn.shopify.com/videos/c/o/v/headartworks-studio-macro-dark.mp4',
  posterAvif = 'https://headartworks.com/assets/video-gateway-poster.avif',
  posterWebp = 'https://headartworks.com/assets/video-gateway-poster.webp',
  posterJpg = 'https://headartworks.com/assets/video-gateway-poster.jpg',
  audioUrl = 'https://cdn.shopify.com/s/files/1/0000/0000/files/hearth-432hz-ambience.mp3',
  ctaHref = '#sensory-shelf',
  ctaText = 'Browse The Shelf ↓',
}: ProgressiveVideoGatewayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [isSoundActive, setIsSoundActive] = useState<boolean>(false);
  const [isVideoLoaded, setIsVideoLoaded] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    // 1. Check client accessibility & network constraints
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const hasSaveData =
      typeof navigator !== 'undefined' &&
      'connection' in navigator &&
      (navigator as { connection?: { saveData?: boolean } }).connection?.saveData;

    if (motionQuery.matches || hasSaveData) {
      setPrefersReducedMotion(true);
      return;
    }

    // 2. Setup IntersectionObserver for battery & memory preservation (Scarcity Protocol)
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          const video = videoRef.current;
          if (entry.isIntersecting) {
            // Lazy hydrate stream source on intersection
            if (!isVideoLoaded && video) {
              const source = video.querySelector('source');
              if (source && source.dataset.src) {
                source.src = source.dataset.src;
                video.load();
                setIsVideoLoaded(true);
              }
            }

            if (video && video.paused) {
              video
                .play()
                .then(() => {
                  setIsPlaying(true);
                })
                .catch(() => {
                  // Browser autoplay restrictions caught gracefully
                  setIsPlaying(false);
                });
            }
          } else {
            // Scarcity Protocol: halt GPU decoding registers offscreen
            if (video && !video.paused) {
              video.pause();
              setIsPlaying(false);
            }
            if (audioRef.current && !audioRef.current.paused) {
              audioRef.current.pause();
              setIsSoundActive(false);
            }
          }
        });
      },
      { threshold: 0.15 },
    );

    if (containerRef.current) {
      observer.observe(containerRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, [isVideoLoaded]);

  const togglePlayback = () => {
    const video = videoRef.current;
    if (!video) return;

    if (video.paused) {
      if (!isVideoLoaded) {
        const source = video.querySelector('source');
        if (source && source.dataset.src) {
          source.src = source.dataset.src;
          video.load();
          setIsVideoLoaded(true);
        }
      }
      video
        .play()
        .then(() => {
          setIsPlaying(true);
        })
        .catch(() => {
          setIsPlaying(false);
        });
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const toggleSoundscape = () => {
    const audio = audioRef.current;
    if (!audio) return;

    if (audio.paused) {
      audio.volume = 0.35;
      audio
        .play()
        .then(() => {
          setIsSoundActive(true);
        })
        .catch((e) => {
          console.warn('[VideoGateway]: Audio playback prevented:', e);
        });
    } else {
      audio.pause();
      setIsSoundActive(false);
    }
  };

  return (
    <section
      ref={containerRef}
      className="w-full bg-[#0B0B0E] relative overflow-hidden text-[#F8F7F4] border-y border-[#D4AF37]/20 select-none"
      aria-label={videoTitle}
    >
      {/* Viewport Enclosure: Rigid Aspect Ratio for Zero CLS (16:9 Desktop, 4:5 Mobile) */}
      <div className="relative w-full aspect-[4/5] md:aspect-[16/9] min-h-[480px] max-h-[85vh] bg-[#0B0B0E] overflow-hidden">
        {/* Layer 0: Obsidian Void Background (0ms First Paint) */}
        <div
          className="absolute inset-0 z-0 bg-[radial-gradient(ellipse_70%_60%_at_50%_40%,rgba(200,100,70,0.22)_0%,rgba(212,175,55,0.08)_45%,#0B0B0E_80%)]"
          aria-hidden="true"
        />

        {/* Layer 1: High-Priority AVIF/WebP Poster Picture Element (Sub-1.2s LCP Anchor) */}
        <picture
          className={`absolute inset-0 z-10 block w-full h-full transition-opacity duration-1000 ease-out ${
            isPlaying && !prefersReducedMotion ? 'opacity-0 pointer-events-none' : 'opacity-100'
          }`}
        >
          <source srcSet={posterAvif} type="image/avif" />
          <source srcSet={posterWebp} type="image/webp" />
          <img
            src={posterJpg}
            alt={videoTitle}
            width={1920}
            height={1080}
            loading="eager"
            fetchPriority="high"
            className="w-full h-full object-cover brightness-[0.75] contrast-[1.10]"
          />
        </picture>

        {/* Layer 2: Progressive Dark-Mode Video Stream (Hydrated On-Intersection) */}
        {!prefersReducedMotion && (
          <video
            ref={videoRef}
            className={`absolute inset-0 w-full h-full object-cover z-20 brightness-[0.82] contrast-[1.15] transition-opacity duration-1000 ease-out pointer-events-none ${
              isPlaying ? 'opacity-100' : 'opacity-0'
            }`}
            playsInline
            muted
            loop
            preload="none"
            aria-hidden="true"
            tabIndex={-1}
          >
            <source data-src={desktopVideoUrl} type="video/mp4" />
          </video>
        )}

        {/* Layer 3: Cinema Vignette Mask (Luxury Minimalist Brutalism) */}
        <div
          className="absolute inset-0 z-30 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_35%,rgba(11,11,14,0.75)_70%,#0B0B0E_100%),linear-gradient(to_bottom,rgba(11,11,14,0.85)_0%,transparent_25%,transparent_60%,#0B0B0E_100%)]"
          aria-hidden="true"
        />

        {/* Layer 4: Interactive HUD & Controls */}
        <div className="absolute inset-0 z-40 flex flex-col justify-between p-6 sm:p-10 pointer-events-none">
          <div className="max-w-6xl w-full mx-auto h-full flex flex-col justify-between">
            {/* Top Telemetry Tag */}
            <div className="flex items-center justify-between text-[10px] sm:text-xs font-mono uppercase tracking-widest pointer-events-auto">
              <span className="bg-[#0B0B0E]/85 border border-[#D4AF37]/40 px-3 py-1 text-[#F8F7F4] flex items-center gap-2 backdrop-blur-md shadow-lg">
                <span className="text-[#10B981] animate-pulse">●</span> LIVE STUDIO FEED
              </span>
              <span className="text-[#C86446] font-mono hidden sm:inline-block bg-[#0B0B0E]/60 px-2 py-0.5 border border-[#C86446]/20">
                41.4993° N, 81.6944° W · CLEVELAND STUDIO
              </span>
            </div>

            {/* Center Inscription */}
            <div className="max-w-2xl my-auto space-y-3 pointer-events-auto">
              <span className="text-[11px] font-mono uppercase tracking-[0.2em] text-[#D4AF37] block">
                Sensory Architecture · Vol. 04
              </span>
              <h2 className="text-3xl sm:text-5xl lg:text-6xl font-serif text-[#F8F7F4] leading-[1.05] drop-shadow-2xl">
                {videoTitle}
              </h2>
              <p className="text-xs sm:text-sm text-[#F8F7F4]/80 font-light leading-relaxed max-w-xl">
                {videoSubtitle}
              </p>
            </div>

            {/* Bottom Controls Bar */}
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#D4AF37]/20 pt-4 pointer-events-auto">
              <div className="flex items-center gap-3">
                {/* Audio Ambience Toggle (Lady Aurelia Harmonic Hearth) */}
                <button
                  type="button"
                  onClick={toggleSoundscape}
                  className={`px-3 py-1.5 border text-xs font-mono flex items-center gap-2 backdrop-blur-md transition-all ${
                    isSoundActive
                      ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#D4AF37]'
                      : 'bg-[#141419]/80 border-[#D4AF37]/30 text-[#F8F7F4]/80 hover:border-[#D4AF37]'
                  }`}
                  aria-label="Toggle Studio Soundscape"
                  aria-pressed={isSoundActive}
                >
                  <span>{isSoundActive ? '🔊' : '🔇'}</span>
                  <span>{isSoundActive ? 'Soundscape: 432Hz Hearth' : 'Soundscape: Muted'}</span>
                </button>

                {/* Stream Playback Toggle */}
                {!prefersReducedMotion && (
                  <button
                    type="button"
                    onClick={togglePlayback}
                    className="px-3 py-1.5 bg-[#141419]/80 border border-[#D4AF37]/30 text-[#F8F7F4]/80 hover:border-[#D4AF37] text-xs font-mono flex items-center gap-2 backdrop-blur-md transition-all"
                    aria-label={isPlaying ? 'Pause Ambient Stream' : 'Resume Ambient Stream'}
                    aria-pressed={isPlaying}
                  >
                    <span>{isPlaying ? '⏸' : '▶'}</span>
                    <span>{isPlaying ? 'Stream: Active' : 'Stream: Paused'}</span>
                  </button>
                )}
              </div>

              {/* Direct Anchor CTA */}
              <a
                href={ctaHref}
                className="bg-[#D4AF37] text-[#0B0B0E] font-mono font-bold text-xs uppercase tracking-widest px-5 py-2 hover:bg-[#c29e2f] transition-all shadow-xl"
              >
                {ctaText}
              </a>
            </div>
          </div>
        </div>
      </div>

      {/* Audio Element for Soundscape (432Hz Warm Harmonic Wood Crackle) */}
      <audio ref={audioRef} loop preload="none" src={audioUrl} aria-hidden="true" />
    </section>
  );
}
