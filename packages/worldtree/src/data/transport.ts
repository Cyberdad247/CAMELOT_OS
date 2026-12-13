import type { LLevel, Stratum } from '../chapters.js';

export type NodeState =
  | 'verified'
  | 'running'
  | 'approval_required'
  | 'degraded'
  | 'denied'
  | 'failed'
  | 'halted'
  | 'quarantined'
  | 'stale'
  | 'not_wired';

export type RiskTier = 'R1' | 'R2' | 'R3' | 'R4';
export type NodeKind = 'service' | 'gate' | 'brain' | 'store' | 'agent' | 'artifact';

export interface WorldTreeNode {
  readonly id: string;
  readonly label: string;
  readonly kind: NodeKind;
  readonly stratum: Stratum;
  readonly level: LLevel;
  readonly state: NodeState;
  readonly riskTier: RiskTier;
  readonly summary?: string;
  readonly parentId?: string;
  readonly proof?: string;
  readonly source?: string;
}

export interface WorldTreeEdge {
  readonly from: string;
  readonly to: string;
  readonly kind: 'flow' | 'control' | 'evidence' | 'dependency';
}

export interface WorldTreeGraphData {
  readonly nodes: readonly WorldTreeNode[];
  readonly edges: readonly WorldTreeEdge[];
  readonly version?: string;
  readonly generatedAt?: string;
}

export interface GraphTransport {
  fetchGraph(signal?: AbortSignal): Promise<WorldTreeGraphData>;
  subscribe?(onGraph: (graph: WorldTreeGraphData) => void): () => void;
}

export interface VitalsSnapshot {
  readonly cpuPct?: number;
  readonly ramMb?: number;
  readonly ramCeilingMb?: number;
  readonly net?: string;
  readonly source: 'live' | 'snapshot' | 'simulated' | 'unavailable';
  readonly observedAt?: string;
}

export interface WorldTreeProviderProps {
  readonly transport: GraphTransport;
  readonly vitals?: VitalsSnapshot;
  readonly initialChapterId?: string;
  readonly children?: React.ReactNode;
}
