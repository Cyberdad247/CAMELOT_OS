'use client';

import type React from 'react';
import { useEffect, useState } from 'react';

export interface CartItem {
  id: string;
  title: string;
  variant: string;
  price: number;
  quantity: number;
  image?: string;
  scentNotes?: string;
}

interface SensoryCartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items?: CartItem[];
  onUpdateQuantity?: (id: string, delta: number) => void;
  onRemoveItem?: (id: string) => void;
  onCheckout?: () => void;
}

const DEFAULT_ITEMS: CartItem[] = [
  {
    id: 'bundle-the-head-lights-edit',
    title: 'The Head Lights Edit · Sovereign Triad',
    variant: 'Matte Obsidian Ceramic / 12oz Candle + 3.4oz Spray + 24ct Cones',
    price: 78.0,
    quantity: 1,
    scentNotes: 'Bergamot Rind, Wild Agarwood, Frankincense Tears',
  },
];

export const SensoryCartDrawer: React.FC<SensoryCartDrawerProps> = ({
  isOpen,
  onClose,
  items = DEFAULT_ITEMS,
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
}) => {
  const [cartItems, setCartItems] = useState<CartItem[]>(items);
  const [isPlayingAudio, setIsPlayingAudio] = useState(false);
  const [audioCtx, setAudioCtx] = useState<AudioContext | null>(null);
  const [oscNode, setOscNode] = useState<OscillatorNode | null>(null);
  const [isCheckingOut, setIsCheckingOut] = useState(false);

  useEffect(() => {
    setCartItems(items);
  }, [items]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  // 432Hz Soundscape Hearth Toggle
  const toggleAmbientAudio = () => {
    if (isPlayingAudio) {
      if (oscNode) {
        try {
          oscNode.stop();
          oscNode.disconnect();
        } catch {
          // ignore
        }
      }
      if (audioCtx) {
        try {
          audioCtx.close();
        } catch {
          // ignore
        }
      }
      setIsPlayingAudio(false);
      setOscNode(null);
      setAudioCtx(null);
    } else {
      try {
        const AudioContextClass =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        const ctx = new AudioContextClass();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        const filter = ctx.createBiquadFilter();

        osc.type = 'sine';
        osc.frequency.setValueAtTime(432, ctx.currentTime);

        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(600, ctx.currentTime);

        gain.gain.setValueAtTime(0.0001, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.035, ctx.currentTime + 1.0);

        osc.connect(filter);
        filter.connect(gain);
        gain.connect(ctx.destination);

        osc.start();
        setAudioCtx(ctx);
        setOscNode(osc);
        setIsPlayingAudio(true);
      } catch (err) {
        console.warn('Web Audio synthesis unavailable:', err);
      }
    }
  };

  const handleQtyChange = (id: string, delta: number) => {
    if (onUpdateQuantity) {
      onUpdateQuantity(id, delta);
    } else {
      setCartItems(
        (prev) =>
          prev
            .map((item) => {
              if (item.id === id) {
                const newQty = item.quantity + delta;
                return newQty > 0 ? { ...item, quantity: newQty } : null;
              }
              return item;
            })
            .filter(Boolean) as CartItem[],
      );
    }
  };

  const handleRemove = (id: string) => {
    if (onRemoveItem) {
      onRemoveItem(id);
    } else {
      setCartItems((prev) => prev.filter((item) => item.id !== id));
    }
  };

  const subtotal = cartItems.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const freeShippingThreshold = 75.0;
  const progressPercent = Math.min(100, Math.round((subtotal / freeShippingThreshold) * 100));
  const amountToFreeShipping = Math.max(0, freeShippingThreshold - subtotal);

  const handleDirectCheckout = async () => {
    setIsCheckingOut(true);
    if (onCheckout) {
      onCheckout();
      setIsCheckingOut(false);
      return;
    }
    try {
      const res = await fetch('/api/headartworks/bundle-checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ vessel: 'Matte Obsidian Ceramic' }),
      });
      const data = await res.json();
      if (data?.checkoutUrl) {
        window.location.href = data.checkoutUrl;
      } else {
        window.location.href = 'https://headartwork.myshopify.com/cart?discount=TRIAD_BUNDLE_15';
      }
    } catch {
      window.location.href = 'https://headartwork.myshopify.com/cart?discount=TRIAD_BUNDLE_15';
    } finally {
      setIsCheckingOut(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div
      id="cart-drawer-portal"
      className="fixed inset-0 z-50 overflow-hidden select-none"
      role="dialog"
      aria-modal="true"
      aria-label="Sensory Shopping Cart"
    >
      {/* Dimmed Backdrop */}
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-sm transition-opacity duration-300"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-out Drawer Panel */}
      <div className="fixed inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-[#0B0B0E] border-l-2 border-[#D4AF37] text-[#F8F7F4] flex flex-col shadow-2xl">
          {/* 1. Header with Title & Audio Synth */}
          <div className="p-5 border-b border-[#D4AF37]/20 flex items-center justify-between bg-[#141419]">
            <div className="flex items-center space-x-2.5">
              <h2 className="font-serif text-lg font-semibold tracking-wide text-[#F8F7F4]">
                The Sensory Cart
              </h2>
              <span className="font-mono text-xs px-2 py-0.5 bg-[#D4AF37] text-[#0B0B0E] font-bold rounded-none">
                {cartItems.reduce((acc, i) => acc + i.quantity, 0)}
              </span>
            </div>

            <div className="flex items-center space-x-2">
              {/* 432Hz Ambient Hearth Toggle */}
              <button
                type="button"
                onClick={toggleAmbientAudio}
                title="Toggle 432Hz Hearth Resonance"
                className={`py-1 px-2.5 text-[10px] font-mono uppercase border transition-all flex items-center space-x-1.5 ${
                  isPlayingAudio
                    ? 'bg-[#C86446] border-[#C86446] text-[#F8F7F4] shadow-md animate-pulse'
                    : 'bg-[#0B0B0E] border-[#D4AF37]/40 text-[#D4AF37] hover:border-[#D4AF37]'
                }`}
              >
                <span>{isPlayingAudio ? '🔊' : '🔈'}</span>
                <span>432Hz</span>
              </button>

              {/* Close Button */}
              <button
                type="button"
                onClick={onClose}
                aria-label="Close Sensory Cart"
                className="p-1.5 text-[#F8F7F4]/70 hover:text-[#D4AF37] border border-transparent hover:border-[#D4AF37]/30 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          </div>

          {/* 2. Free Delivery Threshold Banner */}
          <div className="p-4 bg-[#141419]/60 border-b border-[#D4AF37]/15 space-y-2">
            <div className="flex justify-between items-center text-[11px] font-mono">
              <span className="text-[#F8F7F4]/80">
                {amountToFreeShipping > 0
                  ? `Add $${amountToFreeShipping.toFixed(2)} for Complimentary Cleveland Delivery`
                  : '✓ Complimentary Cleveland Atelier Delivery Unlocked!'}
              </span>
              <span className="text-[#D4AF37] font-bold">{progressPercent}%</span>
            </div>
            <div className="w-full h-1.5 bg-[#0B0B0E] border border-[#D4AF37]/20 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#C86446] to-[#D4AF37] transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>

          {/* 3. Cart Items Scroll List */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4">
            {cartItems.length === 0 ? (
              <div className="py-16 text-center space-y-4">
                <span className="text-4xl block">🕯️</span>
                <p className="font-serif text-lg text-[#F8F7F4]">Your sanctuary bag is empty.</p>
                <p className="text-xs font-mono text-[#F8F7F4]/60">
                  Select a hand-poured formulation or explore The Head Lights Edit.
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  className="mt-3 px-5 py-2.5 bg-[#D4AF37] text-[#0B0B0E] font-mono text-xs uppercase font-bold tracking-wider"
                >
                  Explore Studio Shelf →
                </button>
              </div>
            ) : (
              cartItems.map((item) => (
                <div
                  key={item.id}
                  className="p-4 bg-[#141419] border border-white/10 space-y-3 relative group"
                >
                  <div className="flex justify-between items-start gap-3">
                    <div className="space-y-1">
                      <h3 className="font-serif text-sm font-semibold text-[#F8F7F4] leading-snug">
                        {item.title}
                      </h3>
                      <p className="text-[11px] font-mono text-[#D4AF37]">{item.variant}</p>
                      {item.scentNotes && (
                        <p className="text-[10px] font-mono text-[#F8F7F4]/60">
                          Notes: {item.scentNotes}
                        </p>
                      )}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemove(item.id)}
                      aria-label={`Remove ${item.title}`}
                      className="text-[#F8F7F4]/40 hover:text-[#C86446] text-xs transition-colors"
                    >
                      &times;
                    </button>
                  </div>

                  <div className="flex justify-between items-center pt-2 border-t border-white/5 text-xs font-mono">
                    {/* Quantity controls */}
                    <div className="flex items-center border border-[#D4AF37]/30 bg-[#0B0B0E]">
                      <button
                        type="button"
                        onClick={() => handleQtyChange(item.id, -1)}
                        className="px-2.5 py-1 text-[#F8F7F4] hover:bg-[#D4AF37]/20 transition-colors"
                        aria-label="Decrease quantity"
                      >
                        -
                      </button>
                      <span className="px-3 py-1 font-bold text-[#D4AF37]">{item.quantity}</span>
                      <button
                        type="button"
                        onClick={() => handleQtyChange(item.id, 1)}
                        className="px-2.5 py-1 text-[#F8F7F4] hover:bg-[#D4AF37]/20 transition-colors"
                        aria-label="Increase quantity"
                      >
                        +
                      </button>
                    </div>

                    <div className="text-right">
                      <span className="text-sm font-serif font-bold text-[#D4AF37]">
                        ${(item.price * item.quantity).toFixed(2)} USD
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* 4. Atelier Checkout Footer */}
          {cartItems.length > 0 && (
            <div className="p-5 border-t border-[#D4AF37]/20 bg-[#141419] space-y-4">
              <div className="space-y-1 text-xs font-mono">
                <div className="flex justify-between text-[#F8F7F4]/80">
                  <span>Subtotal</span>
                  <span className="text-sm font-bold text-[#F8F7F4]">
                    ${subtotal.toFixed(2)} USD
                  </span>
                </div>
                <div className="flex justify-between text-[#F8F7F4]/60 text-[11px]">
                  <span>Shipping & Taxes</span>
                  <span>Calculated at checkout</span>
                </div>
                <div className="flex justify-between text-[#34D399] text-[11px]">
                  <span>Atelier Guarantee</span>
                  <span>Same-day priority dispatch</span>
                </div>
              </div>

              <button
                type="button"
                onClick={handleDirectCheckout}
                disabled={isCheckingOut}
                className="w-full py-4 px-6 bg-[#D4AF37] hover:bg-[#c29e2f] active:bg-[#a98725] text-[#0B0B0E] font-bold text-xs uppercase tracking-widest transition-all shadow-xl disabled:opacity-50 flex items-center justify-center space-x-2 cursor-pointer"
              >
                {isCheckingOut ? (
                  <>
                    <span className="w-3.5 h-3.5 border-2 border-[#0B0B0E] border-t-transparent rounded-full animate-spin" />
                    <span>Connecting Atelier Gateway...</span>
                  </>
                ) : (
                  <span>Proceed to Sovereign Checkout →</span>
                )}
              </button>

              <div className="text-center font-mono text-[9px] text-[#F8F7F4]/50">
                🔒 Air-gapped tokenized payment via Shopify Storefront · 100% Carbon Neutral
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default SensoryCartDrawer;
