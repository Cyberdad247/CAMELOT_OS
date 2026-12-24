// SPDX-License-Identifier: MIT

import { describe, expect, it } from 'vitest';
import { VpsMaxHubEngine, isSafeHttpsOrMeshUrl } from './vpsmax_hub';

describe('Camelot VPSMAX Hub Engine', () => {
  it('blocks cloud metadata, wildcard, and link-local SSRF URLs', () => {
    expect(isSafeHttpsOrMeshUrl('http://169.254.169.254/latest/meta-data')).toBe(false);
    expect(isSafeHttpsOrMeshUrl('http://metadata.google.internal/computeMetadata/v1')).toBe(false);
    expect(isSafeHttpsOrMeshUrl('http://0.0.0.0:3001')).toBe(false);
    expect(isSafeHttpsOrMeshUrl('file:///etc/passwd')).toBe(false);

    expect(isSafeHttpsOrMeshUrl('http://100.110.180.18:3001')).toBe(true);
    expect(isSafeHttpsOrMeshUrl('https://camelot-os.dev/vpsmax')).toBe(true);
  });

  it('tracks authority epoch, sync sequence, and RAM governance ceilings', () => {
    const engine = new VpsMaxHubEngine({
      getNodes: () => [
        {
          id: 'vps-camelot-hub',
          name: 'vps-camelot-hub',
          ip: '100.110.180.18',
          role: 'Camelot-OS Hub',
          status: 'ACTIVE',
          governingKnight: 'HERMES_PRIME',
        },
      ],
    });

    const initial = engine.getState();
    expect(initial.hubId).toBe('CAMELOT_VPSMAX_HUB');
    expect(initial.startupKnight).toBe('SIR_HELIOS');
    expect(initial.middleware).toBe('ANYA_OMEGA_L7_GATE');
    expect(initial.ramGovernance.nodeCeilingMb).toBe(4096);
    expect(initial.ramGovernance.serverCeilingMb).toBe(8192);
    expect(initial.nodes).toHaveLength(1);
    expect(initial.upstreamRemotes.length).toBeGreaterThanOrEqual(5);

    const receipt = engine.sync({ relayUrl: 'http://100.110.180.18:3001', bumpEpoch: true });
    expect(receipt.synced).toBe(true);
    expect(receipt.authorityEpoch).toBe(2);
    expect(receipt.syncSequence).toBe(2);
    expect(receipt.reconcileState).toBe('RELAY_SYNCED');
    expect(receipt.receiptHash).toHaveLength(12);

    const snap = engine.createSnapshot('pre-release-verified');
    expect(snap.id).toMatch(/^snap_[a-f0-9]{12}$/);
    expect(engine.getState().snapshots[0]?.label).toBe('pre-release-verified');
  });

  it('rejects unsafe relay URLs during sync', () => {
    const engine = new VpsMaxHubEngine();
    expect(() => engine.sync({ relayUrl: 'http://169.254.169.254/' })).toThrow('UNSAFE_RELAY_URL');
  });
});
