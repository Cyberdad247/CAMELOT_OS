import { FORGE_METRICS, formatMetricValue } from './metrics.js';

export interface TrunkNode {
  readonly phase: number;
  readonly name: string;
  readonly state: 'not_wired' | 'unreached';
  readonly note: string;
}

const TRUNK_NODES: readonly TrunkNode[] = [
  {
    phase: 1,
    name: 'Sero.pre_hook',
    state: 'not_wired',
    note: 'Undefined in source (D-09). Blocked.',
  },
  { phase: 2, name: 'ResponseValidator.validate', state: 'not_wired', note: 'No substrate.' },
  { phase: 3, name: 'rescue_tool_call / retry_nudge', state: 'not_wired', note: 'No substrate.' },
  { phase: 4, name: 'StepEnforcer.check', state: 'not_wired', note: 'No substrate.' },
  { phase: 5, name: 'ErrorTracker.record', state: 'not_wired', note: 'No substrate.' },
  { phase: 6, name: 'ContextManager.budget_check', state: 'not_wired', note: 'No substrate.' },
  { phase: 7, name: 'RvmGate.check', state: 'not_wired', note: 'No substrate. RVM absent.' },
  { phase: 8, name: 'execute', state: 'not_wired', note: 'No substrate.' },
  {
    phase: 9,
    name: 'WitnessEmitter.emit',
    state: 'not_wired',
    note: 'No substrate. DSSE envelope not adopted.',
  },
];

export function TrunkWalk() {
  return (
    <section className="wt-forge-panel" aria-label="Forge trunk walk">
      <header className="wt-forge-header">
        <p className="wt-kicker">Plane 2 · Forge</p>
        <h3 className="wt-forge-title">Trunk Walk</h3>
        <p className="wt-forge-sub">Nine phases. Strict order. Absence renders as NOT WIRED.</p>
      </header>
      <ol className="wt-trunk-list">
        {TRUNK_NODES.map((node) => (
          <li key={node.phase} className={`wt-trunk-node is-${node.state}`}>
            <span className="wt-trunk-phase">{node.phase}</span>
            <span className="wt-trunk-name">{node.name}</span>
            <span className="wt-trunk-state">
              {node.state === 'not_wired' ? 'NOT WIRED' : 'UNREACHED'}
            </span>
            <span className="wt-trunk-note">{node.note}</span>
          </li>
        ))}
      </ol>
      <div className="wt-forge-metrics">
        <p className="wt-kicker">Metrics (wire names)</p>
        <ul className="wt-metric-list">
          {FORGE_METRICS.map((m) => (
            <li key={m.wire} className="wt-metric-row">
              <span className="wt-metric-label">{m.label}</span>
              <span className="wt-metric-wire">
                <code>{m.wire}</code>
              </span>
              <span className={`wt-metric-value truth-${m.truth}`}>{formatMetricValue(m)}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
