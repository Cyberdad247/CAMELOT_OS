// SPDX-License-Identifier: MIT
// OpenCodex program-notes lane for the Christmas 26 concert page.
// Pure helpers only (no fetch): the Next route handler owns the network
// call to the local OpenCodex proxy (:10100), and every failure path
// degrades to `fallbackNote` so the page never depends on the proxy.

import { CONCERT_ACTS, CONCERT_TRACKS, type ConcertTrack } from './data';

export type CodexNoteSource = 'opencodex' | 'fallback';

export interface CodexNoteResult {
  track: number;
  source: CodexNoteSource;
  note: string;
  model?: string;
}

export interface CodexChatMessage {
  role: 'system' | 'user';
  content: string;
}

export function resolveTrack(trackNumber: unknown): ConcertTrack | undefined {
  if (typeof trackNumber !== 'number' || !Number.isInteger(trackNumber)) return undefined;
  return CONCERT_TRACKS.find((track) => track.n === trackNumber);
}

function humanizeCast(slug: string): string {
  return slug.replace(/_/g, ' ');
}

function skitSentence(track: ConcertTrack): string {
  return track.skitBefore
    ? `It follows backstage skit ${track.skitBefore}.`
    : 'It is the encore and follows no skit.';
}

export function buildCodexMessages(track: ConcertTrack): CodexChatMessage[] {
  const act = CONCERT_ACTS.find((entry) => entry.n === track.act);
  return [
    {
      role: 'system',
      content:
        'You write short, family-friendly program notes for an animated Christmas concert film. ' +
        'Write 2-3 warm sentences. Mention only facts given in the user message; do not invent lyrics, scenes, or performers.',
    },
    {
      role: 'user',
      content: `Track ${track.n}: "${track.title}" (${track.duration}). Act ${track.act}${act ? ` — ${act.title}: ${act.function}` : ''}. Headline cast: ${track.headlineCast.map(humanizeCast).join(', ')}. Staging composition: ${track.composition}. ${skitSentence(track)} Write the program note now.`,
    },
  ];
}

/** Extract the assistant text from an OpenAI-compatible chat completion. */
export function parseChatCompletion(payload: unknown): string | null {
  if (typeof payload !== 'object' || payload === null) return null;
  const choices = (payload as { choices?: unknown }).choices;
  if (!Array.isArray(choices) || choices.length === 0) return null;
  const first = choices[0] as { message?: { content?: unknown } } | undefined;
  const content = first?.message?.content;
  if (typeof content !== 'string') return null;
  const trimmed = content.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * Offline program note used whenever the OpenCodex lane is unreachable.
 * Built only from manifest facts, so it is always safe to show.
 */
export function fallbackNote(track: ConcertTrack): string {
  const act = CONCERT_ACTS.find((entry) => entry.n === track.act);
  const cast = track.headlineCast.map(humanizeCast).join(' and ');
  const actLine = act
    ? `It sits in Act ${act.n}, ${act.title} — ${act.function}`
    : `It sits in Act ${track.act}.`;
  const arrival = track.skitBefore
    ? `arriving after backstage skit ${track.skitBefore}`
    : 'as the encore';
  return `"${track.title}" (${track.duration}) is performed by ${cast} with ${track.composition} staging, ${arrival}. ${actLine} (Offline program note — the Codex lane is unreachable right now.)`;
}
