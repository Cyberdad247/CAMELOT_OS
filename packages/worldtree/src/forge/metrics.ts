/**
 * Forge metric contract (UIUX-SCOPE §7.4, FORGE-INTEGRATION §8.1 v1.2).
 *
 * Wire names are Prometheus snake_case. Dotted names exist ONLY as OTel
 * attribute keys / display labels — never as the emitted metric name.
 *
 * Naming discipline does not license fabrication: an unwired metric renders
 * NOT WIRED in the UI, never 0.
 */

export type ForgeMetricWire =
  | 'forge_guardrail_rescue_total'
  | 'forge_guardrail_retry_nudge_total'
  | 'forge_guardrail_step_nudge_total'
  | 'forge_guardrail_abort_total'
  | 'forge_compact_events_total'
  | 'forge_compact_user_content_refusals_total'
  | 'forge_context_pressure_ratio'
  | 'forge_loop_iterations_per_task'
  | 'forge_rvm_denials_total'
  | 'forge_witness_emit_failures_total';

export type ForgeMetricLabel =
  | 'rescue'
  | 'retry nudge'
  | 'step nudge'
  | 'abort'
  | 'compaction'
  | 'user-content refusals'
  | 'context pressure'
  | 'iterations / task'
  | 'capability denials'
  | 'witness failures';

export type MetricTruthClass = 'live' | 'snapshot' | 'not_wired';

export interface ForgeMetric {
  readonly wire: ForgeMetricWire;
  readonly label: ForgeMetricLabel;
  readonly otelAttribute: string;
  readonly kind: 'counter' | 'gauge' | 'histogram';
  readonly truth: MetricTruthClass;
  readonly value?: number;
  readonly observedAt?: string;
}

export const FORGE_METRICS: readonly ForgeMetric[] = [
  {
    wire: 'forge_guardrail_rescue_total',
    label: 'rescue',
    otelAttribute: 'forge.guardrail.rescue',
    kind: 'counter',
    truth: 'not_wired',
  },
  {
    wire: 'forge_guardrail_retry_nudge_total',
    label: 'retry nudge',
    otelAttribute: 'forge.guardrail.retry_nudge',
    kind: 'counter',
    truth: 'not_wired',
  },
  {
    wire: 'forge_guardrail_step_nudge_total',
    label: 'step nudge',
    otelAttribute: 'forge.guardrail.step_nudge',
    kind: 'counter',
    truth: 'not_wired',
  },
  {
    wire: 'forge_guardrail_abort_total',
    label: 'abort',
    otelAttribute: 'forge.guardrail.abort',
    kind: 'counter',
    truth: 'not_wired',
  },
  {
    wire: 'forge_compact_events_total',
    label: 'compaction',
    otelAttribute: 'forge.compact.events',
    kind: 'counter',
    truth: 'not_wired',
  },
  {
    wire: 'forge_compact_user_content_refusals_total',
    label: 'user-content refusals',
    otelAttribute: 'forge.compact.user_content_refusals',
    kind: 'counter',
    truth: 'not_wired',
  },
  {
    wire: 'forge_context_pressure_ratio',
    label: 'context pressure',
    otelAttribute: 'forge.context.pressure',
    kind: 'gauge',
    truth: 'not_wired',
  },
  {
    wire: 'forge_loop_iterations_per_task',
    label: 'iterations / task',
    otelAttribute: 'forge.loop.iterations',
    kind: 'histogram',
    truth: 'not_wired',
  },
  {
    wire: 'forge_rvm_denials_total',
    label: 'capability denials',
    otelAttribute: 'forge.rvm.denials',
    kind: 'counter',
    truth: 'not_wired',
  },
  {
    wire: 'forge_witness_emit_failures_total',
    label: 'witness failures',
    otelAttribute: 'forge.witness.emit_failures',
    kind: 'counter',
    truth: 'not_wired',
  },
] as const;

export function isNotWired(metric: ForgeMetric): boolean {
  return metric.truth === 'not_wired';
}

export function formatMetricValue(metric: ForgeMetric): string {
  if (metric.truth === 'not_wired') return 'NOT WIRED';
  if (metric.value === undefined) return '—';
  return String(metric.value);
}
