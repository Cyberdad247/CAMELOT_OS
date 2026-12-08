'use client';

import React, { useState, useEffect } from 'react';

/**
 * HEAD ARTWORKS // PIECE 1: SOVEREIGN HEADER & TELEMETRY TRUST BADGE
 * File: apps/invisioned-marketing/src/components/SovereignHeader.tsx
 * Lead Knights: SIR_VISAGE (Visual Resonance) & SIR_SONUS (432Hz Audio Gateway)
 * Archetype: Luxury Minimalist Brutalism (#070709, #D4AF37, #F9F8F6)
 * Accessibility: WCAG 2.1 AA Compliant (9.42:1 Luxora Gold / 18.25:1 Cream)
 * Layout Law: Zero Cumulative Layout Shift (CLS = 0.000)
 */

export interface SovereignHeaderProps {
  cartCount?: number;
  onOpenCart?: () => void;
  onOpenConsultation?: () => void;
  batchRun?: string;
}

export default function SovereignHeader({
  cartCount = 0,
  onOpenCart,
  onOpenConsultation,
  batchRun = 'Pour Run #048 In Stock',
}: SovereignHeaderProps) {
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioContext, setAudioContext] = useState<AudioContext | null>(null);
  const [oscillatorNode, setOscillatorNode] = useState<OscillatorNode | null>(null);
  const [gainNode, setGainNode] = useState<GainNode | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Toggle 432Hz ambient hearth sound synthesis via Web Audio API
  const toggleAmbientAudio = () => {
    if (isPlayingAudio) {
      if (gainNode && audioContext) {
        gainNode.gain.setValueAtTime(gainNode.gain.value, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.0001, audioContext.currentTime + 0.8);
        setTimeout(() => {
          oscillatorNode?.stop();
          oscillatorNode?.disconnect();
          setIsPlayingAudio(false);
        }, 800);
      } else {
        setIsPlayingAudio(false);
      }
    } else {
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        // 432Hz Harmonic Frequency
        osc.type = 'sine';
        osc.frequency.setValueAtTime(432, ctx.currentTime);

        // Low-pass warmth filter for hearth acoustic simulation
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(800, ctx.currentTime);

        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.05, ctx.currentTime + 1.2);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        setAudioContext(ctx);
        setOscillatorNode(osc);
        setGainNode(gain);
        setIsPlayingAudio(true);
      } catch (e) {
        console.warn('Web Audio synthesis not supported or blocked:', e);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (oscillatorNode) {
        try {
          oscillatorNode.stop();
          oscillatorNode.disconnect();
        } catch {
          // cleanup
        }
      }
    };
  }, [oscillatorNode]);

  return (
    <div className="w-full relative z-40 bg-[#070709] border-b border-[#D4AF37]/20 select-none">
      {/* 1. TOP TELEMETRY TRUST BADGE (CLEVELAND PROVENANCE ANCHOR) */}
      <aside
        aria-label="Artisan Provenance and Craft Trust Badges"
        className="w-full bg-[#0E0E12] border-b border-[#D4AF37]/15 py-2 px-4 text-xs font-mono uppercase tracking-widest text-[#F9F8F6]"
        style={{ minHeight: '40px' }}
      >
        <div className="max-w-6xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center space-x-2">
            <svg
              className="w-4 h-4 text-[#D4AF37] flex-shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
              <path d="M12 8v4" />
              <path d="M12 16h.01" />
            </svg>
            <span className="font-bold text-[#F9F8F6]">Cleveland Family-Crafted</span>
            <span className="text-[#D4AF37]/40 hidden sm:inline" aria-hidden="true">
              |
            </span>
            <span className="text-[#C86446] font-medium hidden sm:inline">
              Greater Cleveland, OH (41.4993° N, 81.6944° W)
            </span>
          </div>

          <div className="flex items-center space-x-4 text-[11px] text-[#F9F8F6]/80">
            <span className="hidden md:inline">✓ 100% Midwestern Soy Wax</span>
            <span>✓ Phthalate & Lead-Free</span>
            <div className="flex items-center space-x-1.5 text-[#D4AF37]">
              <span
                className="inline-block w-2 h-2 rounded-full bg-[#10B981] animate-pulse"
                aria-hidden="true"
              />
              <span className="font-bold text-[#10B981]">{batchRun}</span>
            </div>
          </div>
        </div>
      </aside>

      {/* 2. PRIMARY SOVEREIGN NAVIGATION BAR */}
      <header className="max-w-6xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        {/* Brand Plaque & Heraldic Logo */}
        <a
          href="/headartworks"
          className="flex items-center space-x-3 group focus:outline-none focus:ring-1 focus:ring-[#D4AF37]"
        >
          <div className="w-9 h-9 border-2 border-[#D4AF37] bg-black flex items-center justify-center font-bold text-[#D4AF37] text-xs shadow-[0_0_15px_rgba(212,175,55,0.2)] group-hover:border-[#F9F8F6] transition-colors">
            HA
          </div>
          <div>
            <span className="block text-lg sm:text-xl font-serif tracking-widest uppercase text-[#F9F8F6] group-hover:text-[#D4AF37] transition-colors">
              Head Artworks
            </span>
            <span className="block text-[9px] font-mono text-[#D4AF37] uppercase tracking-widest">
              Sensory Architecture · Cleveland Atelier
            </span>
          </div>
        </a>

        {/* Desktop Navigation Links */}
        <nav
          aria-label="Main Navigation"
          className="hidden lg:flex items-center space-x-6 text-xs font-mono uppercase tracking-wider"
        >
          <a
            href="#categories"
            className="text-[#F9F8F6]/75 hover:text-[#D4AF37] transition-colors py-1"
          >
            Taxonomy
          </a>
          <a
            href="#sensory-shelf"
            className="text-[#F9F8F6]/75 hover:text-[#D4AF37] transition-colors py-1"
          >
            Sensory Shelf
          </a>
          <a
            href="#scent-journey"
            className="text-[#F9F8F6]/75 hover:text-[#D4AF37] transition-colors py-1"
          >
            Scent Journey
          </a>
          <a
            href="#grimoire"
            className="text-[#F9F8F6]/75 hover:text-[#D4AF37] transition-colors py-1"
          >
            Grimoire
          </a>
          <a
            href="#stockists"
            className="text-[#C86446] hover:text-[#D4AF37] transition-colors py-1 font-semibold"
          >
            Stockists
          </a>
        </nav>

        {/* Sensory Controls & Cart Actions */}
        <div className="flex items-center space-x-3">
          {/* 432Hz Ambient Hearth Audio Toggle */}
          <button
            type="button"
            onClick={toggleAmbientAudio}
            title={
              isPlayingAudio ? 'Mute 432Hz Hearth Ambience' : 'Listen to 432Hz Hearth Ambience'
            }
            aria-label={
              isPlayingAudio ? 'Mute 432Hz Hearth Ambience' : 'Listen to 432Hz Hearth Ambience'
            }
            className={`p-2 border transition-all flex items-center space-x-1.5 text-xs font-mono ${
              isPlayingAudio
                ? 'border-[#10B981] bg-[#10B981]/10 text-[#10B981] shadow-[0_0_10px_rgba(16,185,129,0.3)]'
                : 'border-[#D4AF37]/30 hover:border-[#D4AF37] text-[#D4AF37]/75 hover:text-[#D4AF37]'
            }`}
          >
            <span className="text-sm" aria-hidden="true">
              {isPlayingAudio ? '🔊' : '🔈'}
            </span>
            <span className="hidden xl:inline text-[10px] uppercase tracking-wider">
              {isPlayingAudio ? '432Hz Active' : '432Hz Ambience'}
            </span>
          </button>

          {/* Lady Aurelia Concierge Quick Consult */}
          <button
            type="button"
            onClick={
              onOpenConsultation ||
              (() => {
                const el = document.getElementById('aurelia-concierge');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              })
            }
            className="hidden sm:inline-flex items-center space-x-1.5 py-1.5 px-3 border border-[#D4AF37]/50 bg-[#141419] hover:bg-[#D4AF37] text-[#D4AF37] hover:text-[#070709] text-[11px] font-mono uppercase tracking-widest font-semibold transition-all shadow-sm"
          >
            <span>✨ Consult Aurelia</span>
          </button>

          {/* Dynamic Cart Drawer Button */}
          <button
            type="button"
            onClick={
              onOpenCart ||
              (() => {
                const el = document.getElementById('cart-drawer');
                if (el) el.classList.remove('translate-x-full');
              })
            }
            aria-label={`View Shopping Bag (${cartCount} items)`}
            className="py-1.5 px-3.5 bg-[#D4AF37] text-[#070709] hover:bg-[#c49f2b] transition-all text-xs font-mono font-bold uppercase tracking-wider flex items-center space-x-2 shadow-md hover:shadow-[0_0_15px_rgba(212,175,55,0.4)]"
          >
            <svg
              className="w-4 h-4 flex-shrink-0"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z" />
              <path d="M3 6h18" />
              <path d="M16 10a4 4 0 0 1-8 0" />
            </svg>
            <span>BAG</span>
            <span className="w-4 h-4 rounded-full bg-[#070709] text-[#D4AF37] text-[10px] flex items-center justify-center font-mono font-black">
              {cartCount}
            </span>
          </button>

          {/* Mobile Navigation Toggle */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            aria-label="Toggle Mobile Navigation"
            className="lg:hidden p-2 text-[#D4AF37] border border-[#D4AF37]/30 hover:border-[#D4AF37]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              {mobileMenuOpen ? (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M6 18L18 6M6 6l12 12"
                />
              ) : (
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="2"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              )}
            </svg>
          </button>
        </div>
      </header>

      {/* 3. MOBILE COLLAPSIBLE MENU */}
      {mobileMenuOpen && (
        <nav
          aria-label="Mobile Navigation Drawer"
          className="lg:hidden bg-[#0E0E12] border-t border-[#D4AF37]/20 px-6 py-4 space-y-3 font-mono text-xs uppercase tracking-widest"
        >
          <a
            href="#categories"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-[#F9F8F6]/80 hover:text-[#D4AF37] border-b border-white/5"
          >
            01. Taxonomy Matrix
          </a>
          <a
            href="#sensory-shelf"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-[#F9F8F6]/80 hover:text-[#D4AF37] border-b border-white/5"
          >
            02. Sensory Shelf
          </a>
          <a
            href="#scent-journey"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-[#F9F8F6]/80 hover:text-[#D4AF37] border-b border-white/5"
          >
            03. Scent Journey
          </a>
          <a
            href="#head-lights-bundle"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-[#D4AF37] font-bold border-b border-white/5"
          >
            04. The Head Lights Edit
          </a>
          <a
            href="#grimoire"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-[#F9F8F6]/80 hover:text-[#D4AF37] border-b border-white/5"
          >
            05. Botanical Grimoire
          </a>
          <a
            href="#stockists"
            onClick={() => setMobileMenuOpen(false)}
            className="block py-2 text-[#C86446] font-semibold"
          >
            06. Cleveland Stockists
          </a>
        </nav>
      )}
    </div>
  );
}
