import { describe, expect, it } from 'vitest';
import { resolveShellMode } from '../App';
import { getKnightsForHost } from './NodeInventory';

describe('Hermes-inspired Excalibur rail & classic shell', () => {
  it('groups Knights accurately under their host machines', () => {
    expect(getKnightsForHost('cybertronia')).toContain('LUKAS_Ω');
    expect(getKnightsForHost('cybertronia')).toContain('SIR_HELIOS');
    expect(getKnightsForHost('camelot-host (Hermes)')).toContain('HERMES_PRIME');
    expect(getKnightsForHost('vashawns-s26-ultra')).toContain('SIR_HEIMDALL');
  });

  it('activates classic zero-WebGL shell when ?shell=classic is passed', () => {
    expect(resolveShellMode({ search: '?shell=classic' })).toBe('classic');
    expect(resolveShellMode({ search: '?cartridge=excalibur-ecc&shell=CLASSIC' })).toBe('classic');
    expect(resolveShellMode({ search: '' })).toBe('standard');
  });
});
