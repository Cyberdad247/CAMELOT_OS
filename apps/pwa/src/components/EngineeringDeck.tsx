// SPDX-License-Identifier: MIT
'use client';

import React, { useEffect, useState } from 'react';

interface Lane {
  name: string;
  host: string;
  port: number;
  required: boolean;
  owner: string;
  status: string;
  live: boolean;
}

const ROUTER_URL = 'http://127.0.0.1:8077';

export function EngineeringDeck() {
  const [lanes, setLanes] = useState<Lane[]>([]);
  const [active, setActive] = useState<string>('unknown');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    async function load() {
      try {
        const [lanesRes, fallbackRes] = await Promise.all([
          fetch(`${ROUTER_URL}/lanes`),
          fetch(`${ROUTER_URL}/fallback`),
        ]);
        const lanesJson = await lanesRes.json();
        const fallbackJson = await fallbackRes.json();
        if (!mounted) return;
        setLanes(lanesJson.lanes ?? []);
        setActive(fallbackJson.active ?? 'unknown');
      } catch (e) {
        if (mounted) setError(String(e));
      }
    }
    load();
    const id = setInterval(load, 10000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="border border-gold/30 bg-smoke-900/90 p-5 backdrop-blur-md">
        <h2 className="text-xl font-display text-white tracking-minted">Engineering Deck</h2>
        <p className="text-xs font-mono text-white/60 mt-1">
          Router lanes via Bifrost bridge. Active fallback: {active}
        </p>
        {error ? <p className="text-xs text-red-400 mt-2">{error}</p> : null}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {lanes.map((lane) => (
          <div
            key={lane.name}
            className={`p-4 border ${lane.live ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-red-500/40 bg-red-950/20'}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-display text-white">{lane.name}</span>
              <span className={`text-[10px] font-mono ${lane.live ? 'text-emerald-400' : 'text-red-400'}`}>
                {lane.status}
              </span>
            </div>
            <p className="text-[10px] font-mono text-white/50 mt-1">
              {lane.host}:{lane.port} · {lane.owner} {lane.required ? '· required' : ''}
            </p>
          </div>
        ))}
      </div>

      <div className="border border-gold/15 bg-smoke-900/50 p-4">
        <p className="text-[10px] uppercase font-mono tracking-widest text-white/40 mb-2">
          Fallback chain
        </p>
        <p className="text-xs font-mono text-gold-light">
          go_router → cliproxyapi → morgana_bridge → bifrost_sidecar → local
        </p>
        <p className="text-[10px] font-mono text-white/50 mt-1">
          Free-only by default. Node ceiling 4096 MB.
        </p>
      </div>
    </div>
  );
}
