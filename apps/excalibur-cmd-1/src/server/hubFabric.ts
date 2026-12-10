// SPDX-License-Identifier: MIT
// VPS Hub fabric: one source of truth for where Hermes, Bifrost, the mesh, and
// the Omni-Router live. Default scope is the hub; a different node is used only
// when explicitly named (query `?node=`), never by silent localhost probing.
import express, { type Router } from 'express';
import { HERMES_HOST, HERMES_AGENT_PORT, probeTcpPort } from './vpsHermes';

export type FabricScope = 'VPS_HUB' | 'NODE';

export interface FabricNode {
  id: string;
  label: string;
  host: string;
  scope: FabricScope;
}

export interface FabricLeg {
  id: string;
  name: string;
  port: number;
  stack: string;
}

export const FABRIC_LEGS: FabricLeg[] = [
  { id: 'hermes_dashboard', name: 'Hermes Dashboard', port: 80, stack: 'Nginx + React' },
  { id: 'hermes_agent', name: 'Hermes Agent', port: HERMES_AGENT_PORT, stack: 'OpenAI gateway' },
  { id: 'bifrost', name: 'Bifrost Bridge', port: 3001, stack: 'Go sidecar' },
  { id: 'mesh', name: 'Bifrost Mesh', port: 8095, stack: 'Bifrost fabric' },
  { id: 'omni_router', name: 'Omni-Router', port: 20128, stack: 'Rust 9Router policy' },
  { id: 'excalibur', name: 'Excalibur Surface', port: 3010, stack: 'Node + TypeScript' },
];

const FABRIC_NODES: Record<string, FabricNode> = {
  'vps-hub': {
    id: 'vps-hub',
    label: 'VPS Hub KVM563',
    host: (process.env.CAMELOT_HUB_HOST || HERMES_HOST).trim(),
    scope: 'VPS_HUB',
  },
  cybertronia: {
    id: 'cybertronia',
    label: 'Cybertronia Edge Node',
    host: (process.env.CAMELOT_CYBERTRONIA_HOST || '100.118.224.52').trim(),
    scope: 'NODE',
  },
  's26-ultra': {
    id: 's26-ultra',
    label: 'Galaxy S26 Ultra',
    host: (process.env.CAMELOT_S26_HOST || '100.106.246.126').trim(),
    scope: 'NODE',
  },
};

export const DEFAULT_FABRIC_NODE = 'vps-hub';

export function listFabricNodes(): FabricNode[] {
  return Object.values(FABRIC_NODES);
}

export function resolveFabricNode(nodeId?: string): FabricNode {
  const id = (nodeId || DEFAULT_FABRIC_NODE).trim().toLowerCase();
  const node = FABRIC_NODES[id];
  if (!node) {
    throw new Error(`UNKNOWN_NODE:${id}`);
  }
  return node;
}

export type FabricProbe = (
  host: string,
  port: number,
  timeoutMs?: number,
) => Promise<{ reachable: boolean; rtt_ms: number | null }>;

export interface FabricLegStatus extends FabricLeg {
  host: string;
  url: string;
  reachable: boolean;
  rtt_ms: number | null;
}

export async function probeFabric(
  nodeId?: string,
  probe: FabricProbe = probeTcpPort,
): Promise<{
  ok: boolean;
  scope: FabricScope;
  node: FabricNode;
  up_count: number;
  total_legs: number;
  legs: FabricLegStatus[];
  native: {
    pentad: string[];
    vulkan: { probe: string; rune: string };
    lang_gate: string;
  };
  checked_utc: string;
}> {
  const node = resolveFabricNode(nodeId);
  const legs = await Promise.all(
    FABRIC_LEGS.map(async (leg) => {
      const result = await probe(node.host, leg.port, 1200);
      return {
        ...leg,
        host: node.host,
        url: `http://${node.host}:${leg.port}`,
        reachable: result.reachable,
        rtt_ms: result.rtt_ms,
      };
    }),
  );
  const upCount = legs.filter((leg) => leg.reachable).length;

  return {
    ok: upCount > 0,
    scope: node.scope,
    node,
    up_count: upCount,
    total_legs: legs.length,
    legs,
    native: {
      pentad: ['Rust', 'Go', 'Zig', 'C++20', 'Mojo'],
      vulkan: { probe: '01_KERNEL/core/vulkan/vulkan_probe.cpp', rune: '//VULKAN' },
      lang_gate: 'crates/camelot-lang-gate',
    },
    checked_utc: new Date().toISOString(),
  };
}

export function createHubFabricRouter(probe: FabricProbe = probeTcpPort): Router {
  const router = express.Router();

  router.get('/targets', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      ok: true,
      default_node: DEFAULT_FABRIC_NODE,
      nodes: listFabricNodes(),
      legs: FABRIC_LEGS,
    });
  });

  router.get('/status', async (req, res) => {
    const nodeId = typeof req.query.node === 'string' ? req.query.node : undefined;
    try {
      const status = await probeFabric(nodeId, probe);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json(status);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (message.startsWith('UNKNOWN_NODE:')) {
        res.status(400).json({
          ok: false,
          error: 'UNKNOWN_NODE',
          allowed: listFabricNodes().map((node) => node.id),
        });
        return;
      }
      res.status(500).json({ ok: false, error: message });
    }
  });

  return router;
}

export const hubFabricRouter = createHubFabricRouter();
