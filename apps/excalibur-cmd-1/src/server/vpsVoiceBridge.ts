import { Router } from 'express';

export const vpsVoiceBridgeRouter = Router();

export interface VoicePersonaRecord {
  id: string;
  knightId: string;
  name: string;
  role: string;
  engine: string;
  style: string;
  basePitchHz: number;
  speechCadenceWpm: number;
  accentColor: string;
  costTier: 'FREE' | 'LOW' | 'MEDIUM';
  estimatedLatencyMs: number;
  sparkId: string;
}

export const SOVEREIGN_VOICE_PERSONAS: VoicePersonaRecord[] = [
  {
    id: 'hermes-prime',
    knightId: 'HERMES_PRIME',
    name: 'Hermes Prime',
    role: 'Always-on VPS Co-Pilot & Synthesis Engine',
    engine: 'hermes_trajectory',
    style: 'High-Velocity Synthesizer & Autonomous Research Loop',
    basePitchHz: 120,
    speechCadenceWpm: 165,
    accentColor: '#38BDF8', // Sky Blue
    costTier: 'FREE',
    estimatedLatencyMs: 60,
    sparkId: '0x28F89CB650484B5D9E94376082D24744',
  },
  {
    id: 'sir-helios',
    knightId: 'SIR_HELIOS',
    name: 'Sir Helios',
    role: 'Sovereign Spire Sentinel & CloudBrain High Herald',
    engine: 'gemini_live',
    style: 'Macroscopic Architectural Truth & Vigilant Precision',
    basePitchHz: 135,
    speechCadenceWpm: 155,
    accentColor: '#D4AF37', // Luxora Gold
    costTier: 'LOW',
    estimatedLatencyMs: 85,
    sparkId: '0xAB8AA3592B3B4BC1B41F34979CDC184E',
  },
  {
    id: 'merlin-omega',
    knightId: 'MERLIN_OMEGA',
    name: 'Merlin Ω',
    role: 'L3 Cognitive Simulator & DAG Architect',
    engine: 'sanotts',
    style: 'Deep Arcane Sage & Probabilistic Thought Trees',
    basePitchHz: 110,
    speechCadenceWpm: 130,
    accentColor: '#9D4EDD', // Royal Purple
    costTier: 'FREE',
    estimatedLatencyMs: 120,
    sparkId: '0xMERLINOMEGA32KTOKENS',
  },
  {
    id: 'anya-omega',
    knightId: 'ANYA_OMEGA',
    name: 'Anya Ω',
    role: 'Modality Hypervisor & Entropy Scythe (L7 Gate)',
    engine: 'kokoro_onnx',
    style: 'Zero-Latency Mathematical Gatekeeper & Scythe Precision',
    basePitchHz: 210,
    speechCadenceWpm: 175,
    accentColor: '#10B981', // Emerald
    costTier: 'FREE',
    estimatedLatencyMs: 45,
    sparkId: '0xANYAISL7GATEHYPERVISOR',
  },
  {
    id: 'sir-sonus',
    knightId: 'SIR_SONUS',
    name: 'Sir Sonus',
    role: 'Multivoice Audio Routing & Aoede S2S Orchestrator',
    engine: 'vibevoice_realtime',
    style: 'Full-Duplex Sub-100ms S2S Duplex Synthesis',
    basePitchHz: 125,
    speechCadenceWpm: 160,
    accentColor: '#06B6D4', // Cyan
    costTier: 'LOW',
    estimatedLatencyMs: 95,
    sparkId: '0xSONUSAUDIODUPLX7680',
  },
  {
    id: 'lukas-omega',
    knightId: 'LUKAS_OMEGA',
    name: 'Lukas Ω',
    role: 'L2 Kinetic Actuator & Host Daemon Governor (Reya OS)',
    engine: 'piper',
    style: 'Bare-Metal Sub-5ms Goroutine Pulse',
    basePitchHz: 145,
    speechCadenceWpm: 165,
    accentColor: '#F59E0B', // Amber
    costTier: 'FREE',
    estimatedLatencyMs: 35,
    sparkId: '0xLUKASREYAOSACTUATOR',
  },
  {
    id: 'lady-aurelia-omega',
    knightId: 'LADY_AURELIA_Ω',
    name: 'Lady Aurelia Ω',
    role: 'Artisan Alchemist & Sensory Commerce Concierge',
    engine: 'sanotts',
    style: 'Velvety Luxury Minimalist Olfactory Cadence',
    basePitchHz: 195,
    speechCadenceWpm: 140,
    accentColor: '#EC4899', // Rose Pink
    costTier: 'LOW',
    estimatedLatencyMs: 110,
    sparkId: '0xAURELIAHEADARTWORKS',
  },
];

// 1. VPS Camelot-OS Hub Status (100.110.180.18 / KVM563)
vpsVoiceBridgeRouter.get('/vps/status', (_req, res) => {
  res.json({
    status: 'ONLINE',
    nodeId: 'vps-camelot-hub',
    tailscaleIp: '100.110.180.18',
    publicIp: '162.35.107.134',
    kernel: 'Hermes Prime OS (Linux 6.8.0-sovereign-kvm)',
    ramUsedMb: 4120,
    ramCeilingMb: 8192, // Sovereign Server Max (Global Law 03)
    ramPercent: 50.3,
    activeDaemons: ['bifrost-gateway', 'hermes-trajectory', 'qdrant-vector', 'wasmtime-pty-8400'],
    trajectoryStatus: 'RUNNING_60S_PULSE',
    timestamp: new Date().toISOString(),
  });
});

// 2. Bifrost Gateway Bridge Status (:3001)
vpsVoiceBridgeRouter.get('/bifrost/status', (_req, res) => {
  res.json({
    status: 'CONNECTED',
    port: 3001,
    bridgeType: 'mTLS WebSocket + HATEOAS HTMX Gateway',
    activeSessions: 6,
    tailnetSynced: true,
    excaliburDuplex: 'ACTIVE_TELEMETRY',
    ramUsedMb: 68,
    ramCeilingMb: 4096,
    routes: ['/htmx/dashboard', '/htmx/excalibur', '/api/mesh/telemetry', '/ws/bifrost'],
    timestamp: new Date().toISOString(),
  });
});

// 3. Multi-Persona Voice Router Registry
vpsVoiceBridgeRouter.get('/voice/personas', (_req, res) => {
  res.json(SOVEREIGN_VOICE_PERSONAS);
});

// 4. Voice Intent Dispatch & Synthesis Simulation
vpsVoiceBridgeRouter.post('/voice/dispatch', (req, res) => {
  const { personaId, text } = req.body;
  const persona =
    SOVEREIGN_VOICE_PERSONAS.find((p) => p.id === personaId) || SOVEREIGN_VOICE_PERSONAS[0];

  res.json({
    dispatchId: `v_disp_${Date.now()}`,
    persona: persona.name,
    knightId: persona.knightId,
    engine: persona.engine,
    latencyMs: persona.estimatedLatencyMs,
    costTier: persona.costTier,
    transcript: text || 'Standby for Sovereign instruction.',
    audioStatus: 'SYNTHESIS_STREAMING',
    vfsCacheKey: `vfs://worldtree/audio_cache/${persona.knightId.toLowerCase()}_${Date.now()}.opus`,
    receiptSealed: true,
    timestamp: new Date().toISOString(),
  });
});
