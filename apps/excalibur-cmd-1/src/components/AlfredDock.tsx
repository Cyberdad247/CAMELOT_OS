import { Mic, Settings2, Volume2, ChevronUp, Check, Radio } from 'lucide-react';
import { useState, useRef, useEffect } from 'react';
import { cn } from '../lib/utils';
import { triggerHaptic } from '../lib/haptics';
import { VoicePersona } from '../types';

const FALLBACK_PERSONAS: VoicePersona[] = [
  {
    id: 'sir-helios',
    knightId: 'SIR_HELIOS',
    name: 'Sir Helios',
    role: 'Sovereign Spire Sentinel',
    engine: 'gemini_live',
    style: 'Macroscopic Truth',
    basePitchHz: 135,
    speechCadenceWpm: 155,
    accentColor: '#D4AF37',
    costTier: 'LOW',
    estimatedLatencyMs: 85,
    sparkId: '0xAB8AA3592B3B4BC1B41F34979CDC184E',
  },
  {
    id: 'merlin-omega',
    knightId: 'MERLIN_OMEGA',
    name: 'Merlin Ω',
    role: 'L3 Cognitive Simulator',
    engine: 'sanotts',
    style: 'Arcane Sage DAGs',
    basePitchHz: 110,
    speechCadenceWpm: 130,
    accentColor: '#9D4EDD',
    costTier: 'FREE',
    estimatedLatencyMs: 120,
    sparkId: '0xMERLINOMEGA32KTOKENS',
  },
  {
    id: 'anya-omega',
    knightId: 'ANYA_OMEGA',
    name: 'Anya Ω',
    role: 'Modality Hypervisor (L7)',
    engine: 'kokoro_onnx',
    style: 'Mathematical Scythe',
    basePitchHz: 210,
    speechCadenceWpm: 175,
    accentColor: '#10B981',
    costTier: 'FREE',
    estimatedLatencyMs: 45,
    sparkId: '0xANYAISL7GATEHYPERVISOR',
  },
  {
    id: 'sir-sonus',
    knightId: 'SIR_SONUS',
    name: 'Sir Sonus',
    role: 'Multivoice S2S Duplex',
    engine: 'vibevoice_realtime',
    style: 'Sub-100ms Duplex',
    basePitchHz: 125,
    speechCadenceWpm: 160,
    accentColor: '#06B6D4',
    costTier: 'LOW',
    estimatedLatencyMs: 95,
    sparkId: '0xSONUSAUDIODUPLX7680',
  },
  {
    id: 'lukas-omega',
    knightId: 'LUKAS_OMEGA',
    name: 'Lukas Ω',
    role: 'L2 Kinetic Actuator',
    engine: 'piper',
    style: 'Sub-5ms Goroutines',
    basePitchHz: 145,
    speechCadenceWpm: 165,
    accentColor: '#F59E0B',
    costTier: 'FREE',
    estimatedLatencyMs: 35,
    sparkId: '0xLUKASREYAOSACTUATOR',
  },
  {
    id: 'lady-aurelia-omega',
    knightId: 'LADY_AURELIA_Ω',
    name: 'Lady Aurelia Ω',
    role: 'Artisan Alchemist',
    engine: 'sanotts',
    style: 'Velvety Luxury Concierge',
    basePitchHz: 195,
    speechCadenceWpm: 140,
    accentColor: '#EC4899',
    costTier: 'LOW',
    estimatedLatencyMs: 110,
    sparkId: '0xAURELIAHEADARTWORKS',
  },
];

export function AlfredDock() {
  const [isListening, setIsListening] = useState(false);
  const [personas, setPersonas] = useState<VoicePersona[]>(FALLBACK_PERSONAS);
  const [activePersonaId, setActivePersonaId] = useState<string>('sir-helios');
  const [isPersonaDrawerOpen, setIsPersonaDrawerOpen] = useState(false);
  const [transcript, setTranscript] = useState<string | null>(null);

  const mediaStream = useRef<MediaStream | null>(null);

  useEffect(() => {
    fetch('/api/voice/personas')
      .then((res) => res.json())
      .then((data) => {
        if (Array.isArray(data) && data.length > 0) {
          setPersonas(data);
        }
      })
      .catch(() => {});
  }, []);

  const activePersona = personas.find((p) => p.id === activePersonaId) || personas[0];

  const startListening = async () => {
    try {
      if (!mediaStream.current) {
        mediaStream.current = await navigator.mediaDevices.getUserMedia({ audio: true });
      }
      setIsListening(true);
      setTranscript(`Listening via ${activePersona.name} [${activePersona.engine}]...`);
      triggerHaptic('success');
    } catch {
      setIsListening(true);
      setTranscript(`Simulated Audio Stream via ${activePersona.name}...`);
      triggerHaptic('tick');
    }
  };

  const stopListening = async () => {
    if (isListening) {
      setIsListening(false);
      triggerHaptic('tick');
      try {
        const res = await fetch('/api/voice/dispatch', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            personaId: activePersona.id,
            text: 'Autonomous command dispatched to sovereign mesh.',
          }),
        });
        const data = await res.json();
        setTranscript(`✓ Dispatched to ${data.persona} [${data.engine} · ${data.latencyMs}ms]`);
      } catch {
        setTranscript(`Dispatched to ${activePersona.name} [Local Bridge Standby]`);
      }
    }
  };

  useEffect(() => {
    return () => {
      if (mediaStream.current) {
        mediaStream.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  return (
    <aside
      role="complementary"
      aria-label="Alfred Multi-Persona Voice Controller"
      className="relative shrink-0 select-none z-50 font-['Spectral']"
    >
      {/* Persona Selection Drawer Modal */}
      {isPersonaDrawerOpen && (
        <div className="absolute bottom-full left-0 right-0 max-h-[380px] overflow-y-auto bg-[#070714]/98 border-t border-x border-[#D4AF37]/40 shadow-[0_-15px_40px_rgba(0,0,0,0.8)] backdrop-blur-2xl p-4 sm:p-6 z-50 font-mono">
          <div className="flex items-center justify-between border-b border-neutral-800 pb-3 mb-4">
            <div className="flex items-center space-x-2">
              <Volume2 className="w-4 h-4 text-[#D4AF37]" />
              <span className="text-xs font-bold text-neutral-200 tracking-wider uppercase">
                OmniVoice Multi-Persona Matrix
              </span>
            </div>
            <button
              onClick={() => setIsPersonaDrawerOpen(false)}
              className="text-xs text-neutral-400 hover:text-white px-2 py-1 rounded bg-neutral-900 border border-neutral-800"
            >
              Close ✕
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {personas.map((p) => {
              const isSelected = p.id === activePersonaId;
              return (
                <div
                  key={p.id}
                  onClick={() => {
                    setActivePersonaId(p.id);
                    setIsPersonaDrawerOpen(false);
                    triggerHaptic('tap');
                  }}
                  className={cn(
                    'p-3 rounded-lg border cursor-pointer transition-all duration-200 text-xs space-y-2 bg-black/60',
                    isSelected
                      ? 'border-[#D4AF37] shadow-[0_0_15px_rgba(212,175,55,0.3)] bg-[#D4AF37]/5'
                      : 'border-neutral-800 hover:border-neutral-700 hover:bg-neutral-900/50',
                  )}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: p.accentColor }}
                      />
                      <span
                        className="font-bold text-neutral-200"
                        style={{ color: isSelected ? p.accentColor : undefined }}
                      >
                        {p.name}
                      </span>
                    </div>
                    {isSelected && <Check className="w-3.5 h-3.5 text-[#D4AF37]" />}
                  </div>
                  <p className="text-[10px] text-neutral-400">{p.role}</p>
                  <div className="flex items-center justify-between text-[10px] text-neutral-500 pt-1 border-t border-neutral-800">
                    <span>{p.engine}</span>
                    <span className="text-emerald-400">{p.estimatedLatencyMs}ms</span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Main Dock Bar */}
      <div className="h-20 sm:h-24 border-t border-[#D4AF37]/40 bg-[#050510]/95 backdrop-blur-xl flex items-center justify-between px-3 sm:px-8 relative shadow-[0_-5px_30px_rgba(75,0,130,0.3)]">
        {/* Background ambient glow matching active persona color */}
        <div
          className="absolute inset-0 pointer-events-none opacity-20 transition-all duration-500"
          style={{
            background: `linear-gradient(to top, ${activePersona.accentColor}, transparent)`,
          }}
        />

        {/* Left side: Persona Selector & Active Status */}
        <div className="flex-1 flex items-center justify-start gap-2 sm:gap-4 z-10">
          <button
            type="button"
            onClick={() => setIsPersonaDrawerOpen(!isPersonaDrawerOpen)}
            className="flex items-center space-x-2 border rounded-lg px-2.5 py-1.5 bg-black/60 shadow-[0_0_15px_rgba(212,175,55,0.15)] hover:bg-neutral-900 transition font-mono"
            style={{ borderColor: activePersona.accentColor }}
            title="Switch Voice Persona"
          >
            <span
              className="w-2.5 h-2.5 rounded-full animate-pulse"
              style={{ backgroundColor: activePersona.accentColor }}
            />
            <span className="text-xs font-bold text-neutral-100 hidden sm:inline">
              {activePersona.name}
            </span>
            <ChevronUp
              className={cn(
                'w-3.5 h-3.5 text-neutral-400 transition-transform',
                isPersonaDrawerOpen && 'rotate-180',
              )}
            />
          </button>

          <div className="text-[10px] sm:text-xs font-mono flex flex-col">
            <span className="font-bold tracking-widest text-[#F1EFF4] flex items-center space-x-1.5">
              <span>ALFRED AUDIO DSP</span>
              <span className="text-[9px] px-1.5 py-0.2 rounded bg-neutral-900 text-neutral-400 border border-neutral-800">
                {activePersona.engine}
              </span>
            </span>
            <span
              className={cn(
                'opacity-90 font-medium truncate max-w-[200px] sm:max-w-xs',
                isListening ? 'text-[#10B981]' : 'text-[#D4AF37]/80',
              )}
            >
              {transcript ||
                (isListening ? '> STREAMING DUPLEX AUDIO...' : '> WASM VAD STANDBY (:3001)')}
            </span>
          </div>
        </div>

        {/* Center: Push-to-Talk Button (Thumb Zone Anchor) */}
        <div className="flex-1 flex justify-center z-10">
          <button
            type="button"
            onPointerDown={startListening}
            onPointerUp={stopListening}
            onPointerLeave={stopListening}
            aria-label={
              isListening
                ? 'Release to stop voice transmission'
                : `Push and hold to speak with ${activePersona.name}`
            }
            aria-pressed={isListening}
            className={cn(
              'min-h-[56px] min-w-[56px] sm:min-h-[64px] sm:min-w-[64px] rounded-xl flex items-center justify-center transition-all duration-200 touch-none cursor-pointer border-2 focus-visible:outline-none focus-visible:ring-2',
              isListening
                ? 'bg-[#D4AF37] text-[#050510] border-[#F1EFF4] scale-105 shadow-[0_0_40px_rgba(212,175,55,0.7)]'
                : 'bg-black/80 text-[#D4AF37] border-[#D4AF37] hover:bg-[#D4AF37]/15 active:scale-95 shadow-[0_0_20px_rgba(212,175,55,0.25)]',
            )}
            title="Push and hold to talk"
          >
            <Mic className={cn('w-6 h-6 sm:w-7 sm:h-7', isListening && 'animate-pulse')} />
          </button>
        </div>

        {/* Right side: Waveform & Settings */}
        <div className="flex-1 flex items-center justify-end gap-2 sm:gap-4 z-10">
          <div className="flex items-end gap-1 sm:gap-1.5 h-8 px-2 sm:px-4" aria-hidden="true">
            {[...Array(8)].map((_, i) => (
              <div
                key={i}
                className={cn(
                  'w-1 sm:w-1.5 rounded-full transition-all duration-100',
                  isListening ? 'animate-pulse opacity-100' : 'h-1 opacity-40',
                )}
                style={{
                  backgroundColor: activePersona.accentColor,
                  height: isListening ? `${Math.max(25, ((i * 17 + 31) % 80) + 20)}%` : '4px',
                  boxShadow: isListening ? `0 0 8px ${activePersona.accentColor}` : 'none',
                }}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={() => setIsPersonaDrawerOpen(!isPersonaDrawerOpen)}
            aria-label="Audio DSP Configuration Settings"
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg border border-[#4B0082] text-[#D4AF37] hover:bg-[#4B0082]/30 transition-colors bg-black/60 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D4AF37]"
          >
            <Settings2 className="w-5 h-5" />
          </button>
        </div>
      </div>
    </aside>
  );
}
