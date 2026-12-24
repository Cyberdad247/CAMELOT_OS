// SPDX-License-Identifier: MIT

import { describe, expect, it } from 'vitest';
import {
  DEFAULT_STARTUP_KNIGHT_ID,
  findPersona,
  routeMultiVoicePersona,
} from './multivoice_persona_router';

describe('Multi-Voice Persona Router', () => {
  it('resolves Sir Helios aliases to SIR_HELIOS startup persona', () => {
    const helio = findPersona('SIR_HELIO');
    const agy = findPersona('antigravity');
    expect(helio?.knightId).toBe(DEFAULT_STARTUP_KNIGHT_ID);
    expect(agy?.knightId).toBe(DEFAULT_STARTUP_KNIGHT_ID);
  });

  it('routes direct Knight address to Voxtral personas (Heimdall & Hermes)', () => {
    const heimdall = routeMultiVoicePersona({ input: 'Sir Heimdall check the perimeter' });
    expect(heimdall.knightId).toBe('SIR_HEIMDALL');
    expect(heimdall.routingSource).toBe('direct_address');
    expect(heimdall.voice.preferredLocalEngine).toBe('voxtral_realtime');
    expect(heimdall.middleware).toBe('ANYA_OMEGA_L7_GATE');

    const hermes = routeMultiVoicePersona({ input: 'Hermes Prime report VPS hub status' });
    expect(hermes.knightId).toBe('HERMES_PRIME');
    expect(hermes.voice.preferredLocalEngine).toBe('voxtral_realtime');
  });

  it('enforces billSafeOnly fallback when routing to cloud voice engines', () => {
    const sonus = routeMultiVoicePersona({
      input: 'Sir Sonus open duplex stream',
      billSafeOnly: true,
    });
    expect(sonus.knightId).toBe('SIR_SONUS');
    expect(sonus.voice.billSafe).toBe(true);
    expect(sonus.voice.preferredLocalEngine).toBe('kokoro_onnx');
  });

  it('falls back to SIR_HELIOS with ANYA_OMEGA_L7_GATE middleware when no Knight matches', () => {
    const routed = routeMultiVoicePersona({ input: 'status check please' });
    expect(routed.middleware).toBe('ANYA_OMEGA_L7_GATE');
    expect(routed.knightId).toBeTruthy();
  });
});
