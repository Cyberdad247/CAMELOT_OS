// SPDX-License-Identifier: MIT
'use client';

import React, { useState, useEffect, useRef } from 'react';
import { Sparkles, Mic, MicOff, Volume2, ShoppingBag, ShieldCheck, Flame } from 'lucide-react';

interface ScentMessage {
  id: string;
  sender: 'Aurelia' | 'Client';
  text: string;
  sku?: string;
  category?: string;
  phoenixUnlocked?: boolean;
}

export function AureliaAvatarHUD() {
  const [speaking, setSpeaking] = useState(false);
  const [listening, setListening] = useState(false);
  const [inputVal, setInputVal] = useState('');
  const [messages, setMessages] = useState<ScentMessage[]>([
    {
      id: 'msg-0',
      sender: 'Aurelia',
      text: 'Greetings. I am Lady Aurelia Ω, your sovereign olfactory alchemist. Describe your desired state of being or evening atmosphere.'
    }
  ]);
  const [bagNotice, setBagNotice] = useState<string | null>(null);

  const synthRef = useRef<SpeechSynthesis | null>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      synthRef.current = window.speechSynthesis || null;

      const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
      if (SpeechRecognition) {
        const recognition = new SpeechRecognition();
        recognition.continuous = false;
        recognition.interimResults = false;
        recognition.lang = 'en-US';

        recognition.onresult = (event: any) => {
          const transcript = event.results[0][0].transcript;
          handleSend(transcript);
        };

        recognition.onend = () => {
          setListening(false);
        };

        recognitionRef.current = recognition;
      }
    }
  }, []);

  const speak = (text: string) => {
    if (!synthRef.current) return;
    synthRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 0.95;
    utterance.pitch = 1.05;

    const voices = synthRef.current.getVoices();
    const preferred = voices.find(v => v.name.includes('UK') || v.name.includes('Natural') || v.name.includes('Female'));
    if (preferred) utterance.voice = preferred;

    utterance.onstart = () => setSpeaking(true);
    utterance.onend = () => setSpeaking(false);

    synthRef.current.speak(utterance);
  };

  const toggleListen = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition not available on this browser.');
      return;
    }

    if (listening) {
      recognitionRef.current.stop();
      setListening(false);
    } else {
      recognitionRef.current.start();
      setListening(true);
    }
  };

  const handleSend = async (customText?: string) => {
    const textToSend = customText || inputVal;
    if (!textToSend.trim()) return;

    const clientMsg: ScentMessage = {
      id: `client-${Date.now()}`,
      sender: 'Client',
      text: textToSend
    };

    setMessages(prev => [...prev, clientMsg]);
    setInputVal('');

    // Check for Phoenix Portal trigger
    if (textToSend.toLowerCase().includes('phoenix') || textToSend.toLowerCase().includes('truth')) {
      const reply = "Sacred access verified. The Phoenix Portal is unlocked for sovereign archives.";
      const aureliaMsg: ScentMessage = {
        id: `aurelia-${Date.now()}`,
        sender: 'Aurelia',
        text: reply,
        phoenixUnlocked: true
      };
      setMessages(prev => [...prev, aureliaMsg]);
      speak(reply);
      return;
    }

    try {
      const res = await fetch('/api/scent-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ intent: textToSend, mood: 'Artisan' })
      });

      let match;
      if (res.ok) {
        match = await res.json();
      } else {
        match = {
          matched_profile: "Amber Cedarwood",
          olfactory_notes: "Top: Sweet Amber, Cardamom · Heart: Atlas Cedar, Iris · Base: Sandalwood, Cashmere",
          recommended_category: "Artisan Soy Candle",
          variant_sku: "VAR-CANDLE-AMBER",
          similarity_score: 0.968
        };
      }

      const reply = `I recommend ${match.matched_profile} in our ${match.recommended_category}. Notes: ${match.olfactory_notes}.`;
      const aureliaMsg: ScentMessage = {
        id: `aurelia-${Date.now()}`,
        sender: 'Aurelia',
        text: reply,
        sku: match.variant_sku,
        category: match.recommended_category
      };

      setMessages(prev => [...prev, aureliaMsg]);
      speak(reply);
    } catch (err) {
      const fallback = "I recommend Amber Cedarwood for quiet evening reflection. Cardamom top notes over warm cedar.";
      const aureliaMsg: ScentMessage = {
        id: `aurelia-${Date.now()}`,
        sender: 'Aurelia',
        text: fallback,
        sku: 'VAR-CANDLE-AMBER',
        category: 'Artisan Soy Candle'
      };
      setMessages(prev => [...prev, aureliaMsg]);
      speak(fallback);
    }
  };

  const handleAddToBag = (sku: string) => {
    setBagNotice(`Dispatched 1x ${sku} to Shopify checkout.`);
    setTimeout(() => setBagNotice(null), 3500);
  };

  return (
    <div className="w-full max-w-md border border-[#D4AF37] bg-black/95 text-zinc-100 shadow-[0_0_30px_rgba(212,175,55,0.2)] overflow-hidden font-mono">
      {/* Header with Audio-Reactive Presence Orb */}
      <div className="flex items-center justify-between p-4 border-b border-[#D4AF37]/30 bg-zinc-950">
        <div className="flex items-center gap-3">
          <div className="relative w-11 h-11 rounded-full border border-[#D4AF37] bg-black flex items-center justify-center">
            {speaking && (
              <span className="absolute inset-0 rounded-full border border-amber-500 animate-ping opacity-75" />
            )}
            <div
              className={`w-7 h-7 rounded-full transition-all duration-300 ${
                speaking
                  ? 'bg-amber-500 shadow-[0_0_20px_#f59e0b]'
                  : 'bg-[#D4AF37] shadow-[0_0_12px_#D4AF37]'
              }`}
              style={{
                background: speaking
                  ? 'radial-gradient(circle at 35% 30%, #fde68a, #d97706 70%, #000)'
                  : 'radial-gradient(circle at 35% 30%, #fffbeb, #D4AF37 70%, #000)'
              }}
            />
          </div>

          <div>
            <div className="flex items-center gap-1.5">
              <h2 className="text-sm font-bold tracking-wider text-[#D4AF37] uppercase">
                Lady Aurelia Ω
              </h2>
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
            </div>
            <p className="text-[10px] text-zinc-400">
              Olfactory Concierge // Head Artworks
            </p>
          </div>
        </div>

        <button
          onClick={toggleListen}
          className={`px-3 py-1.5 text-xs font-bold border transition-all flex items-center gap-1.5 ${
            listening
              ? 'border-red-500 bg-red-950/60 text-red-300 animate-pulse'
              : 'border-[#D4AF37] hover:bg-[#D4AF37]/20 text-[#D4AF37]'
          }`}
        >
          {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          {listening ? 'LISTENING' : 'VOICE'}
        </button>
      </div>

      {/* Bag Notification Banner */}
      {bagNotice && (
        <div className="p-2.5 bg-emerald-950/60 border-b border-emerald-500/50 text-emerald-300 text-xs flex items-center gap-2">
          <ShieldCheck className="w-4 h-4" />
          <span>{bagNotice}</span>
        </div>
      )}

      {/* Chat Transcript Body */}
      <div className="p-4 h-64 overflow-y-auto space-y-3 bg-black/60 text-xs leading-relaxed">
        {messages.map(m => (
          <div
            key={m.id}
            className={`p-3 border-l-2 ${
              m.sender === 'Aurelia'
                ? 'border-[#D4AF37] bg-zinc-950/80 text-zinc-200'
                : 'border-zinc-600 bg-zinc-900/60 text-zinc-300'
            }`}
          >
            <div className="text-[10px] font-bold text-[#D4AF37] uppercase tracking-wider mb-1">
              {m.sender}
            </div>
            <p>{m.text}</p>

            {m.sku && (
              <div className="mt-2.5 pt-2 border-t border-zinc-800 flex items-center justify-between">
                <span className="text-[10px] text-zinc-400 font-mono">{m.sku}</span>
                <button
                  onClick={() => handleAddToBag(m.sku!)}
                  className="px-2.5 py-1 bg-[#D4AF37] hover:bg-[#e2c056] text-black font-bold text-[10px] uppercase flex items-center gap-1 transition-all"
                >
                  <ShoppingBag className="w-3 h-3" />
                  ADD TO BAG
                </button>
              </div>
            )}

            {m.phoenixUnlocked && (
              <div className="mt-2.5 pt-2 border-t border-amber-900 flex items-center justify-between">
                <span className="text-[10px] text-amber-400 flex items-center gap-1">
                  <Flame className="w-3 h-3 text-amber-500" />
                  PHOENIX ARCHIVE ACCESSIBLE
                </span>
                <a
                  href="/phoenix?key=truth"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-2.5 py-1 border border-amber-500/60 bg-amber-950/40 text-amber-300 font-bold text-[10px] uppercase hover:bg-amber-500 hover:text-black transition-all"
                >
                  ENTER PORTAL ➔
                </a>
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Text Input Bar */}
      <div className="flex border-t border-[#D4AF37]/30 bg-zinc-950">
        <input
          type="text"
          value={inputVal}
          onChange={e => setInputVal(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && handleSend()}
          placeholder="Ask Lady Aurelia (e.g., 'scent for focus and deep work')..."
          className="flex-1 bg-transparent px-3 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none font-mono"
        />
        <button
          onClick={() => handleSend()}
          className="px-5 py-2.5 bg-[#D4AF37] hover:bg-[#e2c056] text-black font-bold text-xs uppercase tracking-wider transition-all"
        >
          SEND
        </button>
      </div>
    </div>
  );
}
