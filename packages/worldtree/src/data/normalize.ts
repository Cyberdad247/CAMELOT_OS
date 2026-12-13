import type { WorldTreeGraphData, WorldTreeNode } from './transport.js';
import type { Stratum } from '../chapters.js';

export interface WorldTreeViewModel {
  readonly nodes: readonly WorldTreeNode[];
  readonly edges: WorldTreeGraphData['edges'];
  readonly byStratum: Readonly<Record<Stratum, readonly WorldTreeNode[]>>;
  readonly byId: ReadonlyMap<string, WorldTreeNode>;
  readonly version?: string;
  readonly generatedAt?: string;
}

const EMPTY: Readonly<Record<Stratum, readonly WorldTreeNode[]>> = {
  apex: [],
  brains: [],
  ouroboros: [],
  rivers: [],
};

export function normalizeWorldTree(data: WorldTreeGraphData): WorldTreeViewModel {
  const byId = new Map<string, WorldTreeNode>();
  const grouped: Record<Stratum, WorldTreeNode[]> = {
    apex: [],
    brains: [],
    ouroboros: [],
    rivers: [],
  };

  for (const node of data.nodes) {
    byId.set(node.id, node);
    grouped[node.stratum].push(node);
  }

  return {
    nodes: data.nodes,
    edges: data.edges,
    byStratum: grouped,
    byId,
    version: data.version,
    generatedAt: data.generatedAt,
  };
}

export function emptyWorldTree(): WorldTreeViewModel {
  return {
    nodes: [],
    edges: [],
    byStratum: EMPTY,
    byId: new Map(),
  };
}
