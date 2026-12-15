export interface CapabilityRow {
  readonly id: string;
  readonly capability: string;
  readonly status: 'NOT_WIRED' | 'PLANNED' | 'DENIED';
  readonly note: string;
}

const ROWS: readonly CapabilityRow[] = [
  {
    id: 'graph.transport.http',
    capability: 'GraphTransport (HTTP)',
    status: 'NOT_WIRED',
    note: 'No browser-safe Ledger/graph read endpoint wired. Host must inject transport.',
  },
  {
    id: 'graph.transport.sse',
    capability: 'GraphTransport (SSE receipts)',
    status: 'NOT_WIRED',
    note: 'No receipt stream endpoint wired.',
  },
  {
    id: 'forge.witness',
    capability: 'Forge witness / RVM gate',
    status: 'NOT_WIRED',
    note: 'RVM/WitnessEmitter/StepEnforcer absent; do not render counts.',
  },
  {
    id: 'approvals.hitl',
    capability: 'HITL approvals',
    status: 'NOT_WIRED',
    note: 'No capability handle. Actions remain disabled until wired.',
  },
];

export function CapabilityMatrix() {
  return (
    <section className="wt-capability-matrix" aria-label="Capability matrix">
      <p className="wt-inspector-kicker">P0.5 Surface</p>
      <h3 className="wt-inspector-title">Capability Matrix / Residual Risk</h3>
      <p className="wt-inspector-note">
        Absence renders as <code>NOT WIRED</code>. No simulated counts.
      </p>
      <div className="wt-cap-table" role="table" aria-label="Capabilities">
        <div className="wt-cap-row wt-cap-head" role="row">
          <span role="columnheader">Capability</span>
          <span role="columnheader">Status</span>
          <span role="columnheader">Note</span>
        </div>
        {ROWS.map((row) => (
          <div key={row.id} className="wt-cap-row" role="row">
            <span role="cell">{row.capability}</span>
            <span role="cell" className={`wt-cap-status status-${row.status.toLowerCase()}`}>
              {row.status}
            </span>
            <span role="cell">{row.note}</span>
          </div>
        ))}
      </div>
    </section>
  );
}
