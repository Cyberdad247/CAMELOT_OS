// SPDX-License-Identifier: MIT

'use client';

import type { FormEvent } from 'react';
import { useBifrost } from '../context/BifrostContext';
import { useLakishaVoice } from '../hooks/useLakishaVoice';
import {
  QUERY_BUDGET_MS,
  TTFA_BUDGET_MS,
  budgetStatus,
  formatMs,
  getLatencyHistory,
  recordLatencySample,
} from '../lib/telemetry';
import { Sparkline } from './Sparkline';
import { SymbolectVisualizer } from './SymbolectVisualizer';

// One latency readout with a budget-colored status dot.
function TelemetryMetric({
  label,
  ms,
  budget,
}: { label: string; ms: number | null; budget: number }) {
  const status = budgetStatus(ms, budget);
  // Severity ramp is expressed in the sovereign palette only — violet (calm),
  // gold (attention), gold-royal (peak). Standard red/amber are forbidden by the
  // design-token conformance rule enforced in HELIO_PATCH.json, so do not reach
  // for `red-*`/`amber-*` here even though a latency breach feels like a
  // conventional "error" state.
  const dot = status === 'breach' ? 'bg-gold-royal' : status === 'warn' ? 'bg-gold' : 'bg-violet';
  const value =
    status === 'breach'
      ? 'text-gold-royal'
      : status === 'warn'
        ? 'text-gold-light'
        : 'text-white/60';
  return (
    <span className="flex items-center gap-1.5">
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      <span className="text-white/35">{label}</span>
      <span className={value}>{formatMs(ms)}</span>
    </span>
  );
}

export function LakishaHUD() {
  const { connected, state } = useBifrost();
  // Unified voice core (toggle-listen model). Re-implements nothing locally:
  // recognition, VAD, //IGNITE, telemetry primitives, and mute all come from
  // the shared hook. Aliases keep the JSX below byte-for-byte equivalent.
  const {
    input,
    setInput,
    listening,
    recognitionSupported: supported,
    voiceSupported: voiceReady,
    muted,
    speaking,
    ttfaMs,
    queryMs,
    level,
    voiced,
    toggleListening,
    toggleMute,
    dispatch,
  } = useLakishaVoice();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    dispatch(input);
  };

  const meter = Math.min(1, level * 6); // normalize RMS for the visual bar

  // Lane badge from the last route (//ROUTE telemetry).
  const lane = state?.lastLane;
  const laneLabel = state?.lastRezeroed
    ? '//REZERO'
    : lane === 'REMOTE_MCP'
      ? 'REMOTE'
      : lane === 'LOCAL_TOOLS'
        ? 'LOCAL'
        : null;
  // //REZERO uses gold-royal so it stays distinct from both the default gold
  // lane badge and the violet REMOTE_MCP badge.
  const laneClass = state?.lastRezeroed
    ? 'border-gold-royal/40 text-gold-royal'
    : lane === 'REMOTE_MCP'
      ? 'border-violet/40 text-violet-light'
      : 'border-gold/30 text-gold-light';

  // Omni-Voice D.A.G. badge — the ingress routing decision the gateway made for
  // this utterance: a ᛟ_ runic bypass (deterministic, zero inference cost) or
  // the Softmax persona lane (with the Sentinel-governed tau).
  const omni = state?.lastOmniVoice ?? null;
  const omniBypass = omni?.path === 'runic_bypass';
  const omniLabel = omni
    ? omniBypass
      ? `ᛟ ${omni.delegatesRune ?? 'BYPASS'}`
      : `${omni.knight ?? '—'}${omni.tau != null ? ` · τ${omni.tau}` : ''}`
    : null;
  const omniClass = omniBypass
    ? 'border-violet/40 text-violet-light'
    : 'border-gold/30 text-gold-light';

  const showTelemetry = queryMs != null || laneLabel != null || omniLabel != null;

  return (
    <form
      onSubmit={submit}
      className={`-translate-x-1/2 fixed bottom-6 left-1/2 z-50 w-[min(92vw,44rem)] border bg-smoke-900/85 px-4 py-3 backdrop-blur-md transition-shadow ${
        speaking
          ? 'border-gold-royal/70 shadow-gold'
          : listening && voiced
            ? 'animate-pulse-glow border-violet/60'
            : listening
              ? 'border-violet/40'
              : 'border-gold/40 shadow-gold'
      }`}
    >
      <div className="flex items-center gap-3">
        {/* Mic trigger — pulses violet on real voice energy (//INGEST) */}
        {supported && (
          <button
            type="button"
            onClick={toggleListening}
            aria-pressed={listening}
            aria-label={listening ? 'Stop listening' : 'Start voice capture'}
            className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
              listening
                ? 'border-violet bg-violet/20 text-violet-light'
                : 'border-gold/40 text-gold-light hover:bg-white/5'
            }`}
          >
            {listening && voiced && (
              <span className="absolute inset-0 animate-ping rounded-full bg-violet/30" />
            )}
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <rect x="9" y="3" width="6" height="11" rx="3" />
              <path d="M5 11a7 7 0 0 0 14 0" strokeLinecap="round" />
              <line x1="12" y1="18" x2="12" y2="21" strokeLinecap="round" />
            </svg>
          </button>
        )}

        <span className="font-display text-gold-light text-sm tracking-minted">Lakisha</span>

        <div className="relative flex-1">
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={
              speaking
                ? 'Speaking…'
                : listening
                  ? 'Listening…'
                  : 'Speak or type a command… e.g. add transaction 15000'
            }
            className="w-full rounded-sm border border-white/10 bg-obsidian px-4 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-violet focus:shadow-glow focus:outline-none"
          />
          {/* //INGEST live VAD level meter */}
          {listening && (
            <span
              className="pointer-events-none absolute bottom-0 left-0 h-0.5 rounded-full bg-violet transition-[width] duration-75"
              style={{ width: `${meter * 100}%` }}
            />
          )}
        </div>

        {/* //IGNITE mute toggle */}
        {voiceReady && (
          <button
            type="button"
            onClick={toggleMute}
            aria-pressed={muted}
            aria-label={muted ? 'Unmute Lakisha' : 'Mute Lakisha'}
            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
              muted
                ? 'border-white/15 text-white/40'
                : 'border-gold/40 text-gold-light hover:bg-white/5'
            }`}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
              className="h-5 w-5"
              aria-hidden="true"
            >
              <path d="M11 5 6 9H3v6h3l5 4V5z" strokeLinejoin="round" />
              {muted ? (
                <path d="M16 9l5 6M21 9l-5 6" strokeLinecap="round" />
              ) : (
                <path d="M15.5 8.5a5 5 0 0 1 0 7" strokeLinecap="round" />
              )}
            </svg>
          </button>
        )}

        <button
          type="submit"
          disabled={!connected}
          className="rounded-sm bg-violet px-5 py-2.5 text-sm text-white shadow-glow transition-opacity disabled:opacity-40"
        >
          Send
        </button>
      </div>
      {/* vMAX KINETIC_THROUGHPUT telemetry strip */}
      {showTelemetry && (
        <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 pl-1 text-[10px] uppercase tracking-[0.14em]">
          <div className="flex items-center gap-x-4">
            <TelemetryMetric label="TTFA" ms={ttfaMs} budget={TTFA_BUDGET_MS} />
            <TelemetryMetric label="Query" ms={queryMs} budget={QUERY_BUDGET_MS} />
            {laneLabel && (
              <span className={`rounded-sm border px-1.5 py-0.5 ${laneClass}`}>
                {laneLabel}
                {state?.lastLatencyMs != null && (
                  <span className="ml-1 text-white/35">· {formatMs(state.lastLatencyMs)}</span>
                )}
              </span>
            )}
            {omniLabel && (
              <span
                className={`rounded-sm border px-1.5 py-0.5 ${omniClass}`}
                title={omni?.status}
                aria-label={`Omni-Voice: ${omniLabel}`}
              >
                {omniLabel}
                {!omniBypass && omni?.confidence != null && (
                  <span className="ml-1 text-white/35">· {Math.round(omni.confidence * 100)}%</span>
                )}
              </span>
            )}
          </div>
          <div className="hidden sm:flex items-center gap-3">
            <SymbolectVisualizer rune="|🧠⊗(⚡💬)⟩" />
            <span className="text-[9px] text-white/30 tracking-widest">STREAM JITTER</span>
            <Sparkline data={getLatencyHistory()} width={64} height={16} stroke="#D4AF37" />
          </div>
        </div>
      )}
      {!connected && (
        <p className="mt-2 pl-1 text-[11px] text-white/30">
          Bifrost offline — commands queue once the gateway reconnects.
        </p>
      )}
    </form>
  );
}
