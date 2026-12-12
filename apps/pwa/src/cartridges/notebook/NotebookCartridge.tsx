// SPDX-License-Identifier: MIT
//
// Open-Notebook Cartridge — No-Docker PWA integration with 1-5 Speaker Podcast
// generation and SIR_SONUS / Aoede Speech-to-Speech (S2S) barge-in mode.

'use client';

import React, { useState } from 'react';
import { useVoiceFirstRuntime } from '@/hooks/useVoiceFirstRuntime';

export interface NotebookSource {
  id: string;
  title: string;
  kind: 'pdf' | 'url' | 'youtube' | 'audio';
  compressedTokens: number;
}

export interface PodcastSpeaker {
  slot: number;
  name: string;
  role: string;
  voiceId: string;
}

export type NotebookMode = 'studio' | 'graph_wiki' | 'hindsight' | 'socratic_tdd';

export interface NotebookCartridgeProps {
  memoryUsedGb?: number | null;
  memoryTotalGb?: number | null;
}

const MODE_LABELS: { id: NotebookMode; label: string; badge: string }[] = [
  { id: 'studio', label: '5-Speaker Studio', badge: 'OmniVoice + S2S' },
  { id: 'graph_wiki', label: 'Graph & Auto-Wiki', badge: 'Understand + WeKnora' },
  { id: 'hindsight', label: 'Retain / Recall / Reflect', badge: 'Hindsight Mental Model' },
  { id: 'socratic_tdd', label: 'Socratic TDD', badge: 'Learn-Anything' },
];

const DEFAULT_CAST: PodcastSpeaker[] = [
  { slot: 1, name: 'Sir Helios', role: 'Host & Moderator', voiceId: 'aoede-host' },
  { slot: 2, name: 'Lady Alexandria', role: 'Compression & Synthesis', voiceId: 'kittentts-alexandria' },
  { slot: 3, name: 'Merlin Omega', role: 'Deep Reasoning', voiceId: 'omnivoice-merlin' },
  { slot: 4, name: 'Sir Gideon', role: 'Skeptic & Auditor', voiceId: 'kittentts-gideon' },
  { slot: 5, name: 'Anya Omega', role: 'Gatekeeper & Summary', voiceId: 'aoede-anya' },
];

export function NotebookCartridge({
  memoryUsedGb = null,
  memoryTotalGb = null,
}: NotebookCartridgeProps) {
  const [mode, setMode] = useState<NotebookMode>('studio');
  const [speakerCount, setSpeakerCount] = useState<number>(5);
  const [continuityWindowTurns, setContinuityWindowTurns] = useState<number>(3);
  const [routerTier, setRouterTier] = useState<'local_fast' | 'bifrost_frontier'>('bifrost_frontier');
  const [socraticPrompt, setSocraticPrompt] = useState<string>(
    'Explain why Lady Alexandria TOON compression preserves SQLite SAVEPOINT atomicity.',
  );
  const [sources] = useState<NotebookSource[]>([
    { id: 'src-1', title: 'Camelot-OS Architecture v10001', kind: 'pdf', compressedTokens: 1420 },
    { id: 'src-2', title: 'Lady Alexandria TOON v3.3 Spec', kind: 'url', compressedTokens: 640 },
  ]);
  const [statusMessage, setStatusMessage] = useState<string>('Ready (No-Docker Native)');
  const [isGenerating, setIsGenerating] = useState<boolean>(false);

  const s2sRuntime = useVoiceFirstRuntime({
    signal: { memoryUsedGb, memoryTotalGb },
    holderId: 'notebook-s2s-barge-in',
  });

  const activeCast = DEFAULT_CAST.slice(0, speakerCount);

  async function handleDispatchAction(action: string, extra: Record<string, unknown> = {}): Promise<void> {
    setIsGenerating(true);
    setStatusMessage(`Dispatching ${action} via Weave-pinned Bifrost (${routerTier})...`);
    try {
      const response = await fetch('/api/notebook', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action,
          mode,
          routerTier,
          speakerCount,
          continuityWindowTurns,
          chunkPhasing: ['first_intro', 'middle_deep_dive', 'last_synthesis'],
          speakers: activeCast,
          sourceIds: sources.map((s) => s.id),
          ...extra,
        }),
      });
      const payload = (await response.json()) as { status?: string; detail?: string };
      setStatusMessage(payload.detail ?? payload.status ?? `${action} queued`);
    } catch {
      setStatusMessage('Bifrost offline — queued locally for VPS sync');
    } finally {
      setIsGenerating(false);
    }
  }

  function handleS2SBargeIn(): void {
    if (s2sRuntime.active) {
      s2sRuntime.interrupt();
      setStatusMessage('Barge-in sent to SIR_SONUS (:7680) — listening for query');
      return;
    }
    void s2sRuntime.start();
    setStatusMessage('Interactive S2S mode active (tap Barge-in to interrupt)');
  }

  return (
    <div className="space-y-3">
      <p className="px-1 text-[11px] text-white/35 uppercase tracking-[0.2em]">
        Open-Notebook Cartridge · Lady Alexandria TOON
      </p>

      <div className="border border-gold/20 bg-smoke-800/80 backdrop-blur-sm">
        <div className="flex items-center justify-between border-gold/10 border-b px-5 py-4">
          <div>
            <p className="font-display text-gold-light text-sm tracking-minted">
              CloudBrain Notebook &amp; 5-Speaker Studio
            </p>
            <p className="mt-1 text-[11px] text-white/35 uppercase tracking-[0.18em]">
              {statusMessage}
            </p>
          </div>
          <span className="border border-gold/40 px-3 py-1 text-[11px] text-gold-royal uppercase tracking-[0.18em]">
            {speakerCount} Speakers
          </span>
        </div>

        <div className="flex flex-wrap gap-2 border-gold/10 border-b bg-smoke-900/50 px-5 py-3">
          {MODE_LABELS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`border px-3 py-1.5 text-[11px] uppercase tracking-[0.14em] transition-colors ${
                mode === tab.id
                  ? 'border-gold/60 bg-gold/15 text-gold-light'
                  : 'border-white/15 text-white/50 hover:border-gold/30'
              }`}
            >
              {tab.label} · <span className="text-white/40">{tab.badge}</span>
            </button>
          ))}
          <button
            type="button"
            onClick={() =>
              setRouterTier((prev) => (prev === 'local_fast' ? 'bifrost_frontier' : 'local_fast'))
            }
            className="ml-auto border border-violet/35 px-3 py-1.5 text-[10px] text-violet-light uppercase tracking-[0.14em]"
          >
            Weave Route: {routerTier === 'local_fast' ? 'Local <=4B' : 'Bifrost Frontier (Pinned)'}
          </button>
        </div>

        <div className="space-y-4 px-5 py-4">
          {mode === 'studio' && (
            <>
              <div>
                <label
                  htmlFor="speaker-count"
                  className="mb-2 block text-[10px] text-white/40 uppercase tracking-[0.18em]"
                >
                  Podcast Cast Size (1–5 Speakers)
                </label>
                <input
                  id="speaker-count"
                  type="range"
                  min={1}
                  max={5}
                  value={speakerCount}
                  onChange={(event) => setSpeakerCount(Number(event.target.value))}
                  className="w-full accent-gold"
                />
                <div className="mt-3 flex items-center justify-between text-[10px] text-white/45 uppercase tracking-[0.16em]">
                  <span>Chunk Continuity Window (Local-NotebookLM Pattern)</span>
                  <button
                    type="button"
                    onClick={() =>
                      setContinuityWindowTurns((prev) => (prev >= 5 ? 2 : prev + 1))
                    }
                    className="border border-gold/25 px-2.5 py-1 text-gold-light hover:bg-gold/10"
                  >
                    Last {continuityWindowTurns} Turns · First/Mid/Last Phasing
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {activeCast.map((speaker) => (
                    <div
                      key={speaker.slot}
                      className="border border-gold/15 bg-smoke-900/60 px-3 py-2"
                    >
                      <p className="font-display text-gold-light text-xs">
                        {speaker.slot}. {speaker.name}
                      </p>
                      <p className="text-[10px] text-white/40 uppercase tracking-[0.12em]">
                        {speaker.role} · {speaker.voiceId}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => void handleDispatchAction('generate_podcast')}
                  disabled={isGenerating}
                  className="border border-gold/50 bg-obsidian px-5 py-3 text-gold-light text-sm uppercase tracking-widest transition-colors hover:bg-gold/10 disabled:opacity-40"
                >
                  {isGenerating ? 'Synthesizing...' : 'Generate Podcast'}
                </button>
                <button
                  type="button"
                  onClick={handleS2SBargeIn}
                  className="border border-violet/40 px-5 py-3 text-sm text-violet-light uppercase tracking-widest transition-colors hover:bg-violet/10"
                >
                  {s2sRuntime.active ? 'S2S Barge-In' : 'Join Live (S2S)'}
                </button>
                {s2sRuntime.active && (
                  <button
                    type="button"
                    onClick={() => void s2sRuntime.stop()}
                    className="border border-white/20 px-5 py-3 text-sm text-white/60 uppercase tracking-widest transition-colors hover:bg-white/5"
                  >
                    Leave S2S
                  </button>
                )}
              </div>
            </>
          )}

          {mode === 'graph_wiki' && (
            <div className="space-y-3">
              <p className="text-xs text-white/70">
                Hybrid BM25 + Lady Alexandria Vector + GraphRAG retrieval (WeKnora Go pattern) paired
                with deterministic Tree-sitter architectural tours (.understand-anything/knowledge-graph.json).
              </p>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => void handleDispatchAction('auto_wiki_sync')}
                  disabled={isGenerating}
                  className="border border-gold/50 bg-obsidian px-4 py-2.5 text-gold-light text-xs uppercase tracking-widest hover:bg-gold/10 disabled:opacity-40"
                >
                  Run Auto-Wiki Distill
                </button>
                <button
                  type="button"
                  onClick={() => void handleDispatchAction('guided_tour')}
                  disabled={isGenerating}
                  className="border border-white/20 px-4 py-2.5 text-white/70 text-xs uppercase tracking-widest hover:bg-white/5 disabled:opacity-40"
                >
                  Start Codebase Tour
                </button>
              </div>
            </div>
          )}

          {mode === 'hindsight' && (
            <div className="space-y-3">
              <p className="text-xs text-white/70">
                Evolving Mental Models per notebook bank: extract temporal facts (Retain), search
                across sessions (Recall), and synthesize standing beliefs (Reflect).
              </p>
              <div className="flex flex-wrap gap-3">
                {(['hindsight_retain', 'hindsight_recall', 'hindsight_reflect'] as const).map(
                  (op) => (
                    <button
                      key={op}
                      type="button"
                      onClick={() => void handleDispatchAction(op)}
                      disabled={isGenerating}
                      className="border border-gold/40 bg-obsidian px-4 py-2.5 text-gold-light text-xs uppercase tracking-widest hover:bg-gold/10 disabled:opacity-40"
                    >
                      {op.replace('hindsight_', '')}
                    </button>
                  ),
                )}
              </div>
            </div>
          )}

          {mode === 'socratic_tdd' && (
            <div className="space-y-3">
              <p className="text-xs text-white/70">
                Learn-Anything recursive Socratic deep-dive and TDD exercise generator grounded in
                your active notebook sources.
              </p>
              <textarea
                value={socraticPrompt}
                onChange={(event) => setSocraticPrompt(event.target.value)}
                rows={2}
                className="w-full border border-gold/25 bg-smoke-900/70 p-3 text-white/85 text-xs focus:border-gold focus:outline-none"
              />
              <button
                type="button"
                onClick={() =>
                  void handleDispatchAction('socratic_tdd', { prompt: socraticPrompt })
                }
                disabled={isGenerating}
                className="border border-gold/50 bg-obsidian px-4 py-2.5 text-gold-light text-xs uppercase tracking-widest hover:bg-gold/10 disabled:opacity-40"
              >
                Launch Socratic + TDD Drill
              </button>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 gap-px border-gold/10 border-t bg-gold/10 sm:grid-cols-2">
          {sources.map((src) => (
            <div key={src.id} className="bg-smoke-900/60 px-5 py-3">
              <p className="text-xs text-gold-light">{src.title}</p>
              <p className="text-[10px] text-white/35 uppercase tracking-[0.16em]">
                {src.kind} · {src.compressedTokens} TOON tokens
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
