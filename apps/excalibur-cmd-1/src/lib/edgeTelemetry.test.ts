// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { NodeRecord } from '../types';
import {
  EDGE_FALLBACK_NODES,
  applyEdgeNodeAction,
  createEdgeTelemetrySnapshot,
  loadNodesWithEdgeFallback,
} from './edgeTelemetry';

describe('edgeTelemetry', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  describe('createEdgeTelemetrySnapshot', () => {
    it('enforces the 4GB RAM ceiling and oscillates smoothly between 1280 and 1560 MB', () => {
      for (let tick = 0; tick < 25; tick += 1) {
        const snapshot = createEdgeTelemetrySnapshot(tick);
        expect(snapshot.ramCeilingMB).toBe(4096);
        expect(snapshot.ramUsageMB).toBeLessThan(4096);
        expect(snapshot.ramUsageMB).toBeGreaterThanOrEqual(1280);
        expect(snapshot.ramUsageMB).toBeLessThanOrEqual(1560);
        expect(snapshot.hardwareCeiling).toBe('4GB_RAM_STRICT');
        expect(snapshot.activeLeases).toBe(4);
        expect(snapshot.alerts).toEqual([]);
      }
    });
  });

  describe('loadNodesWithEdgeFallback', () => {
    it('returns live mode with fetched nodes when /api/nodes responds with a non-empty array', async () => {
      const liveNodes: NodeRecord[] = [
        {
          id: 'live-node-1',
          name: 'Live Gateway',
          ip: '100.64.0.10',
          status: 'online',
          load: 12.5,
          lastSeen: 1765200001000,
          coordinates: { x: 10, y: 20 },
        },
      ];

      const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: true,
        json: async () => liveNodes,
      } as Response);

      const result = await loadNodesWithEdgeFallback('https://edge.camelot.local');

      expect(fetchSpy).toHaveBeenCalledWith('https://edge.camelot.local/api/nodes');
      expect(result).toEqual({ nodes: liveNodes, mode: 'live' });
    });

    it('falls back to edge mode with EDGE_FALLBACK_NODES on 404 response', async () => {
      vi.spyOn(globalThis, 'fetch').mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({ error: 'Not Found' }),
      } as Response);

      const result = await loadNodesWithEdgeFallback();

      expect(result.mode).toBe('edge');
      expect(result.nodes).toEqual(EDGE_FALLBACK_NODES);
    });

    it('falls back to edge mode with EDGE_FALLBACK_NODES when fetch rejects', async () => {
      vi.spyOn(globalThis, 'fetch').mockRejectedValue(new Error('Network unavailable'));

      const result = await loadNodesWithEdgeFallback();

      expect(result.mode).toBe('edge');
      expect(result.nodes).toEqual(EDGE_FALLBACK_NODES);
    });
  });

  describe('applyEdgeNodeAction', () => {
    it('updates target node status and lastSeen cleanly for isolate, sync, and wake', () => {
      const isolated = applyEdgeNodeAction(EDGE_FALLBACK_NODES, 'vps-hub-kvm563', 'isolate');
      const isolatedNode = isolated.find((n) => n.id === 'vps-hub-kvm563');
      expect(isolatedNode?.status).toBe('isolated');
      expect(isolatedNode?.lastSeen).toBeGreaterThan(EDGE_FALLBACK_NODES[0].lastSeen);
      expect(isolated.find((n) => n.id === 's26-ultra-excalibur')?.status).toBe('ACTIVE');

      const syncing = applyEdgeNodeAction(isolated, 'vps-hub-kvm563', 'sync');
      const syncingNode = syncing.find((n) => n.id === 'vps-hub-kvm563');
      expect(syncingNode?.status).toBe('syncing');
      expect(syncingNode?.lastSeen).toBeGreaterThan(isolatedNode!.lastSeen);

      const woken = applyEdgeNodeAction(syncing, 'vps-hub-kvm563', 'wake');
      const wokenNode = woken.find((n) => n.id === 'vps-hub-kvm563');
      expect(wokenNode?.status).toBe('online');
      expect(wokenNode?.lastSeen).toBeGreaterThan(syncingNode!.lastSeen);
    });
  });
});
