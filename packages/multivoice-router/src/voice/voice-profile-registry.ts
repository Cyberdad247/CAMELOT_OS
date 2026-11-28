export type VoiceEngine =
  | 'mediapipe_tts'
  | 'sanotts'
  | 'vibevoice_realtime'
  | 'kokoro_onnx'
  | 'piper'
  | 'gemini_live'
  | 'suno'
  | 'udio'
  | 'notebooklm_audio'
  | 'stub'
  | 'vps_audio_dsp_7680'
  | 'vps_sanotts'
  | 'vps_vibevoice_realtime'
  | 'vps_hermes_prime_voice';
export type VoiceMode = 'single' | 'council' | 'podcast' | 'automation';

export interface MediaPipeTtsConfig {
  modelPath: string; // URL or bundle path to .litertlm single-file model bundle
  speakerId: number | string; // bundled speaker embedding index or persona name
  delegate?: 'GPU' | 'CPU'; // WebGPU delegate or WASM SIMD CPU
  sampleRate?: number; // default 24000 Hz normalized float32
  enableClauseStreaming?: boolean;
}

export interface VpsHubVoiceConfig {
  vpsHost: string; // e.g. '100.110.180.18'
  vpsPort: number; // e.g. 7680
  sovereignNode: string; // 'vps-camelot-hub'
  routePreference: 'vps_priority' | 'local_fallback' | 'cloud_bridge';
  audioDspEndpoint: string;
}

export interface VoiceCloningConfig {
  engine: VoiceEngine;
  modelId: string;
  weightsPath: string;
  referenceAudioSample: string;
  speakerEmbeddingDim: number;
  cloningSimilarityScore: number;
  pitchOffsetSemitones: number;
  tempoMultiplier: number;
}

export interface FivePillarDialectConfig {
  pillar1_pitchContour: {
    basePitchHz: number;
    deltaPitchHz: number;
    f0Trajectory: number[];
    jitterVariance: number;
    hnrDb: number;
  };
  pillar2_intonationAndCadence: {
    intonationSlope: number; // dF0/dt
    speechCadenceWpm: number;
    syllabicRhythm: number[];
  };
  pillar3_rmsEnergyDynamics: {
    rmsEnergyDb: number;
    energyTier: 'QUIET' | 'CONVERSATIONAL' | 'EMPHATIC';
    dynamicRangeRatio: number;
    breathinessCurve: number;
  };
  pillar4_conversationalBackchanneling: {
    backchannelProbability: number;
    activeTokens: string[];
    bargeInAcousticThresholdDb: number;
    nonDestructiveDuplex: boolean;
  };
  pillar5_adaptiveTurnTakingAndVisemes: {
    adaptiveSilenceThresholdMs: number;
    visemeFps: number;
    visemeBlendWeights: Record<string, number>;
    lipSyncLatencyMs: number;
  };
}

export interface KnightCharacterSheetConfig {
  sparkId: string;
  layer: string;
  role: string;
  summoningRune: string;
  cloudBrainUuid: string;
  vfsPath: string;
  mempalaceWing: string;
  openVikingNode: string;
  behavioralContract: string;
  oceanVector: { O: number; C: number; E: number; A: number; N: number };
  domainTags: string[];
}

export interface KnightRpgCodexConfig {
  level: number;
  xp: number;
  xpToNext: number;
  title: string;
  turnsTranscribed: number;
  tasksEvaluated: number;
  averageScore: number;
  achievements: string[];
}

export interface KnightReyaFabricConfig {
  handshakeStatus:
    | 'APPROVED_LEASE'
    | 'HITL_GUIDED_ALPHA_OMEGA'
    | 'HANDSHAKE_REQUIRED'
    | 'SOVEREIGN_ROOT';
  autonomyTier: 'SOVEREIGN_ROOT' | 'HITL_GUIDED_ALPHA_OMEGA' | 'MANUAL_APPROVAL_REQUIRED';
  leaseActive: boolean;
  leaseExpiresAt: string | null;
  dualAttribution: {
    memcastlePartition: string;
    graphitiPartition: string;
    observatoryXpRecipient: string;
    kineticFabric: 'REYA_EDGE_FABRIC';
  };
  maxEdgeMemoryMb: number;
}

export interface VoiceProfile {
  speakerId: string;
  knightId: string;
  displayName: string;
  engine: VoiceEngine;
  style: string;
  allowedModes: VoiceMode[];
  safetyNotes: string[];
  voiceCloning?: VoiceCloningConfig;
  fivePillars?: FivePillarDialectConfig;
  characterSheet?: KnightCharacterSheetConfig;
  rpgProgression?: KnightRpgCodexConfig;
  reyaFabricConnection?: KnightReyaFabricConfig;
  vpsHubConfig?: VpsHubVoiceConfig;
  mediapipeConfig?: MediaPipeTtsConfig;
}

export const CANONICAL_VPS_HOST = '100.110.180.18';
export const CANONICAL_VPS_VOICE_PORT = 7680;
export const CANONICAL_VPS_BIFROST_PORT = 3001;

export const VOICE_PROFILES: VoiceProfile[] = [
  {
    speakerId: 'anya_host',
    knightId: 'anya_omega',
    displayName: 'Anya Ω',
    engine: 'gemini_live',
    style: 'fast, warm, street-smart operator voice; clear command framing',
    allowedModes: ['single', 'council', 'podcast', 'automation'],
    safetyNotes: ['May initiate private local voice output.', 'External publishing requires HITL.'],
    vpsHubConfig: {
      vpsHost: CANONICAL_VPS_HOST,
      vpsPort: CANONICAL_VPS_VOICE_PORT,
      sovereignNode: 'vps-camelot-hub',
      routePreference: 'vps_priority',
      audioDspEndpoint: `http://${CANONICAL_VPS_HOST}:${CANONICAL_VPS_VOICE_PORT}/dsp/anya`,
    },
  },
  {
    speakerId: 'merlin_architect',
    knightId: 'merlin_omega',
    displayName: 'Merlin Ω',
    engine: 'kokoro_onnx',
    style: 'calm architectural explainer; precise and layered',
    allowedModes: ['council', 'podcast', 'automation'],
    safetyNotes: ['Should explain plans, not execute actions directly.'],
    vpsHubConfig: {
      vpsHost: CANONICAL_VPS_HOST,
      vpsPort: CANONICAL_VPS_VOICE_PORT,
      sovereignNode: 'vps-camelot-hub',
      routePreference: 'local_fallback',
      audioDspEndpoint: `http://${CANONICAL_VPS_HOST}:${CANONICAL_VPS_VOICE_PORT}/dsp/merlin`,
    },
  },
  {
    speakerId: 'alex_roi',
    knightId: 'sir_alex',
    displayName: 'Sir Alex',
    engine: 'kokoro_onnx',
    style: 'sharp business strategist; ROI-first; concise judgment',
    allowedModes: ['council', 'podcast', 'automation'],
    safetyNotes: ['Financial claims require Veritas review before external use.'],
  },
  {
    speakerId: 'gideon_auditor',
    knightId: 'sir_gideon',
    displayName: 'Sir Gideon',
    engine: 'kokoro_onnx',
    style: 'skeptical QA auditor; blunt but useful',
    allowedModes: ['council', 'podcast', 'automation'],
    safetyNotes: ['Flags risk and uncertainty.'],
  },
  {
    speakerId: 'apis_research',
    knightId: 'lady_apis',
    displayName: 'Lady Apis',
    engine: 'kokoro_onnx',
    style: 'evidence-focused researcher; cites source confidence',
    allowedModes: ['council', 'podcast', 'automation'],
    safetyNotes: ['Source-backed claims only.'],
  },
  {
    speakerId: 'sonus_narrator',
    knightId: 'sir_sonus',
    displayName: 'Sir Sonus',
    engine: 'vps_audio_dsp_7680',
    style: 'sonic director and narrator; cinematic transitions; Aoede S2S conductor',
    allowedModes: ['single', 'council', 'podcast', 'automation'],
    safetyNotes: ['Publishing, cloning, or paid generation requires HITL.'],
    vpsHubConfig: {
      vpsHost: CANONICAL_VPS_HOST,
      vpsPort: CANONICAL_VPS_VOICE_PORT,
      sovereignNode: 'vps-camelot-hub',
      routePreference: 'vps_priority',
      audioDspEndpoint: `http://${CANONICAL_VPS_HOST}:${CANONICAL_VPS_VOICE_PORT}/dsp/sonus`,
    },
  },
  {
    speakerId: 'reya_companion',
    knightId: 'reya_nexus',
    displayName: 'REYA (The Sovereign Companion)',
    engine: 'gemini_live',
    style:
      'warm, intimate, empathetic companion timbre; sub-100ms duplex voice; universal kinetic edge fabric',
    allowedModes: ['single', 'council', 'podcast', 'automation'],
    safetyNotes: ['Universal edge action layer; acts on phone and desktop with bounded memory.'],
  },
  {
    speakerId: 'boris_architect',
    knightId: 'sir_boris',
    displayName: 'Sir Boris',
    engine: 'vps_vibevoice_realtime',
    style: 'brutalist frontend architect; structural, assertive, direct',
    allowedModes: ['single', 'council', 'podcast', 'automation'],
    safetyNotes: ['AST and UI mutations governed by Iron Gate.'],
    vpsHubConfig: {
      vpsHost: CANONICAL_VPS_HOST,
      vpsPort: CANONICAL_VPS_VOICE_PORT,
      sovereignNode: 'vps-camelot-hub',
      routePreference: 'vps_priority',
      audioDspEndpoint: `http://${CANONICAL_VPS_HOST}:${CANONICAL_VPS_VOICE_PORT}/dsp/boris`,
    },
  },
  {
    speakerId: 'codex_implementer',
    knightId: 'sir_codex',
    displayName: 'Sir Codex',
    engine: 'vps_vibevoice_realtime',
    style: 'rapid kinetic developer; precise, concise, execution-focused',
    allowedModes: ['single', 'council', 'podcast', 'automation'],
    safetyNotes: ['WASM32-WASI bounded sandbox execution only.'],
    vpsHubConfig: {
      vpsHost: CANONICAL_VPS_HOST,
      vpsPort: CANONICAL_VPS_VOICE_PORT,
      sovereignNode: 'vps-camelot-hub',
      routePreference: 'vps_priority',
      audioDspEndpoint: `http://${CANONICAL_VPS_HOST}:${CANONICAL_VPS_VOICE_PORT}/dsp/codex`,
    },
  },
  {
    speakerId: 'helio_sentinel',
    knightId: 'sir_helio',
    displayName: 'Sir Helio',
    engine: 'gemini_live',
    style: 'Bifrost guardian; vigilant, clear, telemetry-grounded',
    allowedModes: ['single', 'council', 'podcast', 'automation'],
    safetyNotes: ['Air-gap shield and mTLS enforcement.'],
    vpsHubConfig: {
      vpsHost: CANONICAL_VPS_HOST,
      vpsPort: CANONICAL_VPS_BIFROST_PORT,
      sovereignNode: 'vps-camelot-hub',
      routePreference: 'vps_priority',
      audioDspEndpoint: `http://${CANONICAL_VPS_HOST}:${CANONICAL_VPS_BIFROST_PORT}/voice/helio`,
    },
  },
  {
    speakerId: 'lukas_telemetry',
    knightId: 'sir_lukas',
    displayName: 'Sir Lukas Müller',
    engine: 'gemini_live',
    style: 'visual telemetry herald; crisp German-accented clarity, anomaly sentinel',
    allowedModes: ['single', 'council', 'podcast', 'automation'],
    safetyNotes: ['Socket-level port and stream telemetry verification.'],
    vpsHubConfig: {
      vpsHost: CANONICAL_VPS_HOST,
      vpsPort: 8400,
      sovereignNode: 'vps-camelot-hub',
      routePreference: 'vps_priority',
      audioDspEndpoint: `http://${CANONICAL_VPS_HOST}:8400/telemetry/voice`,
    },
  },
  {
    speakerId: 'arthur_sovereign',
    knightId: 'arthur_omega',
    displayName: 'King Arthur',
    engine: 'gemini_live',
    style: 'supreme sovereign authority; calm, decisive, ethical resonance',
    allowedModes: ['single', 'council', 'podcast', 'automation'],
    safetyNotes: ['Requires Sovereign Golden Seal for consequential releases.'],
  },
];

export function getVoiceProfile(speakerId: string): VoiceProfile | undefined {
  return VOICE_PROFILES.find((v) => v.speakerId === speakerId || v.knightId === speakerId);
}

export function listVoiceProfilesForMode(mode: VoiceMode): VoiceProfile[] {
  return VOICE_PROFILES.filter((v) => v.allowedModes.includes(mode));
}

export function getReyaChanneledProfile(knightId: string): VoiceProfile {
  const profile = getVoiceProfile(knightId);
  if (profile) return profile;
  const defaultProfile = getVoiceProfile('reya_companion');
  if (!defaultProfile) throw new Error('Default reya_companion voice profile missing');
  return defaultProfile;
}

export function listAllChanneledKnights(): string[] {
  return VOICE_PROFILES.map((v) => v.knightId);
}

export type AudioTransport = 'webrtc' | 'websocket' | 'agora_sd_rtn' | 'shared_memory_pipe';

export interface S2SOmniRoutingConfig {
  transport: AudioTransport;
  channelName: string;
  enableRadixCache: boolean;
  enablePlc: boolean;
  enableAec: boolean;
  maxCacheTokens?: number;
  sampleRate: number;
}

export function getVpsHubConfig(speakerId: string): VpsHubVoiceConfig | undefined {
  const profile = getVoiceProfile(speakerId);
  return profile?.vpsHubConfig;
}

export function listVpsCapableKnights(): string[] {
  return VOICE_PROFILES.filter((v) => !!v.vpsHubConfig).map((v) => v.knightId);
}

export function getDefaultS2SOmniConfig(channelName = 'camelot_omni_s2s'): S2SOmniRoutingConfig {
  return {
    transport: 'agora_sd_rtn',
    channelName,
    enableRadixCache: true,
    enablePlc: true,
    enableAec: true,
    maxCacheTokens: 16384,
    sampleRate: 16000,
  };
}

export function createS2SOmniSessionParams(knightId: string, channelName = 'camelot_omni_s2s') {
  const profile = getReyaChanneledProfile(knightId);
  const config = getDefaultS2SOmniConfig(channelName);
  return {
    profile,
    config,
    handshakePayload: {
      client_id: `omni_s2s_${Date.now()}`,
      channel_name: config.channelName,
      transport: config.transport,
      knight_id: profile.knightId,
      speaker_id: profile.speakerId,
      radix_cache: config.enableRadixCache,
      plc: config.enablePlc,
      aec: config.enableAec,
    },
  };
}
