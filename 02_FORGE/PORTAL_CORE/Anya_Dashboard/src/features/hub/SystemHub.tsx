import React from 'react';
import { Link } from 'react-router-dom';
import {
  Activity, ArrowRight, Cpu, Database, Zap, ShieldCheck,
  TrendingUp, AlertTriangle,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { CARTRIDGES } from '@/features/cartridges/registry';
import { SERVICES, StatusDot } from '@/components/ui/StatusDot';
import EventFeed from '@/components/ui/EventFeed';
import { useAnyaSocket } from '@/features/brain/useAnyaSocket';
import KnightStreamBanner from '@/features/knights/KnightStreamBanner';
import KnightAvatarScene from '@/features/knights/KnightAvatarScene';
import FleetPanel from '@/features/hub/FleetPanel';
import ConfigPanel from '@/features/hub/ConfigPanel';
import VisualPlanOverlay from '@/features/knights/VisualPlanOverlay';
import { useKnightStream } from '@/features/knights/useKnightStream';

const STAT_CARDS = [
  { label: 'Council Knights', value: '14', sub: 'LATTICE_SIGNAL', icon: Zap, color: 'text-fuchsia-400' },
  { label: 'Memory Cascade', value: '4 Tiers', sub: 'WorldTree Hybrid', icon: Database, color: 'text-emerald-400' },
  { label: 'RAM Governance', value: '4G / 8G', sub: 'Node / Sovereign Hub', icon: Activity, color: 'text-cyan-400' },
  { label: 'Ingress Perimeter', value: 'ZERO-TRUST', sub: 'Warp Gate Keypass', icon: ShieldCheck, color: 'text-[#D4AF37]' },
];

const MESH_NODES = [
  { name: 'vps_hub_kvm563', ip: '162.35.107.134', role: 'Sovereign Forefront Hub', ceiling: '≤8GB Hub / 3.6G cgroups', posture: 'VPS_FOREFRONT' },
  { name: 'cybertronia', ip: '100.118.224.52', role: 'Windows Master & Local VFS', ceiling: '≤4GB Node', posture: 'LOCAL_FALLBACK' },
  { name: 'vashawns-s26-ultra', ip: '100.106.246.126', role: 'Excalibur Kinetic Sentinel', ceiling: '≤4GB Node', posture: 'SCRCPY_TETHER' },
  { name: 'lakesha', ip: '100.100.155.55', role: 'Multivoice Audio Sentinel', ceiling: '≤4GB Node', posture: 'AOEDE_S2S' },
  { name: 'fothers-camelot', ip: '100.121.48.50', role: 'Distributed Squire Runner', ceiling: '≤4GB Node', posture: 'BUILD_WORKER' },
];

const MEMORY_CASCADE = [
  { tier: 'T1 · Flash', engine: 'Redis + Go Bifrost Sidecar (:8011)', latency: '<10ms · 0 tokens' },
  { tier: 'T2 · Vector', engine: 'Qdrant (:6333) + MemCastle SQLite-vec', latency: '<50ms · KNN' },
  { tier: 'T3 · Tissue', engine: 'Open-Notebook VFS + VKG/UKG Crystals', latency: 'Air-gapped local' },
  { tier: 'T4 · CloudBrain', engine: 'NotebookLM WorldTree (275+ notebooks)', latency: 'Macro synthesis' },
];

const CONSTITUTIONAL_LAWS = [
  { title: 'Anya First / Anya Last', detail: 'Ingress AST sanitization & egress token compression middleware' },
  { title: 'Triple-QFT Symbolect', detail: 'Compressed symbolic inter-agent RPCs — zero verbose English' },
  { title: 'Reya Kinetic Fabric', detail: 'Rust/Go/Zig/WASM hotpath clamped to ≤350MB cgroups v2 slice' },
  { title: 'HITL & SIR_GHOST', detail: 'Risk ≥ 50 pauses for approval; secrets route air-gapped local' },
];

export default function SystemHub() {
  const { events, isConnected, latestEvent } = useAnyaSocket();
  const { latestPlan } = useKnightStream();

  return (
    <div className="min-h-full p-6 space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-slate-100">System Hub</h1>
          <p className="text-sm text-slate-500 mt-0.5">CAMELOT-OS v10001-CYBERTRONIA — APEX MAX LIVING ARCHITECTURE</p>
        </div>
        {latestEvent && (
          <div className="rounded-lg border border-fuchsia-500/20 bg-fuchsia-950/20 px-3 py-1.5 max-w-xs">
            <p className="text-[10px] uppercase tracking-widest text-fuchsia-500 mb-0.5">Latest Event</p>
            <p className="text-xs text-slate-300 truncate">{latestEvent.event}</p>
          </div>
        )}
      </div>

      {/* Live knight stream from go_router SSE */}
      <KnightStreamBanner />

      {/* Live 3D knight avatar, driven by the same SSE stream */}
      <div className="h-72">
        <KnightAvatarScene />
      </div>

      {/* Visual plan overlay — renders `mdx` events from go_router /plan */}
      <VisualPlanOverlay plan={latestPlan} />

      {/* Stat row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {STAT_CARDS.map((s) => {
          const Icon = s.icon;
          return (
            <div
              key={s.label}
              className="rounded-xl border border-slate-800/60 bg-slate-900/60 p-4"
            >
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-slate-500">{s.label}</p>
                <Icon className={cn('h-4 w-4', s.color)} />
              </div>
              <p className={cn('text-2xl font-black', s.color)}>{s.value}</p>
              <p className="text-[10px] text-slate-500 mt-1 font-mono">{s.sub}</p>
            </div>
          );
        })}
      </div>

      {/* Current Architecture Matrix: Forefront Mesh, 4-Tier Memory, and Constitutional Laws */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <div className="rounded-xl border border-slate-800/60 bg-slate-900/50 p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              Sovereign Tailscale Mesh
            </h2>
            <span className="rounded-full border border-emerald-500/30 bg-emerald-950/30 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
              VPS_FOREFRONT
            </span>
          </div>
          <div className="space-y-2">
            {MESH_NODES.map((node) => (
              <div
                key={node.name}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-800/50 bg-slate-950/50 px-3 py-2"
              >
                <div className="min-w-0">
                  <p className="text-xs font-bold text-slate-200 truncate">{node.name}</p>
                  <p className="text-[10px] text-slate-500 truncate">{node.role}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-[10px] font-mono text-cyan-300">{node.ip}</p>
                  <p className="text-[9px] text-slate-500">{node.ceiling}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/60 bg-slate-900/50 p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              4-Tier Hybrid WorldTree Memory
            </h2>
            <span className="text-[10px] font-mono text-fuchsia-300">Λ24 + VKG/UKG</span>
          </div>
          <div className="space-y-2">
            {MEMORY_CASCADE.map((m) => (
              <div
                key={m.tier}
                className="rounded-lg border border-slate-800/50 bg-slate-950/50 px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-bold text-fuchsia-300">{m.tier}</p>
                  <span className="text-[10px] font-mono text-emerald-400">{m.latency}</span>
                </div>
                <p className="text-[11px] text-slate-400 mt-0.5">{m.engine}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/60 bg-slate-900/50 p-4">
          <div className="flex items-center justify-between mb-3">
            <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-400">
              Constitutional Laws &amp; Stack
            </h2>
            <span className="text-[10px] font-mono text-[#D4AF37]">React 19 · Next 15 · Rust</span>
          </div>
          <div className="space-y-2">
            {CONSTITUTIONAL_LAWS.map((law) => (
              <div
                key={law.title}
                className="rounded-lg border border-slate-800/50 bg-slate-950/50 px-3 py-2"
              >
                <p className="text-xs font-bold text-slate-200">{law.title}</p>
                <p className="text-[11px] text-slate-400 mt-0.5">{law.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Service Grid */}
        <div className="lg:col-span-1">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 mb-3 flex items-center gap-2">
            <Cpu className="h-3.5 w-3.5" /> Services
          </h2>
          <div className="space-y-2">
            {SERVICES.map((svc) => (
              <div
                key={svc.name}
                className="flex items-center gap-3 rounded-lg border border-slate-800/50 bg-slate-900/40 px-3 py-2.5"
              >
                <StatusDot service={svc} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-200">{svc.label}</p>
                  {svc.port > 0 && (
                    <p className="text-[10px] text-slate-600 font-mono">:{svc.port}</p>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Cartridge Quick-Launch */}
        <div className="lg:col-span-1">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 mb-3 flex items-center gap-2">
            <Zap className="h-3.5 w-3.5" /> Cartridges
          </h2>
          <div className="space-y-1.5">
            {CARTRIDGES.map((c) => {
              const Icon = c.icon;
              return (
                <Link
                  key={c.id}
                  to={`/cartridge/${c.slug}`}
                  className={cn(
                    'flex items-center gap-3 rounded-lg border px-3 py-2.5 transition-colors',
                    c.borderClass,
                    c.bgClass,
                    'hover:brightness-125',
                  )}
                >
                  <Icon className={cn('h-4 w-4 shrink-0', c.textClass)} />
                  <div className="flex-1 min-w-0">
                    <p className={cn('text-sm font-semibold', c.textClass)}>{c.label}</p>
                    <p className="text-[10px] text-slate-500 truncate">{c.knight}</p>
                  </div>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-600 shrink-0" />
                </Link>
              );
            })}
          </div>
        </div>

        {/* Live Event Feed */}
        <div className="lg:col-span-1 flex flex-col">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 mb-3 flex items-center gap-2">
            <TrendingUp className="h-3.5 w-3.5" /> Activity
          </h2>
          <div className="flex-1 rounded-xl border border-slate-800/50 bg-slate-900/40 p-3 overflow-hidden" style={{ minHeight: 320 }}>
            <EventFeed
              events={events}
              isConnected={isConnected}
              maxRows={30}
              className="h-full"
            />
          </div>
        </div>
      </div>

      {/* Live Fleet panel — daemon health + tailnet nodes via /cognitive/fleet */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <FleetPanel />
        <ConfigPanel />
      </div>

      {/* Quick actions */}
      <div>
        <h2 className="text-xs font-semibold uppercase tracking-widest text-slate-500 mb-3 flex items-center gap-2">
          <AlertTriangle className="h-3.5 w-3.5" /> Quick Actions
        </h2>
        <div className="flex flex-wrap gap-2">
          <Link
            to="/camelot-os"
            className="rounded-lg border border-fuchsia-500/40 bg-fuchsia-950/30 px-4 py-2 text-sm font-semibold text-fuchsia-300 hover:brightness-125 transition-all"
          >
            Camelot OS
          </Link>
          <Link
            to="/alex"
            className="rounded-lg border border-indigo-500/40 bg-indigo-950/30 px-4 py-2 text-sm font-semibold text-indigo-300 hover:brightness-125 transition-all"
          >
            + New Task
          </Link>
          <Link
            to="/research"
            className="rounded-lg border border-blue-500/40 bg-blue-950/30 px-4 py-2 text-sm font-semibold text-blue-300 hover:brightness-125 transition-all"
          >
            Run Research
          </Link>
          <Link
            to="/defense-grid"
            className="rounded-lg border border-slate-700 bg-slate-900/60 px-4 py-2 text-sm font-semibold text-slate-300 hover:brightness-125 transition-all"
          >
            Open Defense Grid
          </Link>
        </div>
      </div>
    </div>
  );
}
