import { Command, Cpu, Layers, Search, Shield, Sparkles, Terminal, X } from 'lucide-react';
import type React from 'react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { triggerHaptic } from '../../lib/haptics';
import { cn } from '../../lib/utils';
import type { CartridgeId } from '../../types';

export interface CommandVisorModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectCartridge: (id: CartridgeId) => void;
  onExecuteRune?: (rune: string) => void;
}

type CommandCategory = 'Cartridges' | 'Knights' | 'Runes';

interface CommandCatalogItem {
  id: string;
  category: CommandCategory;
  label: string;
  subtitle: string;
  badge: string;
  keywords: string[];
  cartridgeId?: CartridgeId;
  rune?: string;
}

export const COMMAND_CATALOG: CommandCatalogItem[] = [
  // Cartridges (all 7 canonical CartridgeId entries)
  {
    id: 'cartridge-ecosystem-pwa',
    category: 'Cartridges',
    label: 'PWA Ecosystem // S26 Edge',
    subtitle: 'Mobile-first shell, Cartridge Vault & Guild Board',
    badge: 'PWA',
    keywords: ['ecosystem-pwa', 'pwa', 'mobile', 'shell', 'vault', 's26'],
    cartridgeId: 'ecosystem-pwa',
  },
  {
    id: 'cartridge-excalibur-ecc',
    category: 'Cartridges',
    label: 'Excalibur Command Center',
    subtitle: 'Digital Throne Room, Node Telemetry & Holographic Globe',
    badge: 'ECC',
    keywords: ['excalibur-ecc', 'excalibur', 'command', 'throne', 'telemetry'],
    cartridgeId: 'excalibur-ecc',
  },
  {
    id: 'cartridge-excalibur-s26-orb',
    category: 'Cartridges',
    label: 'S26 Orb Live (Vercel Edge)',
    subtitle: 'Embedded https://excalibur-s26-orb.vercel.app/ Vocal Orb & Local Mirror',
    badge: 'ORB',
    keywords: ['excalibur-s26-orb', 'orb', 'vercel', 's26', 'worldtree', 'vocal'],
    cartridgeId: 'excalibur-s26-orb',
  },
  {
    id: 'cartridge-kba-executive',
    category: 'Cartridges',
    label: 'KBA Executive',
    subtitle: 'Knowledge Base, Sovereign Governance & GraphRAG',
    badge: 'KBA',
    keywords: ['kba-executive', 'kba', 'governance', 'executive', 'graphrag'],
    cartridgeId: 'kba-executive',
  },
  {
    id: 'cartridge-digital-factory',
    category: 'Cartridges',
    label: 'Digital Factory',
    subtitle: 'Autonomous Build Pipelines & Artifact Foundry',
    badge: 'MFG',
    keywords: ['digital-factory', 'factory', 'build', 'pipeline', 'forge'],
    cartridgeId: 'digital-factory',
  },
  {
    id: 'cartridge-1vizion-rcrds',
    category: 'Cartridges',
    label: '1Vizion Records',
    subtitle: 'Creative Label Operations, Audio Vault & Releases',
    badge: '1VZ',
    keywords: ['1vizion-rcrds', '1vizion', 'records', 'audio', 'music'],
    cartridgeId: '1vizion-rcrds',
  },
  {
    id: 'cartridge-vps-bifrost-hub',
    category: 'Cartridges',
    label: 'VPS Bifrost Hub',
    subtitle: 'Sovereign Server Gateway, Tunneling & Mesh Control',
    badge: 'VPS',
    keywords: ['vps-bifrost-hub', 'vps', 'bifrost', 'gateway', 'mesh'],
    cartridgeId: 'vps-bifrost-hub',
  },
  {
    id: 'cartridge-sms-gateway',
    category: 'Cartridges',
    label: 'SMS Gateway',
    subtitle: 'Out-of-Band Dispatch, Alerts & Carrier Relay',
    badge: 'SMS',
    keywords: ['sms-gateway', 'sms', 'relay', 'alerts', 'comms'],
    cartridgeId: 'sms-gateway',
  },

  // Knights
  {
    id: 'knight-omega-helios',
    category: 'Knights',
    label: 'Omega_Helios',
    subtitle: 'Solar Architect & Runtime Systems Commander',
    badge: 'KNIGHT',
    keywords: ['omega_helios', 'helios', 'systems', 'runtime', 'knight'],
    rune: '//DISPATCH Omega_Helios',
  },
  {
    id: 'knight-omega-boris',
    category: 'Knights',
    label: 'Omega_Boris',
    subtitle: 'Sovereign Structural Architect & Mesh Topology Lead',
    badge: 'KNIGHT',
    keywords: ['omega_boris', 'boris', 'architecture', 'mesh', 'knight'],
    rune: '//DISPATCH Omega_Boris',
  },
  {
    id: 'knight-omega-codex',
    category: 'Knights',
    label: 'Omega_Codex',
    subtitle: 'Implementation Forge & Verification Specialist',
    badge: 'KNIGHT',
    keywords: ['omega_codex', 'codex', 'code', 'implementation', 'knight'],
    rune: '//DISPATCH Omega_Codex',
  },
  {
    id: 'knight-anya-omega',
    category: 'Knights',
    label: 'Anya_Omega',
    subtitle: 'Ingress/Egress Middleware & Symbolect Synthesizer',
    badge: 'KNIGHT',
    keywords: ['anya_omega', 'anya', 'ingress', 'egress', 'symbolect'],
    rune: '//DISPATCH Anya_Omega',
  },
  {
    id: 'knight-merlin-omega',
    category: 'Knights',
    label: 'Merlin_Omega',
    subtitle: 'Grand Council Strategist & Deep Reasoning Core',
    badge: 'KNIGHT',
    keywords: ['merlin_omega', 'merlin', 'reasoning', 'crucible', 'council'],
    rune: '//DISPATCH Merlin_Omega',
  },
  {
    id: 'knight-sir-sentinel',
    category: 'Knights',
    label: 'Sir_Sentinel',
    subtitle: 'Zero-Trust Security Perimeter & Audit Guardian',
    badge: 'KNIGHT',
    keywords: ['sir_sentinel', 'sentinel', 'security', 'audit', 'warp gate'],
    rune: '//DISPATCH Sir_Sentinel',
  },

  // Runes
  {
    id: 'rune-status',
    category: 'Runes',
    label: '//STATUS',
    subtitle: 'Inspect global fleet telemetry, RAM ceilings & active leases',
    badge: 'RUNE',
    keywords: ['//status', 'status', 'telemetry', 'health', 'diagnostics'],
    rune: '//STATUS',
  },
  {
    id: 'rune-forge',
    category: 'Runes',
    label: '//FORGE',
    subtitle: 'Invoke build pipeline and sovereign cartridge synthesis',
    badge: 'RUNE',
    keywords: ['//forge', 'forge', 'build', 'compile', 'create'],
    rune: '//FORGE',
  },
  {
    id: 'rune-scan',
    category: 'Runes',
    label: '//SCAN',
    subtitle: 'Run squire colony security, secret & drift sweep',
    badge: 'RUNE',
    keywords: ['//scan', 'scan', 'audit', 'security', 'inspect'],
    rune: '//SCAN',
  },
  {
    id: 'rune-heal',
    category: 'Runes',
    label: '//HEAL',
    subtitle: 'Trigger self-healing recovery and memory reclamation',
    badge: 'RUNE',
    keywords: ['//heal', 'heal', 'recover', 'repair', 'reclaim'],
    rune: '//HEAL',
  },
  {
    id: 'rune-plan',
    category: 'Runes',
    label: '//PLAN',
    subtitle: 'Open structured tactical planning under Merlin Omega',
    badge: 'RUNE',
    keywords: ['//plan', 'plan', 'strategy', 'roadmap', 'merlin'],
    rune: '//PLAN',
  },
  {
    id: 'rune-sync',
    category: 'Runes',
    label: '//SYNC',
    subtitle: 'Synchronize Bifrost hub state and edge cartridges',
    badge: 'RUNE',
    keywords: ['//sync', 'sync', 'bifrost', 'replicate', 'mesh'],
    rune: '//SYNC',
  },
];

const CATEGORY_ORDER: CommandCategory[] = ['Cartridges', 'Knights', 'Runes'];

export const CommandVisorModal: React.FC<CommandVisorModalProps> = ({
  isOpen,
  onClose,
  onSelectCartridge,
  onExecuteRune,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  const filteredItems = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return COMMAND_CATALOG;

    return COMMAND_CATALOG.filter((item) => {
      const haystack = [
        item.label,
        item.subtitle,
        item.category,
        item.badge,
        item.cartridgeId ?? '',
        item.rune ?? '',
        ...item.keywords,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(normalized);
    });
  }, [query]);

  // Reset state and focus search box whenever visor opens
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setActiveIndex(0);
      requestAnimationFrame(() => {
        inputRef.current?.focus();
      });
    }
  }, [isOpen]);

  // Keep activeIndex within bounds as filter results shrink/grow
  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  // Global Escape listener while modal is open
  useEffect(() => {
    if (!isOpen) return;

    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        triggerHaptic('tick');
        onClose();
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) {
    return null;
  }

  const executeItem = (item: CommandCatalogItem) => {
    triggerHaptic('tap');
    if (item.category === 'Cartridges' && item.cartridgeId) {
      onSelectCartridge(item.cartridgeId);
    } else if (item.rune) {
      onExecuteRune?.(item.rune);
    }
    onClose();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      triggerHaptic('tick');
      onClose();
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      if (filteredItems.length === 0) return;
      triggerHaptic('tick');
      setActiveIndex((prev) => (prev + 1) % filteredItems.length);
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      if (filteredItems.length === 0) return;
      triggerHaptic('tick');
      setActiveIndex((prev) => (prev - 1 + filteredItems.length) % filteredItems.length);
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const selected = filteredItems[activeIndex];
      if (selected) {
        executeItem(selected);
        return;
      }

      const raw = query.trim();
      if (raw.startsWith('//')) {
        triggerHaptic('tap');
        onExecuteRune?.(raw.toUpperCase());
        onClose();
      }
    }
  };

  const getCategoryIcon = (category: CommandCategory) => {
    switch (category) {
      case 'Cartridges':
        return <Layers className="w-3.5 h-3.5 text-[#D4AF37]" />;
      case 'Knights':
        return <Shield className="w-3.5 h-3.5 text-[#9D4EDD]" />;
      case 'Runes':
        return <Terminal className="w-3.5 h-3.5 text-[#00F0FF]" />;
    }
  };

  // Precompute flat index offsets for grouped rendering
  let runningIndex = 0;
  const grouped = CATEGORY_ORDER.map((category) => {
    const items = filteredItems
      .filter((item) => item.category === category)
      .map((item) => ({ item, flatIndex: runningIndex++ }));
    return { category, items };
  }).filter((group) => group.items.length > 0);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-[#050510]/80 backdrop-blur-md px-4 pt-16 sm:pt-24"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          triggerHaptic('tick');
          onClose();
        }
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sovereign Command Visor"
        onKeyDown={handleKeyDown}
        className={cn(
          'glass-panel-visor w-full max-w-2xl rounded-2xl overflow-hidden',
          'bg-[#050510]/94 border border-[#9D4EDD]/50 text-[#F1EFF4]',
          'shadow-[0_0_45px_rgba(75,0,130,0.5),inset_0_0_25px_rgba(157,78,221,0.08)]',
        )}
      >
        {/* Header Bar */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-[#9D4EDD]/30 bg-[#050510]/60">
          <div className="flex items-center gap-2.5">
            <span className="flex items-center justify-center w-7 h-7 rounded-lg bg-[#9D4EDD]/20 border border-[#9D4EDD]/50 text-[#D4AF37]">
              <Command className="w-4 h-4" />
            </span>
            <div>
              <h2
                className="text-sm font-semibold tracking-[0.14em] uppercase text-[#D4AF37]"
                style={{ fontFamily: 'var(--font-display, "Cinzel", serif)' }}
              >
                Sovereign Command Visor
              </h2>
              <p className="text-[10px] font-mono uppercase tracking-widest text-[#9E9AA7]">
                Runic Palette // Cmd+K · Ctrl+K · //
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              triggerHaptic('tick');
              onClose();
            }}
            aria-label="Close Sovereign Command Visor"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg border border-white/10 text-[#9E9AA7] hover:text-[#F1EFF4] hover:border-[#D4AF37]/50 hover:bg-white/5 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Search Input */}
        <div className="flex items-center gap-3 px-4 py-3 border-b border-white/10 bg-[#050510]/80">
          <Search className="w-4 h-4 text-[#D4AF37] shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Cartridges, Knights, or type //RUNE..."
            aria-label="Search Sovereign Command Visor"
            className="w-full bg-transparent text-sm font-mono text-[#F1EFF4] placeholder:text-[#9E9AA7]/60 focus:outline-none"
          />
          <kbd className="hidden sm:inline-flex items-center px-2 py-0.5 text-[10px] font-mono uppercase tracking-wider rounded border border-[#9D4EDD]/40 bg-[#9D4EDD]/10 text-[#D4AF37]">
            ESC
          </kbd>
        </div>

        {/* Results Listbox */}
        <div
          role="listbox"
          aria-label="Command Visor Results"
          className="max-h-[380px] overflow-y-auto p-2 space-y-3"
        >
          {grouped.length === 0 ? (
            <div className="py-10 px-4 text-center">
              <Sparkles className="w-6 h-6 text-[#9D4EDD]/70 mx-auto mb-2" />
              <p className="text-sm font-mono text-[#F1EFF4]/80">
                No matching cartridges, knights, or runes.
              </p>
              {query.trim().startsWith('//') && (
                <p className="mt-1 text-xs font-mono text-[#D4AF37]">
                  Press Enter to dispatch raw rune {query.trim().toUpperCase()}
                </p>
              )}
            </div>
          ) : (
            grouped.map(({ category, items }) => (
              <div key={category} className="space-y-1">
                <div className="flex items-center gap-2 px-2.5 py-1 text-[10px] font-mono uppercase tracking-[0.18em] text-[#9E9AA7]">
                  {getCategoryIcon(category)}
                  <span>{category}</span>
                </div>

                {items.map(({ item, flatIndex }) => {
                  const isSelected = flatIndex === activeIndex;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="option"
                      aria-selected={isSelected}
                      onMouseEnter={() => setActiveIndex(flatIndex)}
                      onClick={() => executeItem(item)}
                      className={cn(
                        'w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-left transition-all duration-150 cursor-pointer border',
                        isSelected
                          ? 'bg-[#D4AF37]/12 border-[#D4AF37]/60 text-[#F1EFF4] shadow-[0_0_18px_rgba(212,175,55,0.16)]'
                          : 'bg-transparent border-transparent text-[#F1EFF4]/85 hover:bg-white/5 hover:border-[#9D4EDD]/30',
                      )}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              'text-sm font-mono font-medium truncate',
                              isSelected ? 'text-[#D4AF37]' : 'text-[#F1EFF4]',
                            )}
                          >
                            {item.label}
                          </span>
                          {item.cartridgeId && (
                            <span className="text-[10px] font-mono text-[#9E9AA7] hidden sm:inline">
                              {item.cartridgeId}
                            </span>
                          )}
                        </div>
                        <p className="text-xs font-mono text-[#9E9AA7] truncate mt-0.5">
                          {item.subtitle}
                        </p>
                      </div>

                      <span
                        className={cn(
                          'shrink-0 px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wider border',
                          isSelected
                            ? 'border-[#D4AF37]/70 bg-[#D4AF37]/20 text-[#D4AF37]'
                            : 'border-[#9D4EDD]/35 bg-[#9D4EDD]/10 text-[#9E9AA7]',
                        )}
                      >
                        {item.badge}
                      </span>
                    </button>
                  );
                })}
              </div>
            ))
          )}
        </div>

        {/* Footer Telemetry Hint */}
        <div className="flex items-center justify-between px-4 py-2.5 border-t border-[#9D4EDD]/25 bg-[#050510]/80 text-[10px] font-mono text-[#9E9AA7]">
          <div className="flex items-center gap-3">
            <span>↑↓ Navigate</span>
            <span>↵ Execute</span>
            <span>ESC Close</span>
          </div>
          <div className="flex items-center gap-1.5 text-[#D4AF37]/90">
            <Cpu className="w-3 h-3" />
            <span>{filteredItems.length} READY</span>
          </div>
        </div>
      </div>
    </div>
  );
};

CommandVisorModal.displayName = 'CommandVisorModal';
