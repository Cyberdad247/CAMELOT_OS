import { forwardRef } from 'react';
import { CHAPTERS } from '../chapters.js';

export interface ChapterSentinelsProps {
  /** Refs in chapter order; each ref attaches to a 1px sentinel. */
  readonly refs: ReadonlyArray<React.RefObject<HTMLDivElement | null>>;
}

/**
 * Seven 1px sentinels placed at chapter boundaries. The only scroll-adjacent DOM.
 * They are invisible and aria-hidden; navigation uses the rail buttons.
 */
export const ChapterSentinels = forwardRef<HTMLDivElement, ChapterSentinelsProps>(
  function ChapterSentinels({ refs }, _ref) {
    return (
      <div className="wt-sentinels" aria-hidden="true">
        {CHAPTERS.map((chapter, i) => (
          <div key={chapter.id} ref={refs[i]} data-chapter={i} className="wt-sentinel" />
        ))}
      </div>
    );
  },
);
