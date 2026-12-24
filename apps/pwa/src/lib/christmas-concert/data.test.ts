// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { CONCERT_ACTS, CONCERT_TRACKS, tracksForAct } from './data';

describe('christmas-concert manifest data', () => {
  it('ships exactly 24 tracks numbered 1..24 with unique slugs', () => {
    expect(CONCERT_TRACKS).toHaveLength(24);
    expect(CONCERT_TRACKS.map((t) => t.n)).toEqual(Array.from({ length: 24 }, (_, i) => i + 1));
    expect(new Set(CONCERT_TRACKS.map((t) => t.slug)).size).toBe(24);
  });

  it('matches the four acts plus encore I/II/III/IV/Encore = 6/6/5/6/1', () => {
    expect(CONCERT_ACTS.map((a) => a.title)).toEqual([
      'Arrival',
      'Hearts',
      'The Long Night',
      'Dawn',
      'Encore',
    ]);
    expect(CONCERT_ACTS.map((a) => tracksForAct(a.n).length)).toEqual([6, 6, 5, 6, 1]);
    expect(tracksForAct(5)[0]).toMatchObject({ n: 24, title: 'This Christmas' });
  });

  it('track durations sum to the manifest music total (5981.3s)', () => {
    const total = CONCERT_TRACKS.reduce((sum, t) => sum + t.durationSeconds, 0);
    expect(total).toBeCloseTo(5981.3, 1);
  });

  it('every track has artwork, cast and a duration label; only the encore has no skit', () => {
    for (const track of CONCERT_TRACKS) {
      expect(track.artwork).toBe(
        `/christmas-concert/artwork/${String(track.n).padStart(2, '0')}.jpg`,
      );
      if (track.n === 24) {
        expect(track.skitBefore).toBeNull();
      } else {
        expect(track.skitBefore).toMatch(/^S\d+$/);
      }
      expect(track.headlineCast.length).toBeGreaterThan(0);
      expect(track.duration).toMatch(/^\d+:\d{2}$/);
      expect(track.title.trim().length).toBeGreaterThan(0);
    }
  });
});
