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

export function RouterTriagePanel() {
  const [lanes, setLanes] = useState<Lane[]>([]);
  const [active, setActive] = useState<string>('unknown');
  const [alerts, setAlerts] = useState<string[]>([]);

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
        const next: Lane[] = lanesJson.lanes ?? [];
        setLanes(next);
        setActive(fallbackJson.active ?? 'unknown');

        // Watchtower: notify on DARK required lanes
        const newAlerts: string[] = [];
        for (const lane of next) {
          if (lane.required && !lane.live) {
            newAlerts.push(`WATCHTOWER: ${lane.name} is DARK (required)`);
          }
        }
        if (newAlerts.length > 0) {
          setAlerts((prev) => {
            const merged = [...prev, ...newAlerts];
            return merged.slice(-10);
          });
        }
      } catch (e) {
        if (mounted) setAlerts((prev) => [...prev, `WATCHTOWER: router probe failed (${String(e)})`].slice(-10));
      }
    }
    load();
    const id = setInterval(load, 15000);
    return () => {
      mounted = false;
      clearInterval(id);
    };
  }, []);

  return (
    <div className="space-y-4">
      <div className="border border-gold/30 bg-smoke-900/90 p-5 backdrop-blur-md">
        <h2 className="text-xl font-display text-white tracking-minted">Sir Heimdall — Router Triage</h2>
        <p className="text-xs font-mono text-white/60 mt-1">
          Active fallback lane: {active}. Watchtower polls every 15s.
        </p>
      </div>

      {alerts.length > 0 ? (
        <div className="border border-red-500/40 bg-red-950/20 p-3 space-y-1">
          {alerts.map((a, i) => (
            <p key={i} className="text-[11px] font-mono text-red-300">{a}</p>
          ))}
        </div>
      ) : null}

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        {lanes.map((lane) => (
          <div
            key={lane.name}
            className={`p-3 border ${lane.live ? 'border-emerald-500/40 bg-emerald-950/20' : 'border-red-500/40 bg-red-950/20'}`}
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-display text-white">{lane.name}</span>
              <span className={`text-[10px] font-mono ${lane.live ? 'text-emerald-400' : 'text-red-400'}`}>
                {lane.status}
              </span>
            </div>
            <p className="text-[10px] font-mono text-white/50 mt-1">
              {lane.host}:{lane.port} · {lane.owner} {lane.required ? '· required' : '· optional'}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
