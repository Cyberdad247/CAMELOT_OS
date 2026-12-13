'use client';

import { WorldTree } from '@camelot/worldtree';
import type { GraphTransport, WorldTreeGraphData } from '@camelot/worldtree';
import '@camelot/worldtree/tokens.css';
import '@camelot/worldtree/worldtree.css';

const STATIC_GRAPH: WorldTreeGraphData = {
  version: 'p0-static',
  generatedAt: '2026-12-13T00:00:00Z',
  nodes: [
    {
      id: 'apex.throne',
      label: 'Throne Room',
      kind: 'gate',
      stratum: 'apex',
      level: 'L7',
      state: 'not_wired',
      riskTier: 'R4',
      summary: 'Intent and governance. Static placeholder until a live transport is wired.',
    },
    {
      id: 'brains.council',
      label: 'Twin Brains Council',
      kind: 'brain',
      stratum: 'brains',
      level: 'L5',
      state: 'not_wired',
      riskTier: 'R3',
      summary: 'Reasoning plane. Static placeholder.',
    },
    {
      id: 'ouroboros.forge',
      label: 'Forge Loop',
      kind: 'service',
      stratum: 'ouroboros',
      level: 'L4',
      state: 'not_wired',
      riskTier: 'R3',
      summary: 'Reliability loop. Static placeholder.',
    },
    {
      id: 'rivers.ledger',
      label: 'Evidence Rivers',
      kind: 'store',
      stratum: 'rivers',
      level: 'L2',
      state: 'not_wired',
      riskTier: 'R2',
      summary: 'Receipt/evidence plane. Static placeholder.',
    },
  ],
  edges: [
    { from: 'apex.throne', to: 'brains.council', kind: 'control' },
    { from: 'brains.council', to: 'ouroboros.forge', kind: 'control' },
    { from: 'ouroboros.forge', to: 'rivers.ledger', kind: 'evidence' },
  ],
};

const staticTransport: GraphTransport = {
  async fetchGraph() {
    return STATIC_GRAPH;
  },
};

export default function WorldTreePage() {
  return (
    <main>
      <WorldTree
        transport={staticTransport}
        initialChapterId="overture"
        vitals={{ source: 'unavailable' }}
      />
    </main>
  );
}
