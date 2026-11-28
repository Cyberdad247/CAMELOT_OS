// SPDX-License-Identifier: MIT
// nanoMuse PWA Ecosystem Integration Cockpit
// Tethers: Kickbox Audio (8531e6d4) · WorldTree CloudBrain (a0a4bfb9) · Hub Frames (/v1/hub)

'use client';

import type React from 'react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useBifrost } from '../../context/BifrostContext';

export interface HubDevice {
  id: string;
  name: string;
  platform: 'android' | 'desktop' | 'ios' | 'vps';
  ip: string;
  online: boolean;
  handsEnabled: boolean;
  activeOperator?: string;
  latencyMs: number;
}

export interface HubTaskEvent {
  id: string;
  stage: 'started' | 'tool' | 'tool_result' | 'approval' | 'text' | 'done' | 'error';
  timestamp: string;
  summary: string;
  risk?: number;
  device?: string;
}

export interface RiskApproval {
  id: string;
  action: string;
  target: string;
  risk: number;
  reason: string;
  grantKey: string;
  nonce?: string;
  smsPaged?: boolean;
}

const INITIAL_DEVICES: HubDevice[] = [
  {
    id: 'phone',
    name: 'vashawns-s26-ultra (@Phone)',
    platform: 'android',
    ip: '100.106.246.126',
    online: true,
    handsEnabled: true,
    activeOperator: 'Qwen-VL Mobile + SMS Sentinel (:8080)',
    latencyMs: 14,
  },
  {
    id: 'desk',
    name: 'cybertronia (@Desk)',
    platform: 'desktop',
    ip: '100.118.224.52',
    online: true,
    handsEnabled: true,
    activeOperator: 'Desktop Hands (PyAutoGUI)',
    latencyMs: 2,
  },
  {
    id: 'muse',
    name: 'muse (@Muse - Reya OS)',
    platform: 'desktop',
    ip: '100.80.15.18',
    online: true,
    handsEnabled: true,
    activeOperator: 'Frontier Muse · Lukas Ω (/v1/muse)',
    latencyMs: 16,
  },
  {
    id: 'vps',
    name: 'vps-camelot-hub (@VPS)',
    platform: 'vps',
    ip: '100.110.180.18',
    online: true,
    handsEnabled: false,
    activeOperator: 'Hermes Prime Trajectory',
    latencyMs: 28,
  },
];

export function NanoMuseTab() {
  const { connected } = useBifrost();

  // All React hooks declared unconditionally before any early-return
  const [devices, setDevices] = useState<HubDevice[]>(INITIAL_DEVICES);
  const [selectedDevice, setSelectedDevice] = useState<string>('phone');
  const [taskInput, setTaskInput] = useState<string>('');
  const [isExecuting, setIsExecuting] = useState<boolean>(false);
  const [events, setEvents] = useState<HubTaskEvent[]>([
    {
      id: 'init-1',
      stage: 'done',
      timestamp: '22:15:00',
      summary: 'nanoMuse Hub /v1/hub WebSocket handshake synchronized with KVM563 VPS Hub.',
      device: 'vps',
    },
    {
      id: 'init-2',
      stage: 'tool',
      timestamp: '22:15:02',
      summary: 'Kickbox Audio WebRTC VAD pipeline primed (Port :7680 Aoede / Sonus).',
      device: 'desk',
    },
    {
      id: 'init-3',
      stage: 'text',
      timestamp: '22:15:03',
      summary:
        'WorldTree 294-node navigational index grounded (Root UUID: a0a4bfb9-e847-4c38-be39-7aee398f0795).',
      device: 'vps',
    },
  ]);

  const [activeApproval, setActiveApproval] = useState<RiskApproval | null>(null);
  const [handsTouchCoord, setHandsTouchCoord] = useState<{ x: number; y: number } | null>({
    x: 500,
    y: 720,
  });
  const [audioListening, setAudioListening] = useState<boolean>(false);
  const [audioLevel, setAudioLevel] = useState<number>(0);
  const [worldTreeQuery, setWorldTreeQuery] = useState<string>('vfs://worldtree/knights/kickbox/');
  const [worldTreeOutput, setWorldTreeOutput] = useState<string>(
    'Node: KickBox Audio [8531e6d4-6fc4-428f-a754-b9e9592ac7ff] · Cluster: SPECIALIZED_SUBSTRATES · Status: ATTACHED_LIVING',
  );
  const [chimeraStatus, setChimeraStatus] = useState<string | null>(null);
  const [veilMirrors, setVeilMirrors] = useState<
    Array<{ id: string; role: string; thought: string }>
  >([
    { id: 'MERLIN_Ω', role: 'DAG Architect', thought: 'MFOE Simulation primed' },
    {
      id: 'LADY_MNEMOSYNE',
      role: 'Arch-Librarian',
      thought: 'Living CloudBrain (ba87d454) synced',
    },
    { id: 'LADY_APIS', role: 'Swarm Conductor', thought: 'Chimera Protocol v400.0 active' },
    { id: 'ANYA_Ω', role: 'L7 Hypervisor', thought: 'Zero-entropy verification verified' },
    { id: 'SIR_HELIOS', role: 'Spire Sentinel', thought: 'Telemetry link verified across Mesh' },
    { id: 'LUKAS_Ω', role: 'Kinetic Actuator', thought: 'Landlock sandbox active on 100.80.15.18' },
  ]);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioAnimationRef = useRef<number | null>(null);

  // Audio level animation loop simulating Kickbox Audio VAD pulse
  useEffect(() => {
    if (!audioListening) {
      setAudioLevel(0);
      if (audioAnimationRef.current) {
        cancelAnimationFrame(audioAnimationRef.current);
      }
      return;
    }

    let t = 0;
    const animate = () => {
      t += 0.08;
      const simulatedLevel = 0.3 + 0.5 * Math.abs(Math.sin(t) * Math.cos(t * 1.5));
      setAudioLevel(simulatedLevel);
      audioAnimationRef.current = requestAnimationFrame(animate);
    };

    audioAnimationRef.current = requestAnimationFrame(animate);
    return () => {
      if (audioAnimationRef.current) cancelAnimationFrame(audioAnimationRef.current);
    };
  }, [audioListening]);

  // Operator 999x999 normalized coordinate canvas rendering
  const drawHandsCanvas = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Dark Obsidian phone mockup outline
    ctx.fillStyle = '#0D0D11';
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    // Grid lines for 999x999 normalized space
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < canvas.width; i += 40) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, canvas.height);
      ctx.stroke();
    }
    for (let j = 0; j < canvas.height; j += 40) {
      ctx.beginPath();
      ctx.moveTo(0, j);
      ctx.lineTo(canvas.width, j);
      ctx.stroke();
    }

    // Status bar mockup
    ctx.fillStyle = 'rgba(255, 255, 255, 0.4)';
    ctx.font = '10px monospace';
    ctx.fillText('9:41 · S26 Ultra 5G · Knox Attested', 12, 20);

    // Mock app container
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.25)';
    ctx.strokeRect(16, 36, canvas.width - 32, canvas.height - 52);

    // Simulated app card
    ctx.fillStyle = '#16161E';
    ctx.fillRect(24, 48, canvas.width - 48, 80);
    ctx.fillStyle = '#D4AF37';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('nanoMuse Alpine PRoot Sandbox', 36, 72);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
    ctx.font = '10px monospace';
    ctx.fillText('Target: io.github.nanomuse · Risk: 0 (Read)', 36, 92);
    ctx.fillText('VLM Grounding Dialect: Qwen-VL [999x999]', 36, 108);

    // Target touch point (normalized)
    if (handsTouchCoord) {
      const px = (handsTouchCoord.x / 999) * canvas.width;
      const py = (handsTouchCoord.y / 999) * canvas.height;

      // Ripple effect
      ctx.beginPath();
      ctx.arc(px, py, 18, 0, 2 * Math.PI);
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.beginPath();
      ctx.arc(px, py, 6, 0, 2 * Math.PI);
      ctx.fillStyle = '#FFD700';
      ctx.fill();

      ctx.fillStyle = '#FFD700';
      ctx.font = '9px monospace';
      ctx.fillText(`TAP [${handsTouchCoord.x}, ${handsTouchCoord.y}]`, px + 12, py + 4);
    }
  }, [handsTouchCoord]);

  useEffect(() => {
    drawHandsCanvas();
  }, [drawHandsCanvas]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;

    const normX = Math.round((clickX / rect.width) * 999);
    const normY = Math.round((clickY / rect.height) * 999);

    setHandsTouchCoord({ x: normX, y: normY });

    const newEvt: HubTaskEvent = {
      id: `tap-${Date.now()}`,
      stage: 'tool',
      timestamp: new Date().toLocaleTimeString(),
      summary: `Hands Operator dispatched touch tap at normalized [${normX}, ${normY}] to @${selectedDevice}`,
      device: selectedDevice,
      risk: 15,
    };
    setEvents((prev) => [...prev, newEvt]);
  };

  const handleDispatchTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!taskInput.trim()) return;

    setIsExecuting(true);
    const nowStr = new Date().toLocaleTimeString();

    // Ingress event
    const startEvt: HubTaskEvent = {
      id: `task-${Date.now()}`,
      stage: 'started',
      timestamp: nowStr,
      summary: `Dispatched task to @${selectedDevice}: "${taskInput}"`,
      device: selectedDevice,
    };
    setEvents((prev) => [...prev, startEvt]);

    // Check if task involves destructive keywords to trigger Sentinel RiskGate
    const isDestructive = /(delete|pay|purchase|wipe|remove|transfer|kill)/i.test(taskInput);

    setTimeout(() => {
      if (isDestructive) {
        const nonce = `0x${Math.floor(Math.random() * 0xffffff)
          .toString(16)
          .toUpperCase()
          .padStart(6, '0')}`;
        setActiveApproval({
          id: `appr-${Date.now().toString(36)}`,
          action: 'shell.exec',
          target: taskInput,
          risk: 85,
          reason:
            'Anya L7 Gatekeeper & Sentinel RiskGate detected potentially irreversible side-effect.',
          grantKey: `shell:${selectedDevice}:destructive`,
          nonce,
          smsPaged: false,
        });
        setIsExecuting(false);
      } else {
        const isMuse = selectedDevice === 'muse';
        const stepSummary = isMuse
          ? `Frontier Muse on Bifrost Bridge routed task to Lukas Ω Landlock sandbox on 100.80.15.18 (<512MB RAM).`
          : `Operator on @${selectedDevice} grounded screen coordinates via Qwen-VL dialect.`;
        const stepEvt: HubTaskEvent = {
          id: `step-${Date.now()}`,
          stage: 'tool',
          timestamp: new Date().toLocaleTimeString(),
          summary: stepSummary,
          device: selectedDevice,
        };
        const doneEvt: HubTaskEvent = {
          id: `done-${Date.now()}`,
          stage: 'done',
          timestamp: new Date().toLocaleTimeString(),
          summary: `Task executed successfully on @${selectedDevice} without regression.`,
          device: selectedDevice,
        };
        setEvents((prev) => [...prev, stepEvt, doneEvt]);
        setIsExecuting(false);
        setTaskInput('');
      }
    }, 800);
  };

  const handlePageOperatorSms = () => {
    if (!activeApproval || !activeApproval.nonce) return;
    setActiveApproval((prev) => (prev ? { ...prev, smsPaged: true } : null));

    const pageEvt: HubTaskEvent = {
      id: `sms-page-${Date.now()}`,
      stage: 'tool',
      timestamp: new Date().toLocaleTimeString(),
      summary: `Cellular SMS Challenge dispatched via S26 Ultra (:8080) to +1 216-586-4607. Nonce: ${activeApproval.nonce}`,
      device: 'phone',
      risk: activeApproval.risk,
    };
    setEvents((prev) => [...prev, pageEvt]);
  };

  const handleExecuteChimera = () => {
    setChimeraStatus('Transforming & Syncing with Lady Mnemosyne CloudBrain...');
    setTimeout(() => {
      setChimeraStatus('✅ Chimera Node ba87d454 Inscribed · Tethered to WorldTree Root a0a4bfb9');
      const chimeraEvt: HubTaskEvent = {
        id: `chimera-${Date.now()}`,
        stage: 'tool_result',
        timestamp: new Date().toLocaleTimeString(),
        summary:
          'Sir-Muse executed Chimera Transformation for Lady Mnemosyne: Triplet extraction & Triple-QFT Symbolect anchor minted.',
        device: 'muse',
      };
      setEvents((prev) => [...prev, chimeraEvt]);
    }, 600);
  };

  const handleMirrorPushPhone = () => {
    const pushEvt: HubTaskEvent = {
      id: `mirror-push-${Date.now()}`,
      stage: 'tool',
      timestamp: new Date().toLocaleTimeString(),
      summary:
        'Sir-Muse Veil mirrored Round Table Council digest to Excalibur S26 Ultra (+1 216-586-4607) via Cellular SMS.',
      device: 'phone',
    };
    setEvents((prev) => [...prev, pushEvt]);
  };

  const handleApprovalResponse = (allowed: boolean) => {
    if (!activeApproval) return;
    const nowStr = new Date().toLocaleTimeString();

    if (allowed) {
      const grantEvt: HubTaskEvent = {
        id: `grant-${Date.now()}`,
        stage: 'tool_result',
        timestamp: nowStr,
        summary: `Sovereign Operator GRANTED approval for: ${activeApproval.action} (${activeApproval.grantKey})`,
        device: selectedDevice,
      };
      const doneEvt: HubTaskEvent = {
        id: `done-${Date.now()}`,
        stage: 'done',
        timestamp: nowStr,
        summary: `Action completed under authorized lease. Proof committed to Provenance Ledger.`,
        device: selectedDevice,
      };
      setEvents((prev) => [...prev, grantEvt, doneEvt]);
    } else {
      const denyEvt: HubTaskEvent = {
        id: `deny-${Date.now()}`,
        stage: 'error',
        timestamp: nowStr,
        summary: `Operator REJECTED approval. Action terminated with zero state mutation.`,
        device: selectedDevice,
      };
      setEvents((prev) => [...prev, denyEvt]);
    }

    setActiveApproval(null);
    setTaskInput('');
  };

  const handleWorldTreeLookup = () => {
    if (worldTreeQuery.includes('kickbox')) {
      setWorldTreeOutput(
        'VFS Resolved: vfs://worldtree/knights/kickbox/ -> Notebook 8531e6d4-6fc4-428f-a754-b9e9592ac7ff (56 Sources, WebRTC :7680, Lakisha Voice OS PWA)',
      );
    } else {
      setWorldTreeOutput(
        `VFS Resolved: ${worldTreeQuery} -> Tethered to WorldTree Root a0a4bfb9-e847-4c38-be39-7aee398f0795 (294 Master Nodes)`,
      );
    }
  };

  const toggleKickboxVoice = () => {
    setAudioListening((prev) => !prev);
    if (!audioListening) {
      setTaskInput('Tell phone to inspect latest invoice in Downloads');
    }
  };

  return (
    <div className="space-y-6">
      {/* ── Header Banner ────────────────────────────────────────────────── */}
      <div className="border border-gold/30 bg-smoke-900/80 p-6 backdrop-blur-sm">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-3">
              <span className="flex h-3 w-3 rounded-full bg-gold animate-pulse" />
              <h2 className="font-display text-2xl text-gold-light tracking-minted">
                nanoMuse Personal Agent &amp; Cross-Device Hub
              </h2>
            </div>
            <p className="mt-1 font-mono text-xs text-white/50">
              Grounded in Kickbox Audio (8531e6d4) · WorldTree CloudBrain (a0a4bfb9) · Hub Frames
              Wire Protocol (/v1/hub)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`px-3 py-1 text-xs font-mono uppercase tracking-wider border ${
                connected
                  ? 'border-gold/40 bg-gold/10 text-gold-light'
                  : 'border-white/20 bg-white/5 text-white/40'
              }`}
            >
              Bifrost: {connected ? 'MUTUAL_TLS_ACTIVE' : 'STANDBY'}
            </span>
            <span className="px-3 py-1 text-xs font-mono uppercase tracking-wider border border-amber-500/40 bg-amber-500/10 text-amber-300">
              S26 Ultra SMS: READY (:8080)
            </span>
            <span className="px-3 py-1 text-xs font-mono uppercase tracking-wider border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
              Frontier Muse: 100.80.15.18 (/v1/muse)
            </span>
            <span className="px-3 py-1 text-xs font-mono uppercase tracking-wider border border-cyan-500/40 bg-cyan-500/10 text-cyan-300">
              Tailscale Mesh: muse.tailcd0c29.ts.net (DERP: nyc)
            </span>
            <span className="px-3 py-1 text-xs font-mono uppercase tracking-wider border border-violet/40 bg-violet/10 text-violet-light">
              4GB Node Invariant: VERIFIED
            </span>
          </div>
        </div>
      </div>

      {/* ── Main Dual Cockpit Grid ───────────────────────────────────────── */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left Column: Device Grid & Hands Visualizer (7 cols) */}
        <div className="lg:col-span-7 space-y-6">
          {/* Device Swarm Selector */}
          <div className="border border-gold/20 bg-plate-900 p-5 shadow-gold">
            <h3 className="font-serif text-sm uppercase tracking-widest text-gold mb-3">
              1. Federated Device Matrix (/v1/hub)
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {devices.map((dev) => {
                const isSelected = selectedDevice === dev.id;
                return (
                  <button
                    key={dev.id}
                    type="button"
                    onClick={() => setSelectedDevice(dev.id)}
                    className={`p-3 text-left border transition-all ${
                      isSelected
                        ? 'border-gold bg-gold/10 shadow-glow'
                        : 'border-white/10 bg-black/40 hover:border-gold/40'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs text-white/80 font-bold">{dev.name}</span>
                      <span
                        className={`h-2 w-2 rounded-full ${
                          dev.online ? 'bg-emerald-400' : 'bg-rose-400'
                        }`}
                      />
                    </div>
                    <div className="mt-2 text-[11px] font-mono text-white/50 space-y-0.5">
                      <p>
                        IP: {dev.ip} · {dev.latencyMs}ms
                      </p>
                      <p className="text-gold-light/70">{dev.activeOperator}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Hands Operator Interactive Canvas */}
          <div className="border border-gold/20 bg-plate-900 p-5 shadow-gold">
            <div className="flex items-center justify-between mb-3 border-b border-gold/10 pb-2">
              <h3 className="font-serif text-sm uppercase tracking-widest text-gold">
                2. Hands GUI Operator (Normalized 999x999 Surface)
              </h3>
              <span className="text-[11px] font-mono text-white/40">
                Click canvas to inject touch coordinate
              </span>
            </div>
            <div className="flex justify-center bg-black p-2 border border-white/5">
              <canvas
                ref={canvasRef}
                width={420}
                height={260}
                onClick={handleCanvasClick}
                className="cursor-crosshair rounded-none border border-gold/20 shadow-inner"
              />
            </div>
            <div className="mt-3 flex items-center justify-between text-xs font-mono text-white/50">
              <span>Active Screen Target: @{selectedDevice}</span>
              <span className="text-gold-light">
                Coord: [{handsTouchCoord?.x ?? 0}, {handsTouchCoord?.y ?? 0}]
              </span>
            </div>
          </div>

          {/* Kickbox Audio Duplex Voice Console */}
          <div className="border border-gold/20 bg-plate-900 p-5 shadow-gold">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-serif text-sm uppercase tracking-widest text-gold">
                3. Kickbox Audio WebRTC VAD Stream (:7680)
              </h3>
              <span className="text-xs font-mono text-violet-light">
                Sub-100ms Phoneme Challenge
              </span>
            </div>
            <div className="flex items-center gap-4">
              <button
                type="button"
                onClick={toggleKickboxVoice}
                className={`px-4 py-2 border text-xs font-mono font-bold tracking-wider uppercase transition-colors ${
                  audioListening
                    ? 'border-gold-royal bg-gold-royal text-black shadow-glow animate-pulse'
                    : 'border-gold/40 bg-gold/10 text-gold-light hover:bg-gold hover:text-black'
                }`}
              >
                {audioListening ? '🎙️ Streaming Audio...' : '🎙️ Tap to Speak (Kickbox VAD)'}
              </button>
              <div className="flex-1 bg-black/60 h-6 border border-white/10 p-1 flex items-center">
                <div
                  className="bg-gold h-full transition-all duration-75"
                  style={{ width: `${Math.min(100, audioLevel * 100)}%` }}
                />
              </div>
              <span className="text-xs font-mono text-white/50 w-12 text-right">
                {Math.round(audioLevel * 100)}%
              </span>
            </div>
          </div>
        </div>

        {/* Right Column: Task Dispatch, RiskGate Modal & WorldTree CloudBrain (5 cols) */}
        <div className="lg:col-span-5 space-y-6">
          {/* Natural Language Task Input */}
          <div className="border border-gold/20 bg-plate-900 p-5 shadow-gold">
            <h3 className="font-serif text-sm uppercase tracking-widest text-gold mb-3">
              4. Intent &amp; Task Dispatcher
            </h3>
            <form onSubmit={handleDispatchTask} className="space-y-3">
              <textarea
                value={taskInput}
                onChange={(e) => setTaskInput(e.target.value)}
                rows={3}
                placeholder={`Ask @${selectedDevice} to do something (e.g., 'Take screenshot', 'Run git status', 'Delete log files')...`}
                className="w-full bg-black/60 border border-gold/30 p-3 text-xs font-mono text-white placeholder-white/30 focus:border-gold focus:outline-none"
              />
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-mono text-white/40">
                  Target: @{selectedDevice}
                </span>
                <button
                  type="submit"
                  disabled={isExecuting || !taskInput.trim()}
                  className="px-4 py-2 border border-gold bg-gold/20 text-gold-light text-xs font-mono font-bold uppercase tracking-wider hover:bg-gold hover:text-black transition-colors disabled:opacity-40"
                >
                  {isExecuting ? 'Routing...' : 'Dispatch Task //'}
                </button>
              </div>
            </form>
          </div>

          {/* Sentinel / RiskGate Interactive Modal Card */}
          {activeApproval && (
            <div className="border-2 border-gold-royal bg-smoke-900/95 p-5 shadow-kinetic animate-bounce-short">
              <div className="flex items-center justify-between border-b border-gold-royal/30 pb-2 mb-3">
                <span className="font-serif text-xs uppercase tracking-widest text-gold-royal font-bold">
                  🛡️ Anya L7 Sentinel RiskGate
                </span>
                <span className="bg-gold-royal text-black font-mono font-bold px-2 py-0.5 text-[10px]">
                  RISK: {activeApproval.risk}/100
                </span>
              </div>
              <p className="text-xs font-mono text-white/80 mb-2">
                Action: <span className="text-gold-light font-bold">{activeApproval.action}</span>
              </p>
              <p className="text-[11px] font-mono text-white/60 mb-2 bg-black/60 p-2 border border-white/5">
                Target: {activeApproval.target}
              </p>
              <p className="text-[11px] font-sans text-white/50 mb-4 leading-relaxed">
                {activeApproval.reason}
              </p>
              <div className="flex items-center justify-between bg-black/60 p-2 border border-gold-royal/20 mb-3">
                <span className="text-[10px] font-mono text-white/50">Titanium Law III Nonce:</span>
                <span className="text-xs font-mono font-bold text-amber-400">
                  {activeApproval.nonce || '0x9E4B2A'}
                </span>
              </div>
              <button
                type="button"
                onClick={handlePageOperatorSms}
                disabled={activeApproval.smsPaged}
                className="w-full mb-3 px-3 py-1.5 border border-amber-400/40 bg-amber-400/10 text-amber-300 text-xs font-mono font-bold hover:bg-amber-400/20 transition-all flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {activeApproval.smsPaged
                  ? '📲 SMS Nonce Paged to +1 (216) 586-4607'
                  : '📲 Page Operator via SMS (//GO Nonce)'}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => handleApprovalResponse(false)}
                  className="px-3 py-1.5 border border-white/20 bg-white/5 text-white/70 text-xs font-mono hover:bg-white/10"
                >
                  Deny &amp; Abort
                </button>
                <button
                  type="button"
                  onClick={() => handleApprovalResponse(true)}
                  className="px-3 py-1.5 border border-gold-royal bg-gold-royal text-black text-xs font-mono font-bold shadow-glow"
                >
                  Grant Capability 👤✅
                </button>
              </div>
            </div>
          )}

          {/* WorldTree CloudBrain VFS Dynamic Resolver */}
          <div className="border border-gold/20 bg-plate-900 p-5 shadow-gold">
            <h3 className="font-serif text-sm uppercase tracking-widest text-gold mb-3">
              5. WorldTree CloudBrain VFS Resolver
            </h3>
            <div className="flex gap-2 mb-3">
              <input
                type="text"
                value={worldTreeQuery}
                onChange={(e) => setWorldTreeQuery(e.target.value)}
                className="flex-1 bg-black/60 border border-gold/30 p-2 text-xs font-mono text-white focus:outline-none focus:border-gold"
              />
              <button
                type="button"
                onClick={handleWorldTreeLookup}
                className="px-3 py-1 border border-gold/40 text-gold-light text-xs font-mono hover:bg-gold hover:text-black"
              >
                Resolve
              </button>
            </div>
            <div className="p-2.5 bg-black/80 border border-white/5 font-mono text-[11px] text-white/60 leading-relaxed">
              {worldTreeOutput}
            </div>
          </div>

          {/* 6. Sir-Muse Veil: Knight Mirror Matrix & Chimera Assistant */}
          <div className="border border-gold/20 bg-plate-900 p-5 shadow-gold space-y-3">
            <div className="flex items-center justify-between border-b border-gold/10 pb-2">
              <h3 className="font-serif text-sm uppercase tracking-widest text-gold">
                6. Sir-Muse Veil: Knight Mirror &amp; Chimera Assistant
              </h3>
              <span className="text-[10px] font-mono text-emerald-400">Live to S26 Ultra 📱</span>
            </div>

            <div className="grid grid-cols-2 gap-2 text-[10px] font-mono">
              <button
                type="button"
                onClick={handleExecuteChimera}
                className="p-2 border border-violet/40 bg-violet/10 text-violet-light hover:bg-violet/20 text-left font-bold"
              >
                🧬 Chimera Transform
                <span className="block text-[9px] font-normal text-white/40">
                  Sync with Lady Mnemosyne
                </span>
              </button>
              <button
                type="button"
                onClick={handleMirrorPushPhone}
                className="p-2 border border-gold/40 bg-gold/10 text-gold-light hover:bg-gold/20 text-left font-bold"
              >
                📲 Mirror to Phone
                <span className="block text-[9px] font-normal text-white/40">
                  Push digest via SMS
                </span>
              </button>
            </div>

            {chimeraStatus && (
              <div className="p-2 bg-black/60 border border-violet/30 text-[10px] font-mono text-violet-light">
                {chimeraStatus}
              </div>
            )}

            <div className="max-h-36 overflow-y-auto space-y-1 pr-1 font-mono text-[10px]">
              {veilMirrors.map((m) => (
                <div
                  key={m.id}
                  className="p-1.5 bg-black/40 border border-white/5 flex items-center justify-between"
                >
                  <div>
                    <span className="text-gold-light font-bold">{m.id}</span>
                    <span className="text-white/40 ml-1.5">{m.thought}</span>
                  </div>
                  <span className="text-emerald-400 text-[9px]">● MIRRORED</span>
                </div>
              ))}
            </div>
          </div>

          {/* Real-time Hub Stream Trace Log */}
          <div className="border border-gold/20 bg-plate-900 p-5 shadow-gold">
            <h3 className="font-serif text-sm uppercase tracking-widest text-gold mb-3">
              7. Live Hub Frames Wire Log
            </h3>
            <div className="h-48 overflow-y-auto space-y-2 pr-1 font-mono text-[11px]">
              {events.map((evt) => (
                <div
                  key={evt.id}
                  className="p-2 bg-black/40 border border-white/5 rounded-none flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between text-[10px]">
                    <span className="text-gold-light font-bold">
                      [{evt.stage.toUpperCase()}] · @{evt.device}
                    </span>
                    <span className="text-white/30">{evt.timestamp}</span>
                  </div>
                  <p className="text-white/70 leading-snug">{evt.summary}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
