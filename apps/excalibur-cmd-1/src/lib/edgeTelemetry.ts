import type { NodeRecord, TelemetryData } from '../types';

const BASE_TIMESTAMP = 1765200000000;

export const EDGE_FALLBACK_NODES: NodeRecord[] = [
  {
    id: 'vps-hub-kvm563',
    name: 'VPS Hub (KVM563) · Hermes OS',
    ip: '100.110.180.18',
    status: 'online',
    load: 24.2,
    lastSeen: BASE_TIMESTAMP,
    coordinates: { x: 52, y: 34 },
  },
  {
    id: 's26-ultra-excalibur',
    name: 'S26 Ultra · Excalibur Sentinel',
    ip: '100.106.246.126',
    status: 'ACTIVE',
    load: 18.6,
    lastSeen: BASE_TIMESTAMP,
    coordinates: { x: 28, y: 46 },
  },
  {
    id: 'cybertronia-core',
    name: 'Cybertronia · Primary Orchestrator',
    ip: '100.118.224.52',
    status: 'online',
    load: 31.4,
    lastSeen: BASE_TIMESTAMP,
    coordinates: { x: 44, y: 58 },
  },
  {
    id: 'lakisha-voice-os',
    name: 'Lakisha · OmniVoice DSP Host',
    ip: '100.100.155.55',
    status: 'online',
    load: 14.8,
    lastSeen: BASE_TIMESTAMP,
    coordinates: { x: 70, y: 42 },
  },
];

const RAM_CEILING_MB = 4096;
const RAM_MIN_MB = 1280;
const RAM_MAX_MB = 1560;
const RAM_MID_MB = (RAM_MIN_MB + RAM_MAX_MB) / 2;
const RAM_AMPLITUDE_MB = (RAM_MAX_MB - RAM_MIN_MB) / 2;

export function createEdgeTelemetrySnapshot(tick?: number): TelemetryData {
  const phase =
    typeof tick === 'number' && Number.isFinite(tick) ? tick : Math.floor(Date.now() / 1000);

  const ramUsageMB = Math.round(RAM_MID_MB + RAM_AMPLITUDE_MB * Math.sin(phase * 0.35));
  const ramPercent = Number(((ramUsageMB / RAM_CEILING_MB) * 100).toFixed(1));
  const globalLoad = Number((22.25 + 4.5 * Math.cos(phase * 0.25)).toFixed(1));
  const networkEgress = Number((148 + 26 * Math.sin(phase * 0.5)).toFixed(1));
  const madvReclaimedMB = Math.round(192 + 32 * Math.cos(phase * 0.35));

  return {
    timestamp: Date.now(),
    globalLoad,
    activeLeases: 4,
    networkEgress,
    ramUsageMB,
    ramCeilingMB: RAM_CEILING_MB,
    ramPercent,
    madvReclaimedMB,
    hardwareCeiling: '4GB_RAM_STRICT',
    alerts: [],
  };
}

function cloneFallbackNodes(): NodeRecord[] {
  return EDGE_FALLBACK_NODES.map((node) => ({
    ...node,
    coordinates: node.coordinates ? { ...node.coordinates } : undefined,
  }));
}

export async function loadNodesWithEdgeFallback(
  apiBase?: string,
): Promise<{ nodes: NodeRecord[]; mode: 'live' | 'edge' }> {
  const normalizedBase = (apiBase || '').replace(/\/+$/, '');
  const endpoint = `${normalizedBase}/api/nodes`;

  try {
    const response = await fetch(endpoint);
    if (!response.ok) {
      return { nodes: cloneFallbackNodes(), mode: 'edge' };
    }

    const payload: unknown = await response.json();
    if (!Array.isArray(payload) || payload.length === 0) {
      return { nodes: cloneFallbackNodes(), mode: 'edge' };
    }

    return { nodes: payload as NodeRecord[], mode: 'live' };
  } catch {
    return { nodes: cloneFallbackNodes(), mode: 'edge' };
  }
}

const ACTION_STATUS_MAP: Record<string, NodeRecord['status']> = {
  isolate: 'isolated',
  sync: 'syncing',
  reboot: 'online',
  wake: 'online',
  restore: 'online',
};

export function applyEdgeNodeAction(nodes: NodeRecord[], id: string, action: string): NodeRecord[] {
  const nextStatus = ACTION_STATUS_MAP[action.trim().toLowerCase()];
  const now = Date.now();

  return nodes.map((node) => {
    if (node.id !== id) {
      return node;
    }

    return {
      ...node,
      status: nextStatus ?? node.status,
      lastSeen: Math.max(now, node.lastSeen + 1),
    };
  });
}
