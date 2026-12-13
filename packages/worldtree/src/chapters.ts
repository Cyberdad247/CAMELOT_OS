import { CHAPTER_DATA } from './chapters.generated.js';

export type Stratum = 'apex' | 'brains' | 'ouroboros' | 'rivers';
export type LLevel = 'L0' | 'L1' | 'L2' | 'L3' | 'L4' | 'L5' | 'L6' | 'L7';

export interface Chapter {
  readonly index: number; // 0-based
  readonly numeral: string; // 'I' … 'VII'
  readonly id: string; // slug used in ?chapter=
  readonly title: string;
  readonly stratum: Stratum | null; // null for I, II, VII
  readonly range: readonly [number, number]; // 0 → 1
  readonly levels: readonly LLevel[];
  readonly accentToken: string; // CSS var name, never raw hex
  readonly summary: string; // rail prose, ≤ 240 chars
}

// Single source of truth: tokens/tokens.json -> scripts/build-tokens.mjs -> chapters.generated.ts
export const CHAPTERS: readonly Chapter[] = CHAPTER_DATA as unknown as readonly Chapter[];

export type ChapterId = (typeof CHAPTERS)[number]['id'];

/** '0% 6%' — derived from `range`, for CSS animation-range / keyframe stops. */
export function cssRange(c: Chapter): `${number}% ${number}%` {
  return `${c.range[0] * 100}% ${c.range[1] * 100}%`;
}

/** Sentinel positions as viewport-relative percentages for IntersectionObserver placement. */
export function sentinelOffsets(): readonly number[] {
  return CHAPTERS.map((c) => c.range[0] * 100);
}

/** Which chapter owns progress p in [0,1]. Discrete; never per-frame. */
export function chapterAt(p: number): number {
  const clamped = Math.min(1, Math.max(0, p));
  for (let i = CHAPTERS.length - 1; i >= 0; i--) {
    const chapter = CHAPTERS[i];
    if (chapter && clamped >= chapter.range[0]) return i;
  }
  return 0;
}

export function chapterById(id: string): Chapter | undefined {
  return CHAPTERS.find((c) => c.id === id);
}

/** prefers-reduced-motion — for the only JS that cares (deep-link scrolling). */
export function relaxed(): boolean {
  if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false;
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export const CHAPTER_COUNT = CHAPTERS.length;
