import { CHAPTERS } from '../chapters.js';
import type { WorldTreeViewModel } from '../data/normalize.js';

export interface InspectorProps {
  readonly activeChapter: number;
  readonly graph: WorldTreeViewModel;
}

export function Inspector({ activeChapter, graph }: InspectorProps) {
  const chapter = CHAPTERS[activeChapter] ?? CHAPTERS[0];
  if (!chapter) return null;
  const nodes = chapter.stratum ? graph.byStratum[chapter.stratum] : [];
  return (
    <aside className="wt-inspector" aria-label="Inspector">
      <div className="wt-inspector-header">
        <p className="wt-inspector-kicker">Inspector</p>
        <h3 className="wt-inspector-title">
          {chapter.numeral} / {chapter.title}
        </h3>
        <p className="wt-inspector-meta">
          {chapter.stratum ? `Stratum: ${chapter.stratum}` : 'Stratum: none'} | Levels:{' '}
          {chapter.levels.length ? chapter.levels.join(', ') : 'none'}
        </p>
      </div>

      <div className="wt-inspector-body">
        <p className="wt-inspector-label">Nodes</p>
        {nodes.length > 0 ? (
          <ul className="wt-inspector-nodes">
            {nodes.map((n) => (
              <li key={n.id} className="wt-inspector-node">
                <span className={`wt-state-dot state-${n.state}`} aria-hidden="true" />
                <span className="wt-inspector-node-label">{n.label}</span>
                <span className="wt-inspector-node-state">{n.state}</span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="wt-inspector-empty">NOT WIRED - no nodes for this chapter.</p>
        )}

        <p className="wt-inspector-label">Actions</p>
        <div className="wt-inspector-actions">
          <button type="button" className="wt-action" disabled aria-disabled="true">
            Approve (NOT WIRED)
          </button>
          <button type="button" className="wt-action" disabled aria-disabled="true">
            Open receipt (NOT WIRED)
          </button>
        </div>
        <p className="wt-inspector-note">
          State renders as <code>state &larr; evidence</code>. No action is available without a
          wired capability handle.
        </p>
      </div>
    </aside>
  );
}
