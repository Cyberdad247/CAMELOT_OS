// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { CONCERT_ACTS, CONCERT_TRACKS, tracksForAct } from './data';

describe('christmas-concert manifest data', () => {
  it('ships exactly 23 tracks numbered 1..23 with unique slugs', () => {
    expect(CONCERT_TRACKS).toHaveLength(23);
    expect(CONCERT_TRACKS.map((t) => t.n)).toEqual(Array.from({ length: 23 }, (_, i) => i + 1));
    expect(new Set(CONCERT_TRACKS.map((t) => t.slug)).size).toBe(23);
  });

  it('matches the four-act structure I/II/III/IV = 6/6/5/6', () => {
    expect(CONCERT_ACTS.map((a) => a.title)).toEqual([
      'Arrival',
      'Hearts',
      'The Long Night',
      'Dawn',
    ]);
    expect(CONCERT_ACTS.map((a) => tracksForAct(a.n).length)).toEqual([6, 6, 5, 6]);
  });

  it('track durations sum to the manifest music total (5707.32s)', () => {
    const total = CONCERT_TRACKS.reduce((sum, t) => sum + t.durationSeconds, 0);
    expect(total).toBeCloseTo(5707.32, 1);
  });

  it('every track has artwork, a skit marker, cast and a duration label', () => {
    for (const track of CONCERT_TRACKS) {
      expect(track.artwork).toBe(
        `/christmas-concert/artwork/${String(track.n).padStart(2, '0')}.jpg`,
      );
      expect(track.skitBefore).toMatch(/^S\d+$/);
      expect(track.headlineCast.length).toBeGreaterThan(0);
      expect(track.duration).toMatch(/^\d+:\d{2}$/);
      expect(track.title.trim().length).toBeGreaterThan(0);
    }
  });
});
