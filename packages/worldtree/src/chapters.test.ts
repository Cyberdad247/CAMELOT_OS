import { describe, expect, it } from 'vitest';
import { CHAPTERS, chapterAt, cssRange, sentinelOffsets } from './chapters.js';

describe('chapters', () => {
  it('defines seven chapters in ascending order', () => {
    expect(CHAPTERS).toHaveLength(7);
    expect(CHAPTERS.map((c) => c.numeral)).toEqual(['I', 'II', 'III', 'IV', 'V', 'VI', 'VII']);
    for (let i = 1; i < CHAPTERS.length; i++) {
      const prev = CHAPTERS[i - 1];
      const cur = CHAPTERS[i];
      if (!prev || !cur) throw new Error('missing chapter');
      expect(cur.range[0]).toBeGreaterThanOrEqual(prev.range[1] - 0.0001);
    }
  });

  it('covers 0..1 with no gaps at boundaries', () => {
    const first = CHAPTERS[0];
    const last = CHAPTERS[CHAPTERS.length - 1];
    expect(first?.range[0]).toBe(0);
    expect(last?.range[1]).toBe(1);
  });

  it('maps progress to the owning chapter', () => {
    expect(chapterAt(0)).toBe(0);
    expect(chapterAt(0.05)).toBe(0);
    expect(chapterAt(0.06)).toBe(1);
    expect(chapterAt(0.2)).toBe(2);
    expect(chapterAt(0.54)).toBe(4);
    expect(chapterAt(0.9)).toBe(6);
    expect(chapterAt(1)).toBe(6);
  });

  it('derives css ranges and sentinel offsets from the same source', () => {
    const first = CHAPTERS[0];
    const last = CHAPTERS[6];
    if (!first || !last) throw new Error('missing chapter');
    expect(cssRange(first)).toBe('0% 6%');
    expect(cssRange(last)).toBe('90% 100%');
    expect(sentinelOffsets()).toEqual([0, 6, 20, 36, 54, 72, 90]);
  });
});
