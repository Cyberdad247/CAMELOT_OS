import { describe, expect, it } from 'vitest';
import {
  CANONICAL_VPS_ENDPOINT,
  CANONICAL_VPS_NODE,
  VPS_ENGINES,
  buildVoiceReceipt,
  planVoiceRender,
} from './omnivoice-router';
import {
  CANONICAL_VPS_HOST,
  CANONICAL_VPS_VOICE_PORT,
  getVoiceProfile,
  getVpsHubConfig,
  listVpsCapableKnights,
} from './voice-profile-registry';

describe('OmniVoice Router - Sovereign VPS Hub Integration', () => {
  it('correctly defines VPS engines and canonical endpoint coordinates', () => {
    expect(VPS_ENGINES).toContain('vps_audio_dsp_7680');
    expect(VPS_ENGINES).toContain('vps_vibevoice_realtime');
    expect(VPS_ENGINES).toContain('vps_sanotts');
    expect(VPS_ENGINES).toContain('vps_hermes_prime_voice');
    expect(CANONICAL_VPS_ENDPOINT).toBe('http://100.110.180.18:7680');
    expect(CANONICAL_VPS_NODE).toBe('vps-camelot-hub');
    expect(CANONICAL_VPS_HOST).toBe('100.110.180.18');
    expect(CANONICAL_VPS_VOICE_PORT).toBe(7680);
  });

  it('routes Sir Sonus to vps_sovereign_hub by default due to VPS native engine and vps_priority', () => {
    const plan = planVoiceRender({
      speakerId: 'sonus_narrator',
      text: 'Initiating Aoede S2S Multivoice duplex routing across the Tailscale mesh.',
      mode: 'podcast',
      destination: 'local_playback',
    });

    expect(plan.selectedTier).toBe('vps_sovereign_hub');
    expect(plan.selectedEngine).toBe('vps_audio_dsp_7680');
    expect(plan.estimatedCostUsd).toBe(0);
    expect(plan.requiresApproval).toBe(false);
    expect(plan.vpsTargetNode).toBe('vps-camelot-hub');
    expect(plan.vpsEndpoint).toContain('100.110.180.18:7680');
    expect(plan.reason).toContain('Zero cloud API cost');
  });

  it('routes Sir Boris to vps_sovereign_hub with vps_vibevoice_realtime engine', () => {
    const plan = planVoiceRender({
      speakerId: 'boris_architect',
      text: 'Brutalist frontend AST patches compiled and verified.',
      mode: 'single',
      destination: 'local_playback',
    });

    expect(plan.selectedTier).toBe('vps_sovereign_hub');
    expect(plan.selectedEngine).toBe('vps_vibevoice_realtime');
    expect(plan.estimatedCostUsd).toBe(0);
    expect(plan.requiresApproval).toBe(false);
    expect(plan.vpsTargetNode).toBe('vps-camelot-hub');
  });

  it('routes Sir Codex to vps_sovereign_hub with vps_vibevoice_realtime engine', () => {
    const plan = planVoiceRender({
      speakerId: 'codex_implementer',
      text: 'Kinetic WASM32 sandbox execution bounds verified.',
      mode: 'single',
      destination: 'local_playback',
    });

    expect(plan.selectedTier).toBe('vps_sovereign_hub');
    expect(plan.selectedEngine).toBe('vps_vibevoice_realtime');
    expect(plan.estimatedCostUsd).toBe(0);
    expect(plan.requiresApproval).toBe(false);
  });

  it('routes Anya Host to vps_sovereign_hub when preferVpsHub budget policy is set', () => {
    const plan = planVoiceRender({
      speakerId: 'anya_host',
      text: 'Anya Gate zero-entropy synthesis ready for dispatch.',
      mode: 'single',
      destination: 'local_playback',
      budget: {
        preferVpsHub: true,
      },
    });

    expect(plan.selectedTier).toBe('vps_sovereign_hub');
    expect(plan.estimatedCostUsd).toBe(0);
    expect(plan.vpsTargetNode).toBe('vps-camelot-hub');
    expect(plan.vpsEndpoint).toBe('http://100.110.180.18:7680/dsp/anya');
  });

  it('routes to vps_sovereign_hub when forceTier is explicitly specified', () => {
    const plan = planVoiceRender({
      speakerId: 'merlin_architect',
      text: 'Simulating multi-agent DAG execution trajectories.',
      mode: 'council',
      destination: 'local_playback',
      forceTier: 'vps_sovereign_hub',
    });

    expect(plan.selectedTier).toBe('vps_sovereign_hub');
    expect(plan.estimatedCostUsd).toBe(0);
    expect(plan.vpsTargetNode).toBe('vps-camelot-hub');
  });

  it('generates a full voice receipt including VPS node and endpoint coordinates', () => {
    const plan = planVoiceRender({
      speakerId: 'sonus_narrator',
      text: 'Broadcasting live audio stream from KVM563.',
      mode: 'single',
      destination: 'dashboard',
    });

    const receipt = buildVoiceReceipt(plan);
    expect(receipt.tier).toBe('vps_sovereign_hub');
    expect(receipt.knightId).toBe('sir_sonus');
    expect(receipt.engine).toBe('vps_audio_dsp_7680');
    expect(receipt.estimatedCostUsd).toBe(0);
    expect(receipt.vpsTargetNode).toBe('vps-camelot-hub');
    expect(receipt.vpsEndpoint).toBe('http://100.110.180.18:7680/dsp/sonus');
  });

  it('preserves cache hit behavior with zero generation', () => {
    const plan = planVoiceRender(
      {
        speakerId: 'sonus_narrator',
        text: 'Cached broadcast snippet.',
        mode: 'single',
        destination: 'local_playback',
      },
      true, // cacheHasKey
    );

    expect(plan.selectedTier).toBe('cache');
    expect(plan.selectedEngine).toBe('voice_cache');
    expect(plan.audioRef).toContain('cache://');
    expect(plan.estimatedCostUsd).toBe(0);
  });

  it('verifies VPS profile registration and discovery helpers', () => {
    const sonusConfig = getVpsHubConfig('sonus_narrator');
    expect(sonusConfig).toBeDefined();
    expect(sonusConfig?.vpsHost).toBe('100.110.180.18');
    expect(sonusConfig?.vpsPort).toBe(7680);
    expect(sonusConfig?.sovereignNode).toBe('vps-camelot-hub');

    const helioConfig = getVpsHubConfig('helio_sentinel');
    expect(helioConfig).toBeDefined();
    expect(helioConfig?.vpsPort).toBe(3001);

    const vpsKnights = listVpsCapableKnights();
    expect(vpsKnights).toContain('anya_omega');
    expect(vpsKnights).toContain('sir_sonus');
    expect(vpsKnights).toContain('sir_boris');
    expect(vpsKnights).toContain('sir_codex');
    expect(vpsKnights).toContain('sir_helio');
    expect(vpsKnights).toContain('sir_lukas');
  });

  it('verifies MediaPipe TTS integration and multi-persona streaming capabilities', async () => {
    const { LOCAL_ENGINES } = await import('./omnivoice-router');
    const { MediaPipeMultiPersonaEngine, splitIntoClauses, convertFloat32ToPcm16 } = await import(
      './mediapipe-tts-adapter'
    );

    expect(LOCAL_ENGINES).toContain('mediapipe_tts');

    // Clause splitting test
    const text =
      'Greetings Round Table. Initiating neural TTS pass! Are all nodes calibrated? Yes.';
    const clauses = splitIntoClauses(text);
    expect(clauses.length).toBe(4);
    expect(clauses[0]).toBe('Greetings Round Table.');
    expect(clauses[1]).toBe('Initiating neural TTS pass!');
    expect(clauses[2]).toBe('Are all nodes calibrated?');
    expect(clauses[3]).toBe('Yes.');

    // Float32 to PCM16 converter
    const f32 = new Float32Array([0.0, 1.0, -1.0, 0.5]);
    const pcm16 = convertFloat32ToPcm16(f32);
    expect(pcm16.length).toBe(4);
    expect(pcm16[0]).toBe(0);
    expect(pcm16[1]).toBe(32767);
    expect(pcm16[2]).toBe(-32768);

    // Multi-Persona engine test
    const engine = new MediaPipeMultiPersonaEngine();
    const switchRes = engine.switchSpeaker('merlin_omega');
    expect(switchRes.speakerId).toBe('merlin_scholar_en_gb');
    expect(switchRes.timbreReloadRequired).toBe(false);

    // Streaming synthesis test
    const chunks: any[] = [];
    const result = await engine.synthesizeStreaming(
      'Sir Boris reporting. Infrastructure nominal.',
      {
        speakerId: 'sir_boris',
        onChunk: (c) => chunks.push(c),
      },
    );

    expect(result.status).toBe('COMPLETED');
    expect(chunks.length).toBeGreaterThan(0);
    expect(chunks[0].sampleRate).toBe(24000);
    expect(chunks[0].speakerId).toBe('boris_brutalist_en_de');
  });
});
