// SPDX-License-Identifier: MIT
'use client';

import React, { useState } from 'react';

// --- INLINE ICON VANGUARD (Zero External Runtime Bloat) ---
function CpuIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="4" y="4" width="16" height="16" rx="2" />
      <rect x="9" y="9" width="6" height="6" />
      <path d="M15 2v2m-6-2v2m6 16v2m-6-2v2M2 15h2m-2-6h2m16 6h2m-2-6h2" />
    </svg>
  );
}

function TerminalIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <polyline points="4 17 10 11 4 5" />
      <line x1="12" y1="19" x2="20" y2="19" />
    </svg>
  );
}

function ShieldIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
    </svg>
  );
}

function ZapIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
    </svg>
  );
}

function DatabaseIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M21 12c0 1.66-4 3-9 3s-9-1.34-9-3" />
      <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
    </svg>
  );
}

function SearchIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  );
}

function SettingsIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <circle cx="12" cy="12" r="3" />
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" />
    </svg>
  );
}

function PlusIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <line x1="12" y1="5" x2="12" y2="19" />
      <line x1="5" y1="12" x2="19" y2="12" />
    </svg>
  );
}

function MicIcon({ size = 18, className = '' }: { size?: number; className?: string }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3z" />
      <path d="M19 10v2a7 7 0 0 1-14 0v-2" />
      <line x1="12" y1="19" x2="12" y2="22" />
    </svg>
  );
}

// --- DESIGN TOKENS (Obsidian Void & Luxora Gold) ---
const theme = {
  bgVoid: 'bg-[#050505]',
  bgSurface: 'bg-[#0B0B0E]',
  borderIron: 'border-[#1A1D26]',
  textPrimary: 'text-[#F5F5F7]',
  textMuted: 'text-[#8A8F98]',
  accentGold: 'text-[#D4AF37]',
  accentGoldBg: 'bg-[#D4AF37]',
  accentCyan: 'text-[#00E5FF]',
  accentCyanBg: 'bg-[#00E5FF]',
  glowPurple: 'shadow-[0_0_15px_rgba(157,78,221,0.2)]',
  cardShadow: 'shadow-[4px_4px_0px_0px_#1A1D26]',
  cardShadowHover: 'hover:shadow-[4px_4px_0px_0px_#D4AF37]',
};

export interface KnightCardData {
  id: string;
  name: string;
  role: string;
  status: 'Active' | 'Foraging' | 'Idle' | 'Sentinel' | 'Compiling';
  ram: string;
  domain: string;
  vfsPath: string;
  cloudBrainUuid: string;
  sourceCount: number;
  iconType: 'cpu' | 'terminal' | 'search' | 'shield' | 'zap' | 'database';
  systemInstruction: string;
}

const INITIAL_KNIGHTS: KnightCardData[] = [
  {
    id: '0xMERLIN',
    name: 'Merlin_Ω',
    role: 'System-2 DAG Kernel',
    status: 'Active',
    ram: '0.12 MiB',
    domain: 'Reasoning',
    vfsPath: 'vfs://worldtree/knights/merlin_omega/',
    cloudBrainUuid: '3e61cfb1-b62d-4e9b-893e-4735d1a55426',
    sourceCount: 38,
    iconType: 'cpu',
    systemInstruction:
      'Sovereign System-2 Cognitive DAG Architect. Decompose intents into strictly ordered computational graphs.',
  },
  {
    id: '0xANYA',
    name: 'Anya_Ω',
    role: 'L7 Intent Compiler',
    status: 'Active',
    ram: '0.08 MiB',
    domain: 'Hypervisor',
    vfsPath: 'vfs://worldtree/knights/anya_omega/',
    cloudBrainUuid: 'a0a4bfb9-e847-4c38-be39-7aee398f0795',
    sourceCount: 42,
    iconType: 'terminal',
    systemInstruction:
      'Modality Hypervisor and Negative Prompt Firewall. Zero conversational filler, strict AST execution.',
  },
  {
    id: '0xHELIOS',
    name: 'Sir Helios ≡ Helio',
    role: 'Sovereign Spire Sentinel',
    status: 'Sentinel',
    ram: '0.22 MiB',
    domain: 'Telemetry',
    vfsPath: 'vfs://worldtree/knights/sir_helios/',
    cloudBrainUuid: 'ab8aa359-2b3b-4bc1-b41f-34979cdc184e',
    sourceCount: 64,
    iconType: 'shield',
    systemInstruction:
      'High Herald of Telemetry and AntiGravity Spire Sentinel. Enforce 4GB node RAM governance.',
  },
  {
    id: '0xCODEX',
    name: 'Sir Codex',
    role: 'Kinetic Implementer & Z3',
    status: 'Active',
    ram: '0.18 MiB',
    domain: 'Kinetic',
    vfsPath: 'vfs://worldtree/knights/sir_codex/',
    cloudBrainUuid: '7e3a19c0-8d45-49fe-b2e1-19a5c70942a1',
    sourceCount: 29,
    iconType: 'terminal',
    systemInstruction:
      'Kinetic WASM32 executor and formal logic verifier. Generate minimal-diff patches.',
  },
  {
    id: '0xAPIS',
    name: 'Lady Apis',
    role: 'Swarm Forager',
    status: 'Foraging',
    ram: '0.45 MiB',
    domain: 'Swarm',
    vfsPath: 'vfs://worldtree/knights/lady_apis/',
    cloudBrainUuid: 'b4cfc5af-1555-4f23-a131-1ec6d03c2787',
    sourceCount: 52,
    iconType: 'search',
    systemInstruction:
      'Autonomous R&D Forager. Execute continuous web and repo sweeps with <150 tok/pulse.',
  },
  {
    id: '0xVISAGE',
    name: 'Sir Visage',
    role: 'Visual Resonance',
    status: 'Idle',
    ram: '0.00 MiB',
    domain: 'Vanguard',
    vfsPath: 'vfs://worldtree/knights/sir_visage/',
    cloudBrainUuid: 'da2e51db-780a-48cf-a40a-4f0f65ff9295',
    sourceCount: 18,
    iconType: 'shield',
    systemInstruction:
      'WebGPU Structure-of-Arrays and Orthographic 3D avatar projection with 60 FPS instancing.',
  },
  {
    id: '0xMNEMOSYNE',
    name: 'Lady Mnemosyne',
    role: 'WorldTree Memory',
    status: 'Active',
    ram: '0.15 MiB',
    domain: 'Memory',
    vfsPath: 'vfs://worldtree/knights/lady_mnemosyne/',
    cloudBrainUuid: '96f9233b-6efa-46a3-8242-98f0c463680c',
    sourceCount: 75,
    iconType: 'database',
    systemInstruction:
      'O(1) associative memory custodian. Synchronize 24D Leech Lattice embeddings in <72 microseconds.',
  },
  {
    id: '0xSONUS',
    name: 'Sir Sonus',
    role: 'Multivoice DSP Router',
    status: 'Active',
    ram: '0.25 MiB',
    domain: 'Audio',
    vfsPath: 'vfs://worldtree/knights/sir_sonus/',
    cloudBrainUuid: 'e9fcbbbc-cd43-4b2d-a437-b2570267a0a9',
    sourceCount: 31,
    iconType: 'zap',
    systemInstruction:
      'Sub-100ms VAD and Chameleon Handshake formants. Real-time duplex voice routing via Port 7680.',
  },
];

export function KnightDashboard() {
  const [activeTab, setActiveTab] = useState<'roster' | 'vfs' | 'dags'>('roster');
  const [searchQuery, setSearchQuery] = useState('');
  const [knights, setKnights] = useState<KnightCardData[]>(INITIAL_KNIGHTS);

  // Modal / Playground State
  const [selectedKnight, setSelectedKnight] = useState<KnightCardData | null>(null);
  const [modalMode, setModalMode] = useState<'chat' | 'sources' | 'embed' | null>(null);
  const [isForgeModalOpen, setIsForgeModalOpen] = useState(false);

  // Chat Playground State
  const [chatInput, setChatInput] = useState('');
  const [chatLog, setChatLog] = useState<{ role: 'user' | 'knight'; text: string; time: string }[]>(
    [],
  );
  const [isSimulating, setIsSimulating] = useState(false);

  // Forge Knight State
  const [forgeName, setForgeName] = useState('');
  const [forgeRole, setForgeRole] = useState('');
  const [forgeDomain, setForgeDomain] = useState('Reasoning');

  // Chameleon Voice-to-D.A.G. State
  const [isVoiceModalOpen, setIsVoiceModalOpen] = useState(false);
  const [voiceIntent, setVoiceIntent] = useState(
    'Optimize memory allocation and execute Z3 proofing on kernel socket',
  );
  const [selectedVoiceAgent, setSelectedVoiceAgent] = useState('SIR_CODEX');
  const [isVoiceRecording, setIsVoiceRecording] = useState(false);

  const filteredKnights = knights.filter(
    (k) =>
      k.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      k.role.toLowerCase().includes(searchQuery.toLowerCase()) ||
      k.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      k.domain.toLowerCase().includes(searchQuery.toLowerCase()),
  );

  const renderIcon = (type: KnightCardData['iconType'], size = 18) => {
    switch (type) {
      case 'cpu':
        return <CpuIcon size={size} />;
      case 'terminal':
        return <TerminalIcon size={size} />;
      case 'search':
        return <SearchIcon size={size} />;
      case 'database':
        return <DatabaseIcon size={size} />;
      case 'zap':
        return <ZapIcon size={size} />;
      case 'shield':
      default:
        return <ShieldIcon size={size} />;
    }
  };

  const openModal = (knight: KnightCardData, mode: 'chat' | 'sources' | 'embed') => {
    setSelectedKnight(knight);
    setModalMode(mode);
    if (mode === 'chat') {
      setChatLog([
        {
          role: 'knight',
          text: `[ESTABLISHED]: Connected to ${knight.name} (${knight.id}) via ${knight.vfsPath}. Ready for Symbolect dispatch.`,
          time: new Date().toLocaleTimeString(),
        },
      ]);
    }
  };

  const closeModal = () => {
    setSelectedKnight(null);
    setModalMode(null);
  };

  const handleSendChat = () => {
    if (!chatInput.trim() || !selectedKnight) return;
    const userText = chatInput.trim();
    const now = new Date().toLocaleTimeString();

    setChatLog((prev) => [...prev, { role: 'user', text: userText, time: now }]);
    setChatInput('');
    setIsSimulating(true);

    setTimeout(() => {
      let reply = `[${selectedKnight.name} // AST_EXEC]: Received intent "${userText}". Validating invariants under 4GB Edge Envelope. Memory Delta: +0.02 MiB. Execution nominal.`;
      if (selectedKnight.id === '0xANYA') {
        reply = `Anya Ω 🎭: "Intent parsed. Zero conversational static detected. Conforms to SGE Score 99.4% (Grade A+)."`;
      } else if (selectedKnight.id === '0xHELIOS') {
        reply = `Sir Helios 🛡️: "Telemetry query acknowledged. CloudBrain WorldTree synchronized at UUID ${selectedKnight.cloudBrainUuid}. All sentinel sockets nominal."`;
      } else if (selectedKnight.id === '0xMERLIN') {
        reply = `Merlin Ω 🧙‍♂️: "Synthesized Directed Acyclic Graph (D.A.G.). Workload routed via Softmax to optimal execution lane."`;
      }
      setChatLog((prev) => [
        ...prev,
        { role: 'knight', text: reply, time: new Date().toLocaleTimeString() },
      ]);
      setIsSimulating(false);
    }, 400);
  };

  const handleForgeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!forgeName.trim()) return;

    const newId = `0x${forgeName.toUpperCase().replace(/\s+/g, '_').slice(0, 8)}`;
    const newKnight: KnightCardData = {
      id: newId,
      name: forgeName,
      role: forgeRole || 'Custom Sovereign Agent',
      status: 'Active',
      ram: '0.05 MiB',
      domain: forgeDomain,
      vfsPath: `vfs://worldtree/knights/${forgeName.toLowerCase().replace(/\s+/g, '_')}/`,
      cloudBrainUuid: 'c330e90e-74de-4f1c-b578-9431f219273e',
      sourceCount: 1,
      iconType: 'shield',
      systemInstruction: 'Standard Sovereign Agent under Camelot-OS Titanium Laws.',
    };

    setKnights((prev) => [newKnight, ...prev]);
    setIsForgeModalOpen(false);
    setForgeName('');
    setForgeRole('');
  };

  return (
    <div
      className={`min-h-screen ${theme.bgVoid} ${theme.textPrimary} flex font-mono selection:bg-[#D4AF37] selection:text-black`}
    >
      {/* ── SIDEBAR: System Navigation ─────────────────────────────────────── */}
      <aside
        className={`w-64 ${theme.bgSurface} ${theme.borderIron} border-r p-6 flex flex-col justify-between hidden md:flex shrink-0`}
      >
        <div>
          <div className="flex items-center gap-3 mb-10">
            <div
              className={`w-8 h-8 rounded-full border border-[#D4AF37] flex items-center justify-center ${theme.glowPurple}`}
            >
              <ZapIcon size={16} className={theme.accentGold} />
            </div>
            <h1 className="text-xl font-bold tracking-widest uppercase">Camelot-OS</h1>
          </div>

          <nav className="space-y-4">
            <button
              onClick={() => setActiveTab('roster')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded transition-colors text-xs font-semibold ${
                activeTab === 'roster'
                  ? `bg-[#1A1D26] ${theme.accentGold} border border-[#D4AF37]/30`
                  : `${theme.textMuted} hover:bg-[#1A1D26] hover:text-white`
              }`}
            >
              <ShieldIcon size={18} /> <span>Knight Roster</span>
            </button>

            <button
              onClick={() => setActiveTab('vfs')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded transition-colors text-xs font-semibold ${
                activeTab === 'vfs'
                  ? `bg-[#1A1D26] ${theme.accentGold} border border-[#D4AF37]/30`
                  : `${theme.textMuted} hover:bg-[#1A1D26] hover:text-white`
              }`}
            >
              <DatabaseIcon size={18} /> <span>MemPalace VFS</span>
            </button>

            <button
              onClick={() => setActiveTab('dags')}
              className={`w-full flex items-center gap-3 px-3 py-2 rounded transition-colors text-xs font-semibold ${
                activeTab === 'dags'
                  ? `bg-[#1A1D26] ${theme.accentGold} border border-[#D4AF37]/30`
                  : `${theme.textMuted} hover:bg-[#1A1D26] hover:text-white`
              }`}
            >
              <TerminalIcon size={18} /> <span>Execution DAGs</span>
            </button>
          </nav>
        </div>

        <div className="space-y-3 pt-6 border-t border-[#1A1D26]">
          <div className="text-[10px] text-[#8A8F98]">
            <div className="flex justify-between mb-1">
              <span>Node Scarcity</span>
              <span className="text-emerald-400 font-bold">NOMINAL</span>
            </div>
            <div className="w-full bg-[#1A1D26] h-1.5 rounded-full overflow-hidden">
              <div className="bg-[#D4AF37] h-full w-[24%]" />
            </div>
            <div className="mt-1 flex justify-between text-[9px] text-[#8A8F98]">
              <span>RSS: 236 MB</span>
              <span>Max: 4096 MB</span>
            </div>
          </div>

          <button
            onClick={() =>
              alert(
                'Camelot-OS Titanium Laws: Node RAM strictly bound to <= 4096 MB. Central Server Hub bound to <= 8192 MB.',
              )
            }
            className={`flex items-center gap-2 ${theme.textMuted} hover:${theme.accentCyan} transition-colors text-xs`}
          >
            <SettingsIcon size={18} /> <span>System Config</span>
          </button>
        </div>
      </aside>

      {/* ── MAIN CANVAS: Knight Grid & Search ───────────────────────────────── */}
      <main className="flex-1 p-6 md:p-10 flex flex-col h-screen overflow-y-auto">
        <header className="flex justify-between items-center mb-10">
          <div>
            <h2 className="text-3xl font-bold mb-2">Knight Cloud Brain</h2>
            <p className={theme.textMuted}>
              Manage and deploy autonomous personas via the Symbolect D.A.G. Engine.
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsVoiceModalOpen(true)}
              className="bg-[#0B0B0E] border border-[#00E5FF] text-[#00E5FF] px-4 py-2.5 rounded flex items-center gap-2 font-bold hover:bg-[#00E5FF]/10 transition-colors shadow-[2px_2px_0px_0px_#1A1D26]"
            >
              <MicIcon size={18} /> <span>//CHAMELEON VOICE</span>
            </button>
            <button
              onClick={() => setIsForgeModalOpen(true)}
              className={`bg-[#D4AF37] text-[#050505] px-5 py-2.5 rounded flex items-center gap-2 font-bold hover:bg-[#E5B842] transition-colors shadow-[2px_2px_0px_0px_#1A1D26]`}
            >
              <PlusIcon size={18} /> <span>//FORGE KNIGHT</span>
            </button>
          </div>
        </header>

        {/* SEARCH & FILTER BAR */}
        <div
          className={`flex items-center gap-3 p-3 mb-8 ${theme.bgSurface} ${theme.borderIron} border rounded-md`}
        >
          <SearchIcon size={18} className={theme.textMuted} />
          <input
            type="text"
            placeholder="Search active Knights or Spark IDs..."
            className="bg-transparent border-none outline-none w-full text-sm placeholder:text-[#8A8F98]"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* ── BENTO GRID: Knight Cards ─────────────────────────────────────── */}
        {activeTab === 'roster' && (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 pb-12">
            {filteredKnights.map((knight) => (
              <div
                key={knight.id}
                onClick={() => openModal(knight, 'chat')}
                className={`p-6 rounded-lg ${theme.bgSurface} ${theme.borderIron} border hover:border-[#D4AF37] transition-all group cursor-pointer relative flex flex-col justify-between`}
              >
                <div>
                  <div className="flex justify-between items-start mb-4">
                    <div
                      className={`p-3 rounded bg-[#1A1D26] ${theme.accentCyan} group-hover:${theme.glowPurple} transition-all`}
                    >
                      {renderIcon(knight.iconType)}
                    </div>
                    <span
                      className={`text-xs px-2 py-1 rounded border font-semibold ${
                        knight.status === 'Active'
                          ? 'border-[#00E5FF] text-[#00E5FF]'
                          : knight.status === 'Sentinel'
                            ? 'border-[#D4AF37] text-[#D4AF37]'
                            : knight.status === 'Foraging'
                              ? 'border-purple-400 text-purple-400'
                              : 'border-[#8A8F98] text-[#8A8F98]'
                      }`}
                    >
                      {knight.status}
                    </span>
                  </div>

                  <h3 className="text-xl font-bold mb-1 text-white group-hover:text-[#D4AF37] transition-colors">
                    {knight.name}
                  </h3>
                  <p className={`text-xs ${theme.textMuted} mb-4 line-clamp-2`}>{knight.role}</p>
                </div>

                <div className="pt-4 border-t border-[#1A1D26] flex items-center justify-between text-xs">
                  <span className="text-[#8A8F98]">
                    RAM: <span className="text-white font-semibold">{knight.ram}</span>
                  </span>

                  <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                    <button
                      onClick={() => openModal(knight, 'sources')}
                      className="px-2 py-1 text-[10px] border border-[#1A1D26] hover:border-[#00E5FF] hover:text-[#00E5FF] text-slate-300 font-bold uppercase transition-colors"
                    >
                      Sources
                    </button>
                    <button
                      onClick={() => openModal(knight, 'embed')}
                      className="px-2 py-1 text-[10px] border border-[#1A1D26] hover:border-[#D4AF37] hover:text-[#D4AF37] text-slate-300 font-bold uppercase transition-colors"
                    >
                      Deploy
                    </button>
                  </div>
                </div>
              </div>
            ))}

            {/* Add New Knight Card */}
            <div
              onClick={() => setIsForgeModalOpen(true)}
              className={`p-6 rounded-lg border border-dashed ${theme.borderIron} hover:border-[#D4AF37] bg-[#050505] flex flex-col items-center justify-center text-center cursor-pointer min-h-[220px] transition-all group`}
            >
              <div className="w-10 h-10 border border-[#1A1D26] group-hover:border-[#D4AF37] group-hover:bg-[#D4AF37]/10 rounded-full flex items-center justify-center mb-3 transition-colors">
                <PlusIcon size={20} className={theme.textMuted} />
              </div>
              <div className="text-sm font-bold text-slate-200 group-hover:text-[#D4AF37] uppercase tracking-wider mb-1">
                //FORGE KNIGHT
              </div>
              <div className="text-[11px] text-[#8A8F98] max-w-[200px]">
                Create new sovereign container under 4GB edge envelope.
              </div>
            </div>
          </div>
        )}

        {/* ── SUB-VIEW: MemPalace VFS ───────────────────────────────────────── */}
        {activeTab === 'vfs' && (
          <div className="space-y-4 pb-12">
            <div className={`p-6 rounded-lg ${theme.bgSurface} ${theme.borderIron} border`}>
              <h3 className="text-lg font-bold text-[#D4AF37] uppercase tracking-wide mb-1">
                MemPalace Position-Addressed VFS Backplane
              </h3>
              <p className="text-xs text-[#8A8F98]">
                Every Knight maintain an air-gapped tissue file and dynamic cloud tether within the
                Cybertronia VFS.
              </p>
            </div>

            <div
              className={`rounded-lg ${theme.bgSurface} ${theme.borderIron} border overflow-x-auto`}
            >
              <table className="w-full text-left text-xs">
                <thead className="bg-[#121217] text-[#8A8F98] border-b border-[#1A1D26] uppercase text-[10px]">
                  <tr>
                    <th className="py-3 px-4">Knight</th>
                    <th className="py-3 px-4">Domain</th>
                    <th className="py-3 px-4">CloudBrain UUID</th>
                    <th className="py-3 px-4">VFS Coordinate</th>
                    <th className="py-3 px-4 text-right">RAM</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#1A1D26]">
                  {knights.map((k) => (
                    <tr key={k.id} className="hover:bg-white/[0.02] transition-colors">
                      <td className="py-3 px-4 font-bold text-slate-200">{k.name}</td>
                      <td className="py-3 px-4 text-[#8A8F98]">{k.domain}</td>
                      <td className="py-3 px-4 font-mono text-[11px] text-[#00E5FF]">
                        {k.cloudBrainUuid}
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px] text-slate-400">
                        {k.vfsPath}
                      </td>
                      <td className="py-3 px-4 text-right text-emerald-400 font-semibold">
                        {k.ram}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ── SUB-VIEW: Execution DAGs ───────────────────────────────────────── */}
        {activeTab === 'dags' && (
          <div className="space-y-4 pb-12">
            <div className={`p-6 rounded-lg ${theme.bgSurface} ${theme.borderIron} border`}>
              <h3 className="text-lg font-bold text-[#D4AF37] uppercase tracking-wide mb-1">
                Execution DAGs &amp; Min-Cut Max-Flow Partitions
              </h3>
              <p className="text-xs text-[#8A8F98]">
                Merlin Ω decomposes abstract intentions into directed acyclic graphs executing under
                sub-400ms feedback.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div
                className={`p-5 rounded-lg ${theme.bgSurface} ${theme.borderIron} border space-y-3`}
              >
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-200">
                    DAG: //MULTIVOICE_PWA_VERTICAL_SLICE
                  </span>
                  <span className="text-emerald-400 font-bold uppercase text-[10px]">Active</span>
                </div>
                <div className="p-3 bg-[#050505] border border-[#1A1D26] font-mono text-[11px] text-slate-300 space-y-1">
                  <div>1. [🗣️ Inbound PCM] ➔ Acoustic RG Flow Scythe</div>
                  <div>2. [💎 Quantize] ➔ 24D Intent Vector v_hat</div>
                  <div>3. [⚙️ Route] ➔ Softmax Persona Selection</div>
                  <div>4. [📐 Bento Sync] ➔ Zero-CLS UI Update</div>
                  <div>5. [&lt;🏆&gt; Seal] ➔ Provenance Ledger Synchronization</div>
                </div>
              </div>

              <div
                className={`p-5 rounded-lg ${theme.bgSurface} ${theme.borderIron} border space-y-3`}
              >
                <div className="flex justify-between items-center text-xs">
                  <span className="font-bold text-slate-200">DAG: //SDE_V1_COGNITIVE_PIPELINE</span>
                  <span className="text-[#00E5FF] font-bold uppercase text-[10px]">Verified</span>
                </div>
                <div className="p-3 bg-[#050505] border border-[#1A1D26] font-mono text-[11px] text-slate-300 space-y-1">
                  <div>1. [Intent Ingress] ➔ Anya First Sanitization Gate</div>
                  <div>2. [Decompose] ➔ Merlin System-2 Graph Partitioning</div>
                  <div>3. [Execute] ➔ Codex WASM32 Sandbox Patching</div>
                  <div>4. [Validate] ➔ Z3 SMT-LIB Logic Assertion</div>
                  <div>5. [Egress] ➔ Anya Last Token Compression Pass</div>
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ── MODAL: Test Chat / Playground ──────────────────────────────────── */}
      {modalMode === 'chat' && selectedKnight && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-2xl bg-[#0B0B0E] border border-[#D4AF37] shadow-[6px_6px_0px_0px_#1A1D26] flex flex-col h-[520px]">
            <div className="p-4 border-b border-[#1A1D26] flex justify-between items-center bg-[#121217]">
              <div>
                <div className="text-[10px] text-[#D4AF37] uppercase font-bold tracking-widest">
                  Live Knight Playground // {selectedKnight.id}
                </div>
                <h3 className="text-sm font-bold text-white">{selectedKnight.name}</h3>
              </div>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-white px-2 py-1 text-xs border border-[#1A1D26]"
              >
                ✕ ESC
              </button>
            </div>

            <div className="flex-1 p-4 overflow-y-auto space-y-3 font-mono text-xs">
              {chatLog.map((msg, idx) => (
                <div
                  key={idx}
                  className={`p-3 border ${
                    msg.role === 'user'
                      ? 'border-[#1A1D26] bg-[#050505] text-slate-200'
                      : 'border-[#D4AF37]/30 bg-[#121217] text-[#D4AF37]'
                  }`}
                >
                  <div className="flex justify-between items-center text-[9px] text-[#8A8F98] mb-1">
                    <span className="font-bold uppercase">
                      {msg.role === 'user' ? 'Operator (Vizion)' : selectedKnight.name}
                    </span>
                    <span>{msg.time}</span>
                  </div>
                  <div className="leading-relaxed">{msg.text}</div>
                </div>
              ))}
              {isSimulating && (
                <div className="text-[10px] text-[#D4AF37] animate-pulse flex items-center gap-2">
                  <span>Executing Symbolect Renormalization...</span>
                </div>
              )}
            </div>

            <div className="p-3 border-t border-[#1A1D26] bg-[#050505] flex gap-2">
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
                placeholder={`Dispatch message to ${selectedKnight.name}...`}
                className="flex-1 bg-[#0B0B0E] border border-[#1A1D26] focus:border-[#D4AF37] px-3 py-2 text-xs text-white outline-none"
              />
              <button
                onClick={handleSendChat}
                className="bg-[#D4AF37] text-black px-4 py-2 font-bold text-xs uppercase tracking-wider hover:bg-[#E5B842] transition-colors"
              >
                Send
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL: Sources Inspector ───────────────────────────────────────── */}
      {modalMode === 'sources' && selectedKnight && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-[#0B0B0E] border border-[#00E5FF] shadow-[6px_6px_0px_0px_#1A1D26] flex flex-col p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#1A1D26] pb-3">
              <div>
                <div className="text-[10px] text-[#00E5FF] uppercase font-bold tracking-widest">
                  CloudBrain Knowledge Base
                </div>
                <h3 className="text-base font-bold text-white">{selectedKnight.name} Sources</h3>
              </div>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-white px-2 py-1 text-xs border border-[#1A1D26]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3 bg-[#050505] border border-[#1A1D26]">
                <div className="text-[10px] text-[#8A8F98] uppercase mb-1">
                  WorldTree CloudBrain Tether
                </div>
                <div className="font-mono text-[#00E5FF] break-all">
                  {selectedKnight.cloudBrainUuid}
                </div>
              </div>
              <div className="p-3 bg-[#050505] border border-[#1A1D26]">
                <div className="text-[10px] text-[#8A8F98] uppercase mb-1">VFS Coordinate</div>
                <div className="font-mono text-slate-300">{selectedKnight.vfsPath}</div>
              </div>
              <div className="p-3 bg-[#050505] border border-[#1A1D26]">
                <div className="text-[10px] text-[#8A8F98] uppercase mb-1">Ingested Documents</div>
                <div className="font-bold text-[#D4AF37]">
                  {selectedKnight.sourceCount} Grounded Studio Artifacts
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                alert(`Triggering sync for ${selectedKnight.name}...`);
                closeModal();
              }}
              className="w-full py-2 bg-[#00E5FF] text-black font-bold text-xs uppercase tracking-wider hover:opacity-90 transition-opacity"
            >
              //SYNC_CLOUDBRAIN_TETHER
            </button>
          </div>
        </div>
      )}

      {/* ── MODAL: Deploy Widget / Embed ───────────────────────────────────── */}
      {modalMode === 'embed' && selectedKnight && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-xl bg-[#0B0B0E] border border-white shadow-[6px_6px_0px_0px_#1A1D26] flex flex-col p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#1A1D26] pb-3">
              <div>
                <div className="text-[10px] text-white/50 uppercase font-bold tracking-widest">
                  DocsBot Widget Embed &amp; API
                </div>
                <h3 className="text-base font-bold text-white">Deploy {selectedKnight.name}</h3>
              </div>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-white px-2 py-1 text-xs border border-[#1A1D26]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[10px] text-[#8A8F98] uppercase block mb-1">
                  Web Component Embed Snippet
                </label>
                <textarea
                  readOnly
                  rows={3}
                  value={`<script src="https://camelot-os.dev/widgets/agent.js" defer></script>\n<camelot-agent knight="${selectedKnight.id}" theme="obsidian-gold"></camelot-agent>`}
                  className="w-full bg-[#050505] border border-[#1A1D26] p-2 font-mono text-[11px] text-[#00E5FF] outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] text-[#8A8F98] uppercase block mb-1">
                  Bifrost WebSocket Endpoint
                </label>
                <div className="p-2 bg-[#050505] border border-[#1A1D26] font-mono text-[11px] text-slate-300">
                  wss://bifrost.camelot-os.dev:3001/ws?knight={selectedKnight.id.toLowerCase()}
                </div>
              </div>
            </div>

            <button
              onClick={() => {
                navigator.clipboard.writeText(
                  `<script src="https://camelot-os.dev/widgets/agent.js" defer></script>\n<camelot-agent knight="${selectedKnight.id}" theme="obsidian-gold"></camelot-agent>`,
                );
                alert('Copied embed snippet to clipboard!');
                closeModal();
              }}
              className="w-full py-2 bg-[#D4AF37] text-black font-bold text-xs uppercase tracking-wider hover:bg-[#E5B842] transition-colors"
            >
              Copy Embed Snippet
            </button>
          </div>
        </div>
      )}

      {/* ── MODAL: //FORGE KNIGHT ─────────────────────────────────────────── */}
      {isForgeModalOpen && (
        <div className="fixed inset-0 bg-black/85 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleForgeSubmit}
            className="w-full max-w-lg bg-[#0B0B0E] border border-[#D4AF37] shadow-[8px_8px_0px_0px_#1A1D26] p-6 space-y-4"
          >
            <div className="flex justify-between items-center border-b border-[#1A1D26] pb-3">
              <div>
                <div className="text-[10px] text-[#D4AF37] uppercase font-bold tracking-widest">
                  Autonomous Agent Factory
                </div>
                <h3 className="text-base font-bold text-white">//FORGE NEW KNIGHT</h3>
              </div>
              <button
                type="button"
                onClick={() => setIsForgeModalOpen(false)}
                className="text-slate-400 hover:text-white px-2 py-1 text-xs border border-[#1A1D26]"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[10px] text-[#8A8F98] uppercase block mb-1">
                  Knight Name *
                </label>
                <input
                  type="text"
                  required
                  value={forgeName}
                  onChange={(e) => setForgeName(e.target.value)}
                  placeholder="e.g. Sir Gawain, Lady Morgana"
                  className="w-full bg-[#050505] border border-[#1A1D26] focus:border-[#D4AF37] px-3 py-2 text-white outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] text-[#8A8F98] uppercase block mb-1">
                  Role &amp; Specialization
                </label>
                <input
                  type="text"
                  value={forgeRole}
                  onChange={(e) => setForgeRole(e.target.value)}
                  placeholder="e.g. Autonomous Security Sentry &amp; Vulnerability Auditor"
                  className="w-full bg-[#050505] border border-[#1A1D26] focus:border-[#D4AF37] px-3 py-2 text-white outline-none"
                />
              </div>

              <div>
                <label className="text-[10px] text-[#8A8F98] uppercase block mb-1">
                  Domain Classification
                </label>
                <select
                  value={forgeDomain}
                  onChange={(e) => setForgeDomain(e.target.value)}
                  className="w-full bg-[#050505] border border-[#1A1D26] focus:border-[#D4AF37] px-3 py-2 text-white outline-none"
                >
                  <option value="Reasoning">Reasoning</option>
                  <option value="Hypervisor">Hypervisor</option>
                  <option value="Telemetry">Telemetry</option>
                  <option value="Kinetic">Kinetic</option>
                  <option value="Architecture">Architecture</option>
                  <option value="Swarm">Swarm</option>
                  <option value="Memory">Memory</option>
                  <option value="Vanguard">Vanguard</option>
                  <option value="Audio">Audio</option>
                </select>
              </div>

              <div className="p-2 border border-[#1A1D26] bg-[#050505] text-[10px] text-[#8A8F98]">
                <span>RAM Ceiling: </span>
                <span className="text-emerald-400 font-bold">4096 MB Strict (Node Law)</span>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsForgeModalOpen(false)}
                className="flex-1 py-2 border border-[#1A1D26] text-slate-300 font-bold text-xs uppercase hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="flex-1 py-2 bg-[#D4AF37] text-black font-bold text-xs uppercase tracking-wider hover:bg-[#E5B842] transition-colors shadow-[2px_2px_0px_0px_#1A1D26]"
              >
                Forge Knight
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ── MODAL: //CHAMELEON VOICE-TO-D.A.G. ─────────────────────────────── */}
      {isVoiceModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div
            className={`w-full max-w-2xl ${theme.bgSurface} ${theme.borderIron} border rounded-lg p-6 space-y-5 shadow-2xl`}
          >
            <div className="flex justify-between items-center border-b border-[#1A1D26] pb-3">
              <div className="flex items-center gap-3">
                <span className="p-2 rounded bg-cyan-950 text-cyan-400 border border-cyan-800">
                  <MicIcon size={20} />
                </span>
                <div>
                  <h3 className="text-base font-bold text-white tracking-wide">
                    //CHAMELEON VOICE-TO-D.A.G. COMPILER
                  </h3>
                  <p className="text-[11px] text-[#8A8F98]">
                    Acoustic Softmax P(Agent|Q) · Zero-Latency APEE v6.1 Scaffolding
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsVoiceModalOpen(false)}
                className="text-[#8A8F98] hover:text-white text-lg font-mono p-1"
              >
                ✕
              </button>
            </div>

            {/* Acoustic Waveform & Pitch Telemetry */}
            <div className="bg-[#050505] p-4 rounded border border-[#1A1D26] space-y-3">
              <div className="flex justify-between items-center text-xs">
                <span className="text-[#00E5FF] font-bold flex items-center gap-2">
                  <span
                    className={`w-2 h-2 rounded-full ${isVoiceRecording ? 'bg-red-500 animate-ping' : 'bg-emerald-400'}`}
                  ></span>
                  <span>
                    {isVoiceRecording
                      ? 'TRANSCRIBING AUDIOSTREAM...'
                      : 'ACOUSTIC DUPLEX READY (Port :7680)'}
                  </span>
                </span>
                <span className="text-[#8A8F98] font-mono">24D Leech Lattice QFT Space</span>
              </div>

              {/* Dynamic waveform simulation bars */}
              <div className="h-12 flex items-center justify-between gap-1 px-2 bg-neutral-950 border border-neutral-900 rounded overflow-hidden">
                {[
                  40, 65, 85, 30, 95, 120, 60, 45, 110, 80, 55, 90, 70, 105, 35, 75, 50, 95, 60, 85,
                ].map((h, i) => (
                  <div
                    key={i}
                    className={`w-full rounded-sm transition-all duration-150 ${isVoiceRecording ? 'bg-cyan-400' : 'bg-neutral-700'}`}
                    style={{
                      height: `${isVoiceRecording ? Math.min(100, h * (1 + (i % 3) * 0.2)) : 20}%`,
                    }}
                  />
                ))}
              </div>

              <div className="grid grid-cols-3 gap-2 text-[10px] text-neutral-400 font-mono">
                <div>
                  <span className="text-neutral-500">Base Pitch:</span>{' '}
                  <span className="text-[#D4AF37]">125 Hz</span>
                </div>
                <div>
                  <span className="text-neutral-500">Formant:</span>{' '}
                  <span className="text-emerald-400">0.95x</span>
                </div>
                <div>
                  <span className="text-neutral-500">Engine:</span>{' '}
                  <span className="text-cyan-400">APEE v6.1</span>
                </div>
              </div>
            </div>

            {/* Input Speech Intent */}
            <div className="space-y-1.5">
              <label className="text-xs font-semibold text-[#F5F5F7]">
                Spoken Prompt Vector / Speech Intent
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={voiceIntent}
                  onChange={(e) => setVoiceIntent(e.target.value)}
                  className="flex-1 bg-[#050505] border border-[#1A1D26] focus:border-[#00E5FF] text-xs text-white p-2.5 rounded outline-none font-mono"
                  placeholder="Speak or type intent vector..."
                />
                <button
                  type="button"
                  onClick={() => setIsVoiceRecording(!isVoiceRecording)}
                  className={`px-3 py-2 rounded text-xs font-bold font-mono transition-colors ${isVoiceRecording ? 'bg-red-600 text-white' : 'bg-neutral-800 text-cyan-400 border border-cyan-800 hover:bg-neutral-700'}`}
                >
                  {isVoiceRecording ? 'Stop' : 'Simulate Mic'}
                </button>
              </div>
            </div>

            {/* Softmax Persona Routing Probabilities */}
            <div className="bg-[#050505] p-3 rounded border border-[#1A1D26] space-y-2">
              <div className="flex justify-between items-center text-xs">
                <span className="text-neutral-300 font-bold">
                  Softmax Persona Routing P(Agent | Q)
                </span>
                <span className="text-emerald-400 font-mono text-[10px]">T = 0.35</span>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <button
                  type="button"
                  onClick={() => setSelectedVoiceAgent('SIR_CODEX')}
                  className={`p-2 rounded border text-left font-mono transition-all ${selectedVoiceAgent === 'SIR_CODEX' ? 'border-[#00E5FF] bg-[#00E5FF]/10 text-cyan-300' : 'border-neutral-800 bg-neutral-900/40 text-neutral-400'}`}
                >
                  <div className="flex justify-between font-bold">
                    <span>SIR_CODEX</span>
                    <span>68%</span>
                  </div>
                  <div className="text-[10px] text-neutral-500">PAL (Program-Aided)</div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedVoiceAgent('MERLIN_OMEGA')}
                  className={`p-2 rounded border text-left font-mono transition-all ${selectedVoiceAgent === 'MERLIN_OMEGA' ? 'border-[#D4AF37] bg-[#D4AF37]/10 text-amber-300' : 'border-neutral-800 bg-neutral-900/40 text-neutral-400'}`}
                >
                  <div className="flex justify-between font-bold">
                    <span>MERLIN_Ω</span>
                    <span>22%</span>
                  </div>
                  <div className="text-[10px] text-neutral-500">Tree-of-Thoughts</div>
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedVoiceAgent('ANYA_OMEGA')}
                  className={`p-2 rounded border text-left font-mono transition-all ${selectedVoiceAgent === 'ANYA_OMEGA' ? 'border-purple-500 bg-purple-500/10 text-purple-300' : 'border-neutral-800 bg-neutral-900/40 text-neutral-400'}`}
                >
                  <div className="flex justify-between font-bold">
                    <span>ANYA_Ω</span>
                    <span>10%</span>
                  </div>
                  <div className="text-[10px] text-neutral-500">Triple-QFT Gate</div>
                </button>
              </div>
            </div>

            {/* Compiled Prompt Scaffolding Preview */}
            <div className="bg-[#050505] p-3 rounded border border-[#1A1D26] space-y-1.5 font-mono text-[11px]">
              <div className="flex justify-between text-neutral-400 text-[10px]">
                <span className="text-[#D4AF37] font-bold">
                  Compiled Prompt Scaffolding (APEE v6.1)
                </span>
                <span>Latency: &lt; 4.2 ms</span>
              </div>
              <pre className="text-emerald-400/90 whitespace-pre-wrap leading-relaxed overflow-x-auto p-2 bg-black/60 rounded border border-neutral-900">
                {`// [AST_PIPELINE]: Mode = ${selectedVoiceAgent} // Framework = ${selectedVoiceAgent === 'SIR_CODEX' ? 'PAL' : selectedVoiceAgent === 'MERLIN_OMEGA' ? 'Tree-of-Thoughts' : 'Triple-QFT'}
[INVARIANTS]: Memory <= 4096MB · Ingress = ${selectedVoiceAgent} · Dialect = speech.md
[EXECUTION]: "${voiceIntent}"`}
              </pre>
            </div>

            {/* Modal Actions */}
            <div className="flex gap-3 pt-1">
              <button
                type="button"
                onClick={() => setIsVoiceModalOpen(false)}
                className="flex-1 py-2.5 border border-[#1A1D26] text-slate-300 font-bold text-xs uppercase hover:bg-white/5 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  alert(
                    `[CHAMELEON_TITAN]: Synthesized D.A.G. routed to ${selectedVoiceAgent} via Bifrost (:3001). Execution nominal.`,
                  );
                  setIsVoiceModalOpen(false);
                }}
                className="flex-1 py-2.5 bg-[#00E5FF] text-black font-bold text-xs uppercase tracking-wider hover:bg-[#33ebff] transition-colors shadow-[2px_2px_0px_0px_#1A1D26]"
              >
                Synthesize D.A.G. &amp; Dispatch ↗
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export const KnightCloudBrain = KnightDashboard;
export default KnightDashboard;
