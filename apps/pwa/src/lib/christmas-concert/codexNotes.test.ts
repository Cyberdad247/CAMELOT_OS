// SPDX-License-Identifier: MIT
import { describe, expect, it } from 'vitest';
import { buildCodexMessages, fallbackNote, parseChatCompletion, resolveTrack } from './codexNotes';
import { CONCERT_TRACKS } from './data';

describe('codexNotes helpers', () => {
  it('resolveTrack accepts 1..23 and rejects everything else', () => {
    expect(resolveTrack(1)?.title).toBe(CONCERT_TRACKS[0].title);
    expect(resolveTrack(23)?.n).toBe(23);
    for (const bad of [0, 24, -1, 1.5, '1', null, undefined, Number.NaN]) {
      expect(resolveTrack(bad)).toBeUndefined();
    }
  });

  it('buildCodexMessages grounds the prompt in manifest facts only', () => {
    const track = CONCERT_TRACKS[0];
    const messages = buildCodexMessages(track);
    expect(messages[0].role).toBe('system');
    expect(messages[1].content).toContain(track.title);
    expect(messages[1].content).toContain('Act 1');
    expect(messages[1].content).toContain(track.skitBefore);
  });

  it('fallbackNote is built from manifest facts and labels itself offline', () => {
    const note = fallbackNote(CONCERT_TRACKS[0]);
    expect(note).toContain(CONCERT_TRACKS[0].title);
    expect(note).toContain('Arrival');
    expect(note).toContain('Offline program note');
    expect(note).not.toContain('_');
  });

  it('parseChatCompletion extracts trimmed assistant content or null', () => {
    expect(parseChatCompletion({ choices: [{ message: { content: '  hello  ' } }] })).toBe('hello');
    expect(parseChatCompletion({ choices: [] })).toBeNull();
    expect(parseChatCompletion({ choices: [{ message: { content: '   ' } }] })).toBeNull();
    expect(parseChatCompletion({ choices: [{ message: {} }] })).toBeNull();
    expect(parseChatCompletion(null)).toBeNull();
    expect(parseChatCompletion('nope')).toBeNull();
    expect(parseChatCompletion({})).toBeNull();
  });
});
