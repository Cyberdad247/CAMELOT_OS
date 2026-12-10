// SPDX-License-Identifier: MIT
/**
 * Chameleon Handshake Protocol & Softmax Persona Router
 * Part of Camelot-OS v10001-CYBERTRONIA // Multivoice-Router PWA Ecosystem
 *
 * Implements the mathematical routing function:
 *   P(Agent_i | Q) = exp(v_hat · W_i / tau) / sum_j exp(v_hat · W_j / tau)
 *
 * Dynamically shifts vocal formants, pitch contours, and cognitive weights
 * based on the selected Knight within the 4GB edge compute envelope.
 *
 * Architecture: docs/architecture/2026-11-12-multivoice-router-pwa-vertical-slice.md
 */

export interface PersonaAcousticProfile {
  knightId: string;
  name: string;
  domain: string;
  basePitchHz: number;
  pitchOffsetSemitones: number;
  formantShiftMultiplier: number;
  speechCadenceWpm: number;
  vfsPath: string;
  specializationVector24d: number[];
}

export interface SpeechMDSchema {
  basePitch?: number;
  modulationRange?: number;
  pacingRules?: string;
  culturalKeywords?: string[];
  regionalSlang?: string[];
  rhythmicVibe?: string;
}

export interface SoftmaxRoutingDecision {
  selectedKnightId: string;
  selectedPersona: PersonaAcousticProfile;
  confidence: number;
  probabilities: Record<string, number>;
  acousticModulation: {
    basePitchHz: number;
    pitchOffsetSemitones: number;
    formantShiftMultiplier: number;
    speechCadenceWpm: number;
  };
  promptFramework: {
    framework: string;
    grade: number;
    description: string;
  };
  speechSchema?: SpeechMDSchema;
  symbolectGlyph: string;
}

export const KNIGHT_PROMPT_FRAMEWORKS: Record<
  string,
  { framework: string; grade: number; description: string }
> = {
  SIR_CODEX: {
    framework: 'PAL',
    grade: 0.95,
    description: 'Program-Aided Language & Z3 Logic Proving',
  },
  PALADIN_OCTEM: { framework: 'PAL', grade: 0.95, description: 'Formal SMT Theorem Proving' },
  MERLIN_OMEGA: { framework: 'ToT', grade: 0.9, description: 'Tree of Thoughts & System-2 DAGs' },
  SIR_BORIS: {
    framework: 'COSTAR',
    grade: 0.9,
    description: 'Luxury Minimalist Brutalism & Layout Architecture',
  },
  SIR_VISAGE: {
    framework: 'COSTAR',
    grade: 0.9,
    description: 'Visual Resonance & WebGPU Canvas Styling',
  },
  SIR_SENTINEL: {
    framework: 'ReAct',
    grade: 0.88,
    description: 'Iron Gate Security Audit & Defense',
  },
  SIR_GHOST: { framework: 'ReAct', grade: 0.88, description: 'Air-Gapped Privacy & Secret Scythe' },
  LADY_APIS: { framework: 'ReAct', grade: 0.88, description: 'Bio-Kinetic Swarm & BASHR Foraging' },
  HERMES_PRIME: { framework: 'ReAct', grade: 0.88, description: 'VPS Bare-Metal Autonomous Loop' },
  ANYA_OMEGA: {
    framework: 'Scaffolding',
    grade: 0.95,
    description: 'Modality Hypervisor & Entropy Scythe',
  },
  SIR_HELIOS: {
    framework: 'COSTAR',
    grade: 0.9,
    description: 'Sovereign Spire Sentinel & CloudBrain Telemetry',
  },
};

export function getPromptFrameworkForKnight(knightId: string): {
  framework: string;
  grade: number;
  description: string;
} {
  return (
    KNIGHT_PROMPT_FRAMEWORKS[knightId] || {
      framework: 'CoT',
      grade: 0.85,
      description: 'Chain-of-Thought Fallback',
    }
  );
}

/**
 * Parses raw YAML frontmatter from a Knight speech.md file.
 */
export function parseSpeechMD(content: string): SpeechMDSchema {
  const match = content.match(/^---\s*\n([\s\S]*?)\n---/);
  if (!match) return {};
  const frontmatter = match[1];
  const result: SpeechMDSchema = {};
  const lines = frontmatter.split('\n');

  for (const line of lines) {
    if (line.includes(':') && !line.trim().startsWith('-')) {
      const [rawKey, ...valParts] = line.split(':');
      const key = rawKey.trim();
      const val = valParts.join(':').trim();
      if (!val) continue;

      if (key === 'base_pitch') {
        const num = Number.parseFloat(val);
        if (!isNaN(num)) result.basePitch = num;
      } else if (key === 'modulation_range') {
        const num = Number.parseFloat(val);
        if (!isNaN(num)) result.modulationRange = num;
      } else if (key === 'pacing_rules') {
        result.pacingRules = val;
      } else if (key === 'rhythmic_vibe') {
        result.rhythmicVibe = val;
      }
    }
  }
  return result;
}

// 24-dimensional specialization vectors W_i aligned with the Leech Lattice projection
export const KNIGHT_ACOUSTIC_PROFILES: Record<string, PersonaAcousticProfile> = {
  MERLIN_OMEGA: {
    knightId: 'MERLIN_OMEGA',
    name: 'Merlin_Ω',
    domain: 'Reasoning & System-2 DAG',
    basePitchHz: 110,
    pitchOffsetSemitones: -2.0,
    formantShiftMultiplier: 0.92,
    speechCadenceWpm: 140,
    vfsPath: 'vfs://worldtree/knights/merlin_omega/',
    specializationVector24d: [
      1.0, 0.2, 0.2, 0.3, 0.1, 0.1, 0.2, 0.1, 0.1, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
      0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
    ],
  },
  ANYA_OMEGA: {
    knightId: 'ANYA_OMEGA',
    name: 'Anya_Ω',
    domain: 'Modality Hypervisor & Entropy Gate',
    basePitchHz: 210,
    pitchOffsetSemitones: 1.5,
    formantShiftMultiplier: 1.08,
    speechCadenceWpm: 175,
    vfsPath: 'vfs://worldtree/knights/anya_omega/',
    specializationVector24d: [
      0.2, 1.0, 0.3, 0.2, 0.1, 0.1, 0.1, 0.1, 0.1, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
      0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
    ],
  },
  SIR_HELIOS: {
    knightId: 'SIR_HELIOS',
    name: 'Sir Helios ≡ Helio',
    domain: 'Sovereign Spire Sentinel & CloudBrain',
    basePitchHz: 135,
    pitchOffsetSemitones: 0.0,
    formantShiftMultiplier: 1.0,
    speechCadenceWpm: 160,
    vfsPath: 'vfs://worldtree/knights/sir_helios/',
    specializationVector24d: [
      0.2, 0.3, 1.0, 0.2, 0.1, 0.1, 0.3, 0.1, 0.2, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
      0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
    ],
  },
  SIR_CODEX: {
    knightId: 'SIR_CODEX',
    name: 'Sir Codex',
    domain: 'Kinetic Implementer & Z3 Logic Prover',
    basePitchHz: 125,
    pitchOffsetSemitones: -1.0,
    formantShiftMultiplier: 0.95,
    speechCadenceWpm: 165,
    vfsPath: 'vfs://worldtree/knights/sir_codex/',
    specializationVector24d: [
      0.3, 0.2, 0.2, 1.0, 0.1, 0.1, 0.1, 0.1, 0.1, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
      0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
    ],
  },
  SIR_BORIS: {
    knightId: 'SIR_BORIS',
    name: 'Sir Boris',
    domain: 'Lead Architect & Brutalist UI/UX Conductor',
    basePitchHz: 140,
    pitchOffsetSemitones: 0.5,
    formantShiftMultiplier: 1.02,
    speechCadenceWpm: 155,
    vfsPath: 'vfs://worldtree/knights/sir_boris/',
    specializationVector24d: [
      0.1, 0.1, 0.1, 0.1, 1.0, 0.1, 0.1, 0.4, 0.1, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
      0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
    ],
  },
  LADY_APIS: {
    knightId: 'LADY_APIS',
    name: 'Lady Apis',
    domain: 'Swarm & Bio-Kinetic Horde Forager',
    basePitchHz: 195,
    pitchOffsetSemitones: 1.0,
    formantShiftMultiplier: 1.05,
    speechCadenceWpm: 180,
    vfsPath: 'vfs://worldtree/knights/lady_apis/',
    specializationVector24d: [
      0.1, 0.1, 0.2, 0.1, 0.1, 1.0, 0.2, 0.1, 0.1, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
      0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
    ],
  },
  LADY_MNEMOSYNE: {
    knightId: 'LADY_MNEMOSYNE',
    name: 'Lady Mnemosyne',
    domain: 'WorldTree Memory & CRDT Synchronizer',
    basePitchHz: 180,
    pitchOffsetSemitones: 0.8,
    formantShiftMultiplier: 1.04,
    speechCadenceWpm: 150,
    vfsPath: 'vfs://worldtree/knights/lady_mnemosyne/',
    specializationVector24d: [
      0.2, 0.1, 0.3, 0.1, 0.1, 0.2, 1.0, 0.1, 0.1, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
      0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
    ],
  },
  SIR_VISAGE: {
    knightId: 'SIR_VISAGE',
    name: 'Sir Visage & Hydron',
    domain: 'Luxury Brutalism & WebGPU Shell',
    basePitchHz: 130,
    pitchOffsetSemitones: -0.5,
    formantShiftMultiplier: 0.98,
    speechCadenceWpm: 150,
    vfsPath: 'vfs://worldtree/knights/sir_visage/',
    specializationVector24d: [
      0.1, 0.1, 0.1, 0.2, 0.4, 0.1, 0.1, 1.0, 0.1, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
      0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
    ],
  },
  SIR_SONUS: {
    knightId: 'SIR_SONUS',
    name: 'Sir Sonus',
    domain: 'Multivoice Audio Routing & Acoustic DSP',
    basePitchHz: 150,
    pitchOffsetSemitones: 0.2,
    formantShiftMultiplier: 1.01,
    speechCadenceWpm: 160,
    vfsPath: 'vfs://worldtree/knights/sir_sonus/',
    specializationVector24d: [
      0.1, 0.1, 0.2, 0.1, 0.1, 0.1, 0.1, 0.1, 1.0, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
      0.05, 0.05, 0.05, 0.05, 0.05, 0.05, 0.05,
    ],
  },
};

/**
 * Normalizes a vector to unit L2 Euclidean length.
 */
export function normalizeVector(v: number[]): number[] {
  const norm = Math.sqrt(v.reduce((sum, val) => sum + val * val, 0));
  if (norm < 1e-9) return v.map(() => 1 / Math.sqrt(v.length));
  return v.map((val) => val / norm);
}

/**
 * Computes vector dot-product between two equal-length arrays.
 */
export function dotProduct(a: number[], b: number[]): number {
  const len = Math.min(a.length, b.length);
  let sum = 0;
  for (let i = 0; i < len; i++) {
    sum += a[i] * b[i];
  }
  return sum;
}

/**
 * Calculates the Softmax Persona Distribution given an acoustic intent vector:
 *   P(Agent_i | Q) = exp(v_hat · W_i / tau) / sum_j exp(v_hat · W_j / tau)
 */
export function routePersonaByIntent(
  intentVector24d: number[],
  temperature = 0.35,
): SoftmaxRoutingDecision {
  const vHat = normalizeVector(intentVector24d);
  const profiles = Object.values(KNIGHT_ACOUSTIC_PROFILES);

  // Compute unnormalized logit = (vHat · W_i) / tau
  const logits: { profile: PersonaAcousticProfile; logit: number }[] = [];
  let maxLogit = Number.NEGATIVE_INFINITY;

  for (const profile of profiles) {
    const wNormalized = normalizeVector(profile.specializationVector24d);
    const dot = dotProduct(vHat, wNormalized);
    const logit = dot / temperature;
    logits.push({ profile, logit });
    if (logit > maxLogit) {
      maxLogit = logit;
    }
  }

  // Stable softmax calculation: exp(logit - maxLogit)
  let sumExp = 0;
  const expValues = logits.map(({ profile, logit }) => {
    const expVal = Math.exp(logit - maxLogit);
    sumExp += expVal;
    return { profile, expVal };
  });

  const probabilities: Record<string, number> = {};
  let bestProfile = profiles[0];
  let maxProb = -1;

  for (const { profile, expVal } of expValues) {
    const prob = expVal / (sumExp || 1);
    probabilities[profile.knightId] = Math.round(prob * 10000) / 10000;
    if (prob > maxProb) {
      maxProb = prob;
      bestProfile = profile;
    }
  }

  return {
    selectedKnightId: bestProfile.knightId,
    selectedPersona: bestProfile,
    confidence: Math.round(maxProb * 10000) / 10000,
    probabilities,
    acousticModulation: {
      basePitchHz: bestProfile.basePitchHz,
      pitchOffsetSemitones: bestProfile.pitchOffsetSemitones,
      formantShiftMultiplier: bestProfile.formantShiftMultiplier,
      speechCadenceWpm: bestProfile.speechCadenceWpm,
    },
    promptFramework: getPromptFrameworkForKnight(bestProfile.knightId),
    symbolectGlyph: `[⚙️ Persona=${bestProfile.knightId} | P=${(maxProb * 100).toFixed(1)}%]`,
  };
}
