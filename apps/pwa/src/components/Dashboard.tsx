// SPDX-License-Identifier: MIT

'use client';

import { useState } from 'react';
import { InterphaseCartridge } from '../cartridges/interphase/InterphaseCartridge';
import { useBifrost } from '../context/BifrostContext';
import { LakishaHUD } from './LakishaHUD';
import { PlanCard } from './PlanCard';
import { CoffeeTab } from './tabs/CoffeeTab';
import { ExcaliburCommandCenterTab } from './tabs/ExcaliburCommandCenterTab';
import { KnightsTab } from './tabs/KnightsTab';
import { OverviewTab } from './tabs/OverviewTab';
import { TenantsTab } from './tabs/TenantsTab';
import { PropertiesTab } from './tabs/PropertiesTab';
import { SettingsTab } from './tabs/SettingsTab';
import { StreamingTab } from './tabs/StreamingTab';
import { VentureTab } from './tabs/VentureTab';
import { DesktopGrid } from './DesktopGrid';
import { AlfredCommandDock } from './AlfredCommandDock';
import { TwinBrainNodeManager } from './TwinBrainNodeManager';
import { ThemeToggle } from './ThemeToggle';
import { WorldTreeWebGpuCanvas } from './WorldTreeWebGpuCanvas';
import { NanoMuseTab } from './tabs/NanoMuseTab';
import { KnightDashboard } from './KnightDashboard';

const TABS = [
  'Overview',
  'Knight CloudBrain',
  'NanoMuse',
  'WorldTree Graph',
  'Tenants',
  'Interphase',
  'Desktop Grid',
  'Twin-Brain Nodes',
  'Excalibur',
  'Knights',
  'Properties',
  'Streaming',
  'Coffee',
  'Venture',
  'Settings',
] as const;
type Tab = (typeof TABS)[number];

export function Dashboard() {
  const [active, setActive] = useState<Tab>('Overview');
  const { connected } = useBifrost();

  return (
    <div className="flex min-h-screen">
      {/* ── The Navigation Spire ───────────────────────────────── */}
      <aside className="fixed inset-y-0 left-0 flex w-60 flex-col border-gold/20 border-r bg-smoke-900/60 backdrop-blur-sm">
        <div className="flex items-center gap-3 px-6 py-7">
          <span className="flex h-9 w-9 items-center justify-center border border-gold/40 bg-obsidian font-display text-gold-royal text-lg shadow-gold">
            K
          </span>
          <div className="leading-tight">
            <p className="font-display text-gold-light text-sm tracking-minted">KBA</p>
            <p className="text-[10px] text-white/30 uppercase tracking-[0.18em]">Services</p>
          </div>
        </div>

        <nav className="mt-2 flex flex-1 flex-col gap-1 px-3">
          {TABS.map((tab) => {
            const isActive = active === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => setActive(tab)}
                className={`group relative flex items-center rounded-sm px-4 py-2.5 text-left text-sm transition-colors ${
                  isActive
                    ? 'bg-smoke-800 text-gold-light'
                    : 'text-white/45 hover:bg-white/5 hover:text-white/80'
                }`}
              >
                {isActive && (
                  <span className="absolute inset-y-1.5 left-0 w-0.5 rounded-full bg-gold" />
                )}
                {tab}
              </button>
            );
          })}
        </nav>

        <div className="border-gold/10 border-t p-4">
          <span className="flex items-center gap-2 text-xs text-white/40">
            <span
              className={`h-2 w-2 rounded-full ${connected ? 'bg-violet shadow-glow' : 'bg-white/30'}`}
            />
            {connected ? 'Bifrost connected' : 'Disconnected'}
          </span>
        </div>
      </aside>

      {/* ── Workspace ──────────────────────────────────────────── */}
      <div className="ml-60 flex-1 pb-32">
        <header className="flex items-center justify-between px-10 py-8">
          <div>
            <p className="text-[11px] text-white/30 uppercase tracking-[0.2em]">{active}</p>
            <h1 className="mt-1 font-display text-3xl text-white tracking-minted">
              Sovereign Executive Intelligence
            </h1>
          </div>
          <ThemeToggle />
        </header>

        <main className="px-10">
          {active === 'Overview' && <OverviewTab />}
          {active === 'Knight CloudBrain' && <KnightDashboard />}
          {active === 'NanoMuse' && <NanoMuseTab />}
          {active === 'WorldTree Graph' && (
            <div className="space-y-6">
              <div className="border border-gold/30 bg-smoke-900/80 p-6 backdrop-blur-sm">
                <h2 className="font-display text-2xl text-gold-light tracking-minted">
                  WorldTree Sovereign Mesh &amp; Knowledge Graph
                </h2>
                <p className="mt-1 font-mono text-xs text-white/50">
                  WebGPU Structure-of-Arrays (SoA) · 60+ FPS Hardware Instancing · 4GB Edge Scarcity
                  Protocol
                </p>
              </div>
              <WorldTreeWebGpuCanvas initialNodeCount={8192} className="min-h-[500px]" />
            </div>
          )}
          {active === 'Tenants' && <TenantsTab />}
          {active === 'Interphase' && (
            <InterphaseCartridge
              memoryUsedGb={
                typeof window !== 'undefined' &&
                (performance as unknown as { memory?: { usedJSHeapSize: number } })?.memory
                  ? Number(
                      (
                        (performance as unknown as { memory: { usedJSHeapSize: number } }).memory
                          .usedJSHeapSize /
                        (1024 * 1024 * 1024)
                      ).toFixed(2),
                    )
                  : 1.15
              }
              memoryTotalGb={4.0}
            />
          )}
          {active === 'Desktop Grid' && <DesktopGrid />}
          {active === 'Twin-Brain Nodes' && <TwinBrainNodeManager />}
          {active === 'Excalibur' && <ExcaliburCommandCenterTab />}
          {active === 'Knights' && <KnightsTab />}
          {active === 'Properties' && <PropertiesTab />}
          {active === 'Streaming' && <StreamingTab />}
          {active === 'Coffee' && <CoffeeTab />}
          {active === 'Venture' && <VentureTab />}
          {active === 'Settings' && <SettingsTab />}
        </main>
      </div>

      <PlanCard />
      <LakishaHUD />
      <AlfredCommandDock />
    </div>
  );
}
