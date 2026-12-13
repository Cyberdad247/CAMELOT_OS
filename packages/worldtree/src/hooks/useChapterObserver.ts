import { useEffect } from 'react';
import type { RefObject } from 'react';

/**
 * Observes chapter sentinel elements and reports the active chapter index.
 * Fires at most ~2 times per sentinel per full descent — never per scroll frame.
 *
 * rootMargin creates a narrow "trip line" near the viewport middle with a small
 * fringe for hysteresis: the line crossed to become active is wider than a
 * single-pixel boundary, so slow scrubs do not flicker.
 */
export function useChapterObserver(
  sentinels: ReadonlyArray<RefObject<HTMLElement | null>>,
  onChapter: (index: number) => void,
): void {
  useEffect(() => {
    if (typeof IntersectionObserver === 'undefined') return;

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting) continue;
          const raw = (entry.target as HTMLElement).dataset.chapter;
          if (raw === undefined) continue;
          const index = Number(raw);
          if (Number.isFinite(index)) onChapter(index);
        }
      },
      {
        // Mid-viewport trip line with 24px fringe (hysteresis without a constant).
        rootMargin: '-48% 0px -48% 0px',
        threshold: 0,
      },
    );

    for (const ref of sentinels) {
      if (ref.current) io.observe(ref.current);
    }

    return () => io.disconnect();
  }, [sentinels, onChapter]);
}
