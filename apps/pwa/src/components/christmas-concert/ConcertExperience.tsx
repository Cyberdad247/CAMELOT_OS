// SPDX-License-Identifier: MIT
'use client';

// Christmas 26 — Animated Concert, ported into the Sovereign PWA from
// Cyberdad247/christmas-26-animated-concert (least-resource static site)
// with the OpenCodex program-notes lane integrated: tapping "Program
// note" asks the server route to annotate the selected track via the
// local OpenCodex proxy, falling back to a manifest-only offline note.

import {
  type CodexNoteResult,
  fallbackNote,
  resolveTrack,
} from '@/lib/christmas-concert/codexNotes';
import {
  CONCERT_ACTS,
  CONCERT_CAST,
  CONCERT_CREDIT,
  CONCERT_RUNTIME_NOTE,
  CONCERT_SPINE,
  CONCERT_TITLE,
  type ConcertTrack,
  tracksForAct,
} from '@/lib/christmas-concert/data';
import { useEffect, useRef, useState } from 'react';

type NoteState =
  | { status: 'idle' }
  | { status: 'loading'; track: number }
  | { status: 'done'; result: CodexNoteResult }
  | { status: 'failed'; track: number };

function humanizeCast(slug: string): string {
  return slug.replace(/_/g, ' ');
}

export function ConcertExperience() {
  const [selectedN, setSelectedN] = useState<number>(1);
  const [noteState, setNoteState] = useState<NoteState>({ status: 'idle' });
  const [audioNotice, setAudioNotice] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    return () => abortRef.current?.abort();
  }, []);

  const selected = resolveTrack(selectedN) ?? tracksForAct(1)[0];

  function selectTrack(track: ConcertTrack): void {
    setSelectedN(track.n);
    setAudioNotice(null);
    if (noteState.status === 'done' && noteState.result.track !== track.n) {
      setNoteState({ status: 'idle' });
    }
  }

  function playTrack(track: ConcertTrack): void {
    selectTrack(track);
    const audio = audioRef.current;
    if (!audio) return;
    audio.src = `/christmas-concert/audio/${encodeURIComponent(track.audioFile)}`;
    audio.load();
    void audio.play().catch(() => {
      setAudioNotice(
        `“${track.title}” audio lands with the film rollout — the card, artwork and program note are live now.`,
      );
    });
  }

  async function generateNote(track: ConcertTrack): Promise<void> {
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setSelectedN(track.n);
    setNoteState({ status: 'loading', track: track.n });
    try {
      const response = await fetch('/api/christmas-concert/codex-notes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ trackNumber: track.n }),
        signal: controller.signal,
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const result = (await response.json()) as CodexNoteResult;
      if (controller.signal.aborted) return;
      setNoteState({ status: 'done', result });
    } catch {
      if (controller.signal.aborted) return;
      setNoteState({
        status: 'done',
        result: { track: track.n, source: 'fallback', note: fallbackNote(track) },
      });
    }
  }

  const noteResult =
    noteState.status === 'done' && noteState.result.track === selected.n ? noteState.result : null;

  return (
    <div className="min-h-screen bg-obsidian text-stone-100">
      <header className="mx-auto max-w-6xl px-6 pb-4 pt-16 text-center">
        <p className="text-xs font-semibold uppercase tracking-executive text-gold">
          1vizionrecords presents
        </p>
        <h1 className="mt-3 font-display text-5xl tracking-executive text-gold sm:text-6xl">
          {CONCERT_TITLE}
        </h1>
        <p className="mt-2 font-serif text-2xl italic text-stone-200">Animated Concert</p>
        <p className="mt-4 font-serif italic text-stone-400">“{CONCERT_SPINE}”</p>
        <p className="mx-auto mt-6 inline-block rounded-full border border-gold/40 px-4 py-1 text-sm text-gold">
          {CONCERT_RUNTIME_NOTE}
        </p>
        <p className="mt-3 text-sm text-stone-500">{CONCERT_CREDIT}</p>
      </header>

      <section aria-label="Featured track" className="mx-auto max-w-6xl px-6 pb-10">
        <div className="grid gap-6 rounded-lg border border-gold/25 bg-smoke-900 p-6 shadow-gold sm:grid-cols-[180px_1fr]">
          {/* eslint-disable-next-line @next/next/no-img-element -- upstream artwork is plain JPEG files in public/ */}
          <img
            src={selected.artwork}
            alt={`Cover art for ${selected.title}`}
            className="aspect-square w-full rounded object-cover"
            loading="lazy"
          />
          <div>
            <p className="text-xs font-semibold uppercase tracking-executive text-gold">
              Now showing — Track {selected.n}
            </p>
            <h2 className="mt-2 font-serif text-3xl">{selected.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-stone-400">
              Act {selected.act} · {selected.duration} ·{' '}
              {selected.headlineCast.map(humanizeCast).join(' and ')} · {selected.composition}{' '}
              staging · after skit {selected.skitBefore}
            </p>
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                onClick={() => playTrack(selected)}
                className="rounded bg-gold px-4 py-2 font-semibold text-black transition hover:bg-gold-light"
                aria-label={`Play ${selected.title}`}
              >
                Play
              </button>
              <button
                type="button"
                onClick={() => void generateNote(selected)}
                disabled={noteState.status === 'loading'}
                className="rounded border border-gold/60 px-4 py-2 font-semibold text-gold transition hover:bg-gold/10 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {noteState.status === 'loading'
                  ? 'Writing program note…'
                  : 'Generate Codex program note'}
              </button>
            </div>
            {audioNotice ? (
              <output className="mt-3 block text-sm text-stone-400">{audioNotice}</output>
            ) : null}
            <div aria-live="polite" className="mt-4">
              {noteResult ? (
                <div className="rounded border border-stone-700 bg-smoke-800 p-4">
                  <p className="text-xs font-semibold uppercase tracking-executive text-gold">
                    {noteResult.source === 'opencodex'
                      ? `Program note · live from OpenCodex${noteResult.model ? ` (${noteResult.model})` : ''}`
                      : 'Program note · offline note'}
                  </p>
                  <p className="mt-2 leading-relaxed text-stone-200">{noteResult.note}</p>
                </div>
              ) : null}
            </div>
          </div>
        </div>
        {/* biome-ignore lint/a11y/useMediaCaption: musical numbers only — no captions track has been published with the (still rolling out) audio */}
        <audio ref={audioRef} preload="none" className="hidden" aria-label="Concert audio player" />
      </section>

      {CONCERT_ACTS.map((act) => (
        <section
          key={act.n}
          aria-label={`Act ${act.n}: ${act.title}`}
          className="mx-auto max-w-6xl px-6 pb-12"
        >
          <div className="border-t border-gold/25 pt-8">
            <h2 className="font-serif text-3xl text-gold">
              Act {['I', 'II', 'III', 'IV'][act.n - 1]} — {act.title}
            </h2>
            <p className="mt-1 text-sm text-stone-400">
              {act.function} · music {act.music}
            </p>
          </div>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {tracksForAct(act.n).map((track) => (
              <article
                key={track.n}
                className={`rounded-lg border bg-smoke-900 p-4 transition ${
                  track.n === selected.n
                    ? 'border-gold shadow-gold'
                    : 'border-stone-800 hover:border-gold/60'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- upstream artwork is plain JPEG files in public/ */}
                <img
                  src={track.artwork}
                  alt={`Cover art for ${track.title}`}
                  className="aspect-square w-full rounded object-cover"
                  loading="lazy"
                />
                <p className="mt-3 text-xs font-semibold uppercase tracking-executive text-gold">
                  Track {track.n}
                </p>
                <h3 className="mt-1 font-serif text-xl">{track.title}</h3>
                <p className="mt-1 text-sm text-stone-400">
                  {track.duration} · skit {track.skitBefore}
                  {track.cover ? ' · cover version' : ''}
                </p>
                <p className="mt-1 text-sm text-stone-500">
                  {track.headlineCast.map(humanizeCast).join(' · ')}
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => playTrack(track)}
                    className="rounded bg-gold px-3 py-1.5 text-sm font-semibold text-black transition hover:bg-gold-light"
                    aria-label={`Play ${track.title}`}
                  >
                    Play
                  </button>
                  <button
                    type="button"
                    onClick={() => void generateNote(track)}
                    disabled={noteState.status === 'loading'}
                    className="rounded border border-gold/60 px-3 py-1.5 text-sm font-semibold text-gold transition hover:bg-gold/10 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Program note
                  </button>
                </div>
              </article>
            ))}
          </div>
        </section>
      ))}

      <section aria-label="Cast" className="mx-auto max-w-6xl px-6 pb-12">
        <h2 className="border-t border-gold/25 pt-8 font-serif text-3xl text-gold">The Cast</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {CONCERT_CAST.map((member) => (
            <article
              key={member.name}
              className="rounded-lg border border-stone-800 bg-smoke-900 p-4 text-center"
            >
              <h3 className="font-serif text-lg">{member.name}</h3>
              <p className="mt-1 text-sm text-stone-400">{member.role}</p>
              <p className="mt-2 text-xs italic text-gold">{member.signatureLight}</p>
            </article>
          ))}
        </div>
      </section>

      <section aria-label="The living generator" className="mx-auto max-w-6xl px-6 pb-14">
        <h2 className="border-t border-gold/25 pt-8 font-serif text-3xl text-gold">
          The Living Generator
        </h2>
        <p className="mt-3 max-w-3xl leading-relaxed text-stone-400">
          Five organs compose every number: World Tree (structure), Anya Omega (sovereign compiler,
          gates G0–G5), Merlin_Omega (architect), geometric reasoning (composition math instead of
          brute force), and VidMuse production craft. Audio and film roll out on YouTube,
          private-first — each card goes live as its number is made.
        </p>
      </section>

      <footer className="border-t border-stone-800 py-8 text-center text-sm text-stone-500">
        <p>{CONCERT_CREDIT}</p>
        <p className="mt-1 italic">Dreams don’t come true… visions do.</p>
      </footer>
    </div>
  );
}
