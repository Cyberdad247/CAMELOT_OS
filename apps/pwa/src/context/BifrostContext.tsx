// SPDX-License-Identifier: MIT

'use client';

import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { CAMELOT_HUB_WS_URL, checkHubHealth } from '../lib/camelotHub';

// Mirrors the Bifrost gateway's unified state payload.
export interface SovereignState {
  portfolioValuation: number;
  transactionsCount: number;
  lastCommand: string | null;
  // Remote MCP answer (vMAX //ROUTE); null for pure-local commands.
  lastResponse: string | null;
  // vMAX telemetry: lane that served the last utterance + server route time.
  lastLane: string | null;
  lastLatencyMs: number | null;
  lastRezeroed: boolean;
  // Omni-Voice D.A.G. ingress routing decision for the last utterance.
  lastOmniVoice: OmniVoiceDecision | null;
  updatedAt: string;
}

// Mirrors `OmniVoiceTelemetry` on the gateway: which lane the Omni-Voice router
// took (a ᛟ_ runic bypass or the Softmax persona distribution) and why.
export interface OmniVoiceDecision {
  status: string;
  path: string;
  knight: string | null;
  tau: number | null;
  confidence: number | null;
  /** Rune a deterministic bypass delegated to; null on the Softmax lane. */
  delegatesRune: string | null;
}

// HITL guardrail — financial/destructive intents render a Plan Card for approval
// before anything executes (KOA execution rule #1).
export interface PendingPlan {
  raw: string;
  action: string;
  detail: string;
  amount?: number;
  risk: 'low' | 'medium' | 'high';
}

function buildPlan(raw: string): PendingPlan | null {
  const t = raw.trim().toLowerCase();
  const tx = t.match(/^add\s+transaction\s+\$?([\d,]+(?:\.\d+)?)/);
  if (tx) {
    const amount = Number(tx[1].replace(/,/g, ''));
    return {
      raw,
      action: 'Add Transaction',
      detail: `Post a balanced ledger entry of $${amount.toLocaleString('en-US')} to Vault_Ω.`,
      amount,
      risk: amount >= 25000 ? 'high' : 'medium',
    };
  }
  if (/^order\s+/.test(t)) {
    return {
      raw,
      action: 'Place Order',
      detail: `Place order: "${raw.replace(/^order\s+/i, '')}".`,
      risk: 'medium',
    };
  }
  if (/^(pay|wire|transfer|refund)\s+/.test(t)) {
    return {
      raw,
      action: 'Move Funds',
      detail: `Financial movement requested: "${raw}".`,
      risk: 'high',
    };
  }
  return null; // queries / reminders / dispatches pass through directly
}

interface BifrostContextValue {
  connected: boolean;
  hubHealthy: boolean;
  state: SovereignState | null;
  sendVoiceCommand: (payload: string) => void;
  pendingPlan: PendingPlan | null;
  approvePlan: () => void;
  rejectPlan: () => void;
}

const BifrostContext = createContext<BifrostContextValue | null>(null);

const BIFROST_URL = CAMELOT_HUB_WS_URL;

export function BifrostProvider({ children }: { children: React.ReactNode }) {
  const [connected, setConnected] = useState(false);
  const [hubHealthy, setHubHealthy] = useState(false);
  const [state, setState] = useState<SovereignState | null>(null);
  const [pendingPlan, setPendingPlan] = useState<PendingPlan | null>(null);
  const wsRef = useRef<WebSocket | null>(null);

  useEffect(() => {
    let closed = false;
    let reconnectTimer: ReturnType<typeof setTimeout>;

    const connect = async () => {
      let ticket: string;
      try {
        const response = await fetch('/api/bifrost/ws-ticket', { method: 'POST', cache: 'no-store' });
        if (!response.ok) throw new Error('Operator session unavailable');
        const body = await response.json();
        if (typeof body.ticket !== 'string') throw new Error('Invalid upgrade ticket');
        ticket = body.ticket;
      } catch {
        if (!closed) reconnectTimer = setTimeout(connect, 5000);
        return;
      }
      if (closed) return;
      const ws = new WebSocket(BIFROST_URL, ['camelot.v1', `camelot-ticket.${ticket}`]);
      wsRef.current = ws;

      ws.onopen = () => setConnected(true);
      ws.onclose = () => {
        setConnected(false);
        if (!closed) reconnectTimer = setTimeout(connect, 2000);
      };
      ws.onerror = () => ws.close();
      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(event.data);
          if (msg.type === 'STATE_UPDATE') setState(msg.payload as SovereignState);
        } catch {
          // ignore malformed frame
        }
      };
    };

    connect();
    return () => {
      closed = true;
      clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, []);

  // Periodic Hub health probe (30s) — surfaces reachability beyond WS state.
  useEffect(() => {
    let active = true;
    const probe = async () => {
      const ok = await checkHubHealth();
      if (active) setHubHealthy(ok);
    };
    probe();
    const id = setInterval(probe, 30000);
    return () => {
      active = false;
      clearInterval(id);
    };
  }, []);

  const rawSend = useCallback((payload: string) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'VOICE_COMMAND', payload }));
    }
  }, []);

  // Gate financial/destructive intents behind a Plan Card; everything else sends.
  const sendVoiceCommand = useCallback(
    (payload: string) => {
      const plan = buildPlan(payload);
      if (plan) {
        setPendingPlan(plan);
        return;
      }
      rawSend(payload);
    },
    [rawSend],
  );

  const approvePlan = useCallback(() => {
    setPendingPlan((plan) => {
      if (plan) rawSend(plan.raw);
      return null;
    });
  }, [rawSend]);

  const rejectPlan = useCallback(() => setPendingPlan(null), []);

  return (
    <BifrostContext.Provider
      value={{ connected, hubHealthy, state, sendVoiceCommand, pendingPlan, approvePlan, rejectPlan }}
    >
      {children}
    </BifrostContext.Provider>
  );
}

export function useBifrost(): BifrostContextValue {
  const ctx = useContext(BifrostContext);
  if (!ctx) throw new Error('useBifrost must be used within a BifrostProvider');
  return ctx;
}
