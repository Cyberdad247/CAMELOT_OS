import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CHAPTERS, chapterById } from './chapters.js';
import type { GraphTransport, VitalsSnapshot } from './data/transport.js';
import { useChapterObserver } from './hooks/useChapterObserver.js';
import { useReducedMotion } from './hooks/useReducedMotion.js';
import { useTransport } from './hooks/useTransport.js';
import { CapabilityMatrix } from './forge/CapabilityMatrix.js';
import { ChapterRail } from './rail/ChapterRail.js';
import { ChapterSentinels } from './stage/ChapterSentinels.js';
import { Inspector } from './stage/Inspector.js';
import { TreeStage } from './stage/TreeStage.js';

export interface WorldTreeProps {
  readonly transport: GraphTransport;
  readonly vitals?: VitalsSnapshot;
  readonly initialChapterId?: string;
  readonly className?: string;
}

function chapterIndexFromId(id: string | undefined): number {
  if (!id) return 0;
  const found = chapterById(id);
  return found ? found.index : 0;
}

export function WorldTree({ transport, vitals, initialChapterId, className }: WorldTreeProps) {
  // Hooks first — never after an early return (Camelot HUD law).
  const [activeChapter, setActiveChapter] = useState<number>(() =>
    chapterIndexFromId(initialChapterId),
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const id = new URLSearchParams(window.location.search).get('chapter');
    const idx = chapterIndexFromId(id ?? undefined);
    if (id && idx !== 0) setActiveChapter(idx);
  }, []);
  const { graph, status, error } = useTransport(transport);
  const reducedMotion = useReducedMotion();

  const sentinel0 = useRef<HTMLDivElement | null>(null);
  const sentinel1 = useRef<HTMLDivElement | null>(null);
  const sentinel2 = useRef<HTMLDivElement | null>(null);
  const sentinel3 = useRef<HTMLDivElement | null>(null);
  const sentinel4 = useRef<HTMLDivElement | null>(null);
  const sentinel5 = useRef<HTMLDivElement | null>(null);
  const sentinel6 = useRef<HTMLDivElement | null>(null);

  const sentinels = useMemo(
    () => [sentinel0, sentinel1, sentinel2, sentinel3, sentinel4, sentinel5, sentinel6],
    [],
  );

  const onChapter = useCallback((index: number) => {
    setActiveChapter((prev) => (prev === index ? prev : index));
  }, []);

  useChapterObserver(sentinels, onChapter);

  const onSelectChapter = useCallback(
    (index: number) => {
      setActiveChapter(index);
      const chapter = CHAPTERS[index];
      if (!chapter) return;
      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.set('chapter', chapter.id);
        window.history.replaceState(null, '', url.toString());
      }
      const el = document.getElementById(`wt-chapter-${chapter.id}`);
      if (el) el.scrollIntoView({ behavior: reducedMotion ? 'auto' : 'smooth', block: 'start' });
    },
    [reducedMotion],
  );

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onKeyDown = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null;
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === ']' || e.key === 'ArrowDown') {
        e.preventDefault();
        onSelectChapter(Math.min(CHAPTERS.length - 1, activeChapter + 1));
      } else if (e.key === '[' || e.key === 'ArrowUp') {
        e.preventDefault();
        onSelectChapter(Math.max(0, activeChapter - 1));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeChapter, onSelectChapter]);

  const rootClass = ['wt-root', reducedMotion ? 'is-reduced-motion' : '', className ?? '']
    .filter(Boolean)
    .join(' ');

  const vitalsLabel =
    vitals?.source === 'live' || vitals?.source === 'snapshot'
      ? `RAM ${vitals.ramMb ?? '—'} / ${vitals.ramCeilingMb ?? '—'} MB · CPU ${vitals.cpuPct ?? '—'}% · ${vitals.net ?? '—'}`
      : vitals?.source === 'simulated'
        ? 'SIMULATED VITALS (not live)'
        : 'VITALS: NOT WIRED';

  return (
    <div className={rootClass} data-active-chapter={activeChapter}>
      <a className="wt-skip-link" href="#wt-rail">
        Skip to chapter rail
      </a>

      <header className="wt-hud" aria-label="World Tree HUD">
        <div className="wt-hud-brand">
          <span className="wt-hud-sigil" aria-hidden="true">
            ◈
          </span>
          <span className="wt-hud-name">Camelot World Tree</span>
        </div>
        <div className="wt-hud-vitals" aria-label="Vitals">
          <span className={`wt-vitals-source source-${vitals?.source ?? 'unavailable'}`}>
            {(vitals?.source ?? 'unavailable').toUpperCase()}
          </span>
          <span className="wt-vitals-text">{vitalsLabel}</span>
        </div>
        <div className="wt-hud-status">
          <span className={`wt-status-pill status-${status}`}>{status}</span>
        </div>
      </header>

      <div className="wt-layout">
        <div className="wt-stage-wrap">
          <ChapterSentinels refs={sentinels} />
          <TreeStage activeChapter={activeChapter} />
        </div>
        <ChapterRail
          activeChapter={activeChapter}
          graph={graph}
          onSelectChapter={onSelectChapter}
        />
      </div>

      <Inspector activeChapter={activeChapter} graph={graph} />
      <CapabilityMatrix />

      <footer className="wt-footer" aria-label="Receipt ticker">
        <span className="wt-footer-left">NOT WIRED · no receipt stream</span>
        <span className="wt-footer-right">
          Chapter {CHAPTERS[activeChapter]?.numeral ?? 'I'} / VII
        </span>
      </footer>

      {status === 'error' ? (
        <output className="wt-error" aria-live="polite">
          Transport error: {error ?? 'unknown'}.
        </output>
      ) : null}
    </div>
  );
}
