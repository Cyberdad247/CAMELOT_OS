export {
  CHAPTERS,
  CHAPTER_COUNT,
  chapterAt,
  chapterById,
  cssRange,
  relaxed,
  sentinelOffsets,
} from './chapters.js';
export type { Chapter, ChapterId, LLevel, Stratum } from './chapters.js';

export type {
  GraphTransport,
  NodeKind,
  NodeState,
  RiskTier,
  VitalsSnapshot,
  WorldTreeEdge,
  WorldTreeGraphData,
  WorldTreeNode,
  WorldTreeProviderProps,
} from './data/transport.js';
export { emptyWorldTree, normalizeWorldTree } from './data/normalize.js';
export type { WorldTreeViewModel } from './data/normalize.js';

export { WorldTree } from './WorldTree.js';
export type { WorldTreeProps } from './WorldTree.js';
export { Inspector } from './stage/Inspector.js';
export type { InspectorProps } from './stage/Inspector.js';
export { CapabilityMatrix } from './forge/CapabilityMatrix.js';
export type { CapabilityRow } from './forge/CapabilityMatrix.js';
export { createHttpTransport } from './data/httpTransport.js';
export type { HttpTransportOptions } from './data/httpTransport.js';

export { TreeStage } from './stage/TreeStage.js';
export type { TreeStageProps } from './stage/TreeStage.js';
export { ChapterSentinels } from './stage/ChapterSentinels.js';
export type { ChapterSentinelsProps } from './stage/ChapterSentinels.js';
export { ChapterRail } from './rail/ChapterRail.js';
export type { ChapterRailProps } from './rail/ChapterRail.js';

export { useChapterObserver } from './hooks/useChapterObserver.js';
export { useReducedMotion } from './hooks/useReducedMotion.js';
export { respirationScale } from './hooks/useRespiration.js';
export { useTransport } from './hooks/useTransport.js';
export type { UseTransportResult } from './hooks/useTransport.js';

export { FORGE_METRICS, formatMetricValue, isNotWired } from './forge/metrics.js';
export type {
  ForgeMetric,
  ForgeMetricLabel,
  ForgeMetricWire,
  MetricTruthClass,
} from './forge/metrics.js';
export { TrunkWalk } from './forge/TrunkWalk.js';
export type { TrunkNode } from './forge/TrunkWalk.js';

export { TOKENS, TOKEN_CSS_VARS } from './tokens.generated.js';
export type { TokenName } from './tokens.generated.js';
