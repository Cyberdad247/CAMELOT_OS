// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import {
  KNIGHT_ACOUSTIC_PROFILES,
  getPromptFrameworkForKnight,
  parseSpeechMD,
  routePersonaByIntent,
} from './chameleon_handshake';

describe('Chameleon Handshake & Persona Framework Mapping', () => {
  it('maps Knight personas directly to APEE v6.1 prompt frameworks', () => {
    expect(getPromptFrameworkForKnight('SIR_CODEX').framework).toBe('PAL');
    expect(getPromptFrameworkForKnight('MERLIN_OMEGA').framework).toBe('ToT');
    expect(getPromptFrameworkForKnight('SIR_BORIS').framework).toBe('COSTAR');
    expect(getPromptFrameworkForKnight('ANYA_OMEGA').framework).toBe('Scaffolding');
    expect(getPromptFrameworkForKnight('SIR_HELIOS').framework).toBe('COSTAR');
    expect(getPromptFrameworkForKnight('UNKNOWN_KNIGHT').framework).toBe('CoT');
  });

  it('parses speech.md YAML frontmatter cleanly', () => {
    const raw = `---
base_pitch: 145.5
modulation_range: 12.0
pacing_rules: crisp and rapid
cultural_keywords:
  - chivalry
  - truth
rhythmic_vibe: staccato
---
# Living Notes
`;
    const schema = parseSpeechMD(raw);
    expect(schema.basePitch).toBe(145.5);
    expect(schema.modulationRange).toBe(12.0);
    expect(schema.pacingRules).toBe('crisp and rapid');
    expect(schema.rhythmicVibe).toBe('staccato');
  });

  it('routes persona and binds prompt framework', () => {
    const codexVector = KNIGHT_ACOUSTIC_PROFILES.SIR_CODEX.specializationVector24d;
    const decision = routePersonaByIntent(codexVector);
    expect(decision.selectedKnightId).toBe('SIR_CODEX');
    expect(decision.promptFramework.framework).toBe('PAL');
    expect(decision.promptFramework.grade).toBe(0.95);
  });
});
