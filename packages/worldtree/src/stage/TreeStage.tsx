import type { ReactNode } from 'react';
import type { Chapter } from '../chapters.js';
import { CHAPTERS } from '../chapters.js';

export interface TreeStageProps {
  readonly activeChapter: number;
  readonly children?: ReactNode;
}

/**
 * The scroll-timeline owner. Visual depth is driven by CSS (P1 adds keyframes);
 * this component renders the structural stage and chapter sections.
 */
export function TreeStage({ activeChapter, children }: TreeStageProps) {
  return (
    <div className="wt-track" aria-label="World Tree descent">
      <div className="wt-stage">
        <div className="wt-world">
          <div className="wt-sky wt-layer" aria-hidden="true" />
          <div className="wt-canopy wt-layer" aria-hidden="true">
            <div className="wt-canopy-crown" />
          </div>
          <div className="wt-trunk wt-layer" aria-hidden="true">
            <div className="wt-trunk-axis" />
          </div>
          <div className="wt-branches wt-layer" aria-hidden="true" />
          <div className="wt-roots wt-layer" aria-hidden="true" />
          <div className="wt-altitude-ruler" aria-hidden="true">
            <span className="wt-altitude-label">L7</span>
            <span className="wt-altitude-line" />
            <span className="wt-altitude-label">L5</span>
            <span className="wt-altitude-line" />
            <span className="wt-altitude-label">L3</span>
            <span className="wt-altitude-line" />
            <span className="wt-altitude-label">L0</span>
          </div>
          <div className="wt-stage-content">
            {CHAPTERS.map((chapter: Chapter, i: number) => (
              <section
                key={chapter.id}
                id={`wt-chapter-${chapter.id}`}
                className={[
                  'wt-chapter',
                  i === activeChapter ? 'is-active' : '',
                  chapter.stratum ? `stratum-${chapter.stratum}` : 'stratum-none',
                ]
                  .filter(Boolean)
                  .join(' ')}
                data-chapter={i}
                data-stratum={chapter.stratum ?? 'none'}
                aria-label={`Chapter ${chapter.numeral}: ${chapter.title}`}
              >
                <header className="wt-chapter-header">
                  <p className="wt-chapter-numeral">{chapter.numeral}</p>
                  <h2 className="wt-chapter-title">{chapter.title}</h2>
                  {chapter.levels.length > 0 ? (
                    <p className="wt-chapter-levels">{chapter.levels.join(' · ')}</p>
                  ) : null}
                </header>
                <p className="wt-chapter-summary">{chapter.summary}</p>
                {children}
              </section>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
