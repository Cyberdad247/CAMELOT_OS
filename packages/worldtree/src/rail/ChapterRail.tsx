import { CHAPTERS } from '../chapters.js';
import type { WorldTreeViewModel } from '../data/normalize.js';

export interface ChapterRailProps {
  readonly activeChapter: number;
  readonly graph: WorldTreeViewModel;
  readonly onSelectChapter: (index: number) => void;
}

export function ChapterRail({ activeChapter, graph, onSelectChapter }: ChapterRailProps) {
  return (
    <aside className="wt-rail" id="wt-rail" aria-label="Chapter rail">
      <div className="wt-rail-header">
        <p className="wt-rail-kicker">World Tree</p>
        <p className="wt-rail-title">Descent Index</p>
        <p className="wt-rail-meta" aria-live="polite">
          {CHAPTERS[activeChapter]?.numeral ?? 'I'} / VII
        </p>
      </div>

      <nav className="wt-rail-nav" aria-label="Chapters">
        <ol className="wt-rail-list">
          {CHAPTERS.map((chapter, i) => {
            const active = i === activeChapter;
            const nodes = chapter.stratum ? graph.byStratum[chapter.stratum] : [];
            return (
              <li key={chapter.id} className="wt-rail-item">
                <button
                  type="button"
                  className={['wt-rail-button', active ? 'is-active' : '']
                    .filter(Boolean)
                    .join(' ')}
                  aria-current={active ? 'step' : undefined}
                  aria-label={`Chapter ${chapter.numeral}: ${chapter.title}`}
                  onClick={() => onSelectChapter(i)}
                >
                  <span className="wt-rail-numeral">{chapter.numeral}</span>
                  <span className="wt-rail-name">{chapter.title}</span>
                </button>
                {active ? (
                  <div className="wt-rail-detail">
                    <p className="wt-rail-summary">{chapter.summary}</p>
                    {nodes.length > 0 ? (
                      <ul className="wt-rail-nodes" aria-label={`Nodes in ${chapter.title}`}>
                        {nodes.map((node) => (
                          <li key={node.id} className="wt-rail-node">
                            <span
                              className={`wt-state-dot state-${node.state}`}
                              aria-hidden="true"
                            />
                            <span className="wt-rail-node-label">{node.label}</span>
                            <span className="wt-rail-node-state">{node.state}</span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="wt-rail-empty">No live nodes wired.</p>
                    )}
                  </div>
                ) : null}
              </li>
            );
          })}
        </ol>
      </nav>

      <div className="wt-rail-footer">
        <p className="wt-rail-footnote">
          States render as <code>state &larr; evidence</code>. Absence renders as <code>NOT WIRED</code>.
        </p>
      </div>
    </aside>
  );
}
