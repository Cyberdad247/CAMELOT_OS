// SPDX-License-Identifier: MIT
import { useCallback, useEffect, useMemo, useState } from 'react';
import { HtmxIsland } from './components/HtmxIsland';
import {
  type HybridSyncResolution,
  type MultiVoicePersonaSummary,
  type MultiVoiceRouteResponse,
  type VpsMaxStateSummary,
  fetchMultiVoicePersonas,
  fetchVpsMaxState,
  invokeMultiVoiceRoute,
  probeHybridEndpoints,
} from './lib/hybridSync';
import { detectEdgeComputeCapabilities } from './lib/webgpuEdge';
import { type WebMcpRegistrationResult, registerCamelotWebMcpTools } from './lib/webmcp';

type ShellTab = 'vpsmax' | 'multivoice' | 'htmx' | 'edge';

const HTMX_PANELS = [
  { label: 'Dashboard', endpoint: '/htmx/dashboard' },
  { label: 'Knights', endpoint: '/htmx/knights' },
  { label: 'World Tree', endpoint: '/htmx/worldtree' },
  { label: 'Excalibur', endpoint: '/htmx/excalibur' },
  { label: 'RiskGuard HITL', endpoint: '/htmx/excalibur/riskguard' },
] as const;

export function App() {
  const [tab, setTab] = useState<ShellTab>('vpsmax');
  const [sync, setSync] = useState<HybridSyncResolution | null>(null);
  const [vpsState, setVpsState] = useState<VpsMaxStateSummary | null>(null);
  const [personas, setPersonas] = useState<MultiVoicePersonaSummary[]>([]);
  const [voiceInput, setVoiceInput] = useState('Sir Helios run Cybertronia health check');
  const [billSafeOnly, setBillSafeOnly] = useState(true);
  const [voiceResult, setVoiceResult] = useState<MultiVoiceRouteResponse | null>(null);
  const [htmxEndpoint, setHtmxEndpoint] = useState<string>(HTMX_PANELS[0].endpoint);
  const [webMcpStatus, setWebMcpStatus] = useState<WebMcpRegistrationResult | null>(null);

  const edgeCaps = useMemo(() => detectEdgeComputeCapabilities(), []);

  const refreshMesh = useCallback(async () => {
    const resolved = await probeHybridEndpoints();
    setSync(resolved);
    if (!resolved.activeBaseUrl) {
      setVpsState(null);
      setPersonas([]);
      return;
    }
    const [vpsRes, mvRes] = await Promise.allSettled([
      fetchVpsMaxState(resolved.activeBaseUrl),
      fetchMultiVoicePersonas(resolved.activeBaseUrl),
    ]);
    if (vpsRes.status === 'fulfilled') setVpsState(vpsRes.value);
    if (mvRes.status === 'fulfilled') setPersonas(mvRes.value.personas);
  }, []);

  useEffect(() => {
    void refreshMesh();
  }, [refreshMesh]);

  useEffect(() => {
    const reg = registerCamelotWebMcpTools([
      {
        name: 'camelot.vpsmax_state',
        description: 'Inspect live Camelot VPSMAX hub state & Tailscale mesh nodes',
        middleware: 'ANYA_OMEGA_L7_GATE',
        readOnly: true,
        execute: async () => vpsState ?? { offline: true },
      },
      {
        name: 'camelot.route_multivoice',
        description: 'Route an utterance through the Multi-Voice Persona Router',
        middleware: 'ANYA_OMEGA_L7_GATE',
        readOnly: true,
        execute: async (args) => {
          if (!sync?.activeBaseUrl) return { offline: true, fallback: 'JEV_OMEGA' };
          return invokeMultiVoiceRoute(sync.activeBaseUrl, {
            input: String(args.input ?? ''),
            billSafeOnly: Boolean(args.billSafeOnly ?? true),
          });
        },
      },
      {
        name: 'camelot.switch_panel',
        description: 'Switch active VMAX Ecosystem Shell panel (vpsmax | multivoice | htmx | edge)',
        middleware: 'ANYA_OMEGA_L7_GATE',
        readOnly: true,
        execute: async (args) => {
          const next = String(args.panel ?? 'vpsmax') as ShellTab;
          setTab(next);
          return { activePanel: next };
        },
      },
      {
        name: 'camelot.probe_nodes',
        description: 'Re-run hybrid Cybertronia -> VPS Hub failover probe',
        middleware: 'ANYA_OMEGA_L7_GATE',
        readOnly: true,
        execute: async () => {
          await refreshMesh();
          return { refreshed: true };
        },
      },
    ]);
    setWebMcpStatus(reg);
  }, [refreshMesh, sync?.activeBaseUrl, vpsState]);

  const handleVoiceRoute = async () => {
    if (!sync?.activeBaseUrl || !voiceInput.trim()) return;
    const routed = await invokeMultiVoiceRoute(sync.activeBaseUrl, {
      input: voiceInput,
      billSafeOnly,
    });
    setVoiceResult(routed);
  };

  return (
    <div className="shell">
      <header className="hud">
        <div className="hud-brand">
          <span className="gold-tag">CAMELOT-OS VMAX · PWA ECOSYSTEM SHELL</span>
          <h1>CYBERTRONIA SOVEREIGN NODE</h1>
        </div>
        <div className="hud-metrics">
          <span className="pill pill-gold">KNIGHT: SIR_HELIOS</span>
          <span className="pill pill-cyan">GATE: ANYA_OMEGA_L7</span>
          <span className={`pill pill-${sync?.tier === 'OFFLINE_EDGE' ? 'offline' : 'live'}`}>
            {sync
              ? `${sync.tier}${sync.latencyMs !== null ? ` (${sync.latencyMs}ms)` : ''}`
              : 'PROBING...'}
          </span>
          {vpsState && (
            <span className="pill">
              RAM {vpsState.ramGovernance.hostUsedMb}/{vpsState.ramGovernance.hostTotalMb} MB
            </span>
          )}
          <button type="button" className="btn-secondary" onClick={() => void refreshMesh()}>
            Re-Probe Mesh
          </button>
        </div>
      </header>

      <nav className="tabs" aria-label="VMAX Ecosystem Shell Navigation">
        <button
          type="button"
          className={tab === 'vpsmax' ? 'tab active' : 'tab'}
          onClick={() => setTab('vpsmax')}
        >
          VPSMAX Mesh &amp; Nodes
        </button>
        <button
          type="button"
          className={tab === 'multivoice' ? 'tab active' : 'tab'}
          onClick={() => setTab('multivoice')}
        >
          Multi-Voice Persona Router
        </button>
        <button
          type="button"
          className={tab === 'htmx' ? 'tab active' : 'tab'}
          onClick={() => setTab('htmx')}
        >
          HTMX Live Ops Islands
        </button>
        <button
          type="button"
          className={tab === 'edge' ? 'tab active' : 'tab'}
          onClick={() => setTab('edge')}
        >
          WebGPU / WebLLM / WebMCP
        </button>
      </nav>

      <main className="content">
        {tab === 'vpsmax' && (
          <section className="grid">
            <article className="card">
              <span className="eyebrow">HYBRID TOPOLOGY</span>
              <h2>{sync?.label ?? 'Probing Cybertronia -> VPS Hub...'}</h2>
              <p className="muted">
                Active Endpoint: <code>{sync?.activeBaseUrl ?? 'OFFLINE_EDGE'}</code>
              </p>
              {vpsState && (
                <div className="kv-grid">
                  <div>
                    <span>Authority Epoch</span>
                    <strong>{vpsState.authorityEpoch}</strong>
                  </div>
                  <div>
                    <span>Sync Sequence</span>
                    <strong>{vpsState.syncSequence}</strong>
                  </div>
                  <div>
                    <span>Reconcile State</span>
                    <strong>{vpsState.reconcileState}</strong>
                  </div>
                  <div>
                    <span>Node / Server Ceiling</span>
                    <strong>
                      {vpsState.ramGovernance.nodeCeilingMb} /{' '}
                      {vpsState.ramGovernance.serverCeilingMb} MB
                    </strong>
                  </div>
                </div>
              )}
            </article>

            <article className="card">
              <span className="eyebrow">TAILSCALE MESH INVENTORY</span>
              <h3>{vpsState?.nodes.length ?? 0} Registered Nodes</h3>
              <ul className="node-list">
                {(vpsState?.nodes ?? []).map((node) => (
                  <li key={node.id}>
                    <strong>{node.name}</strong> <code>{node.ip}</code>
                    <span className="muted"> — {node.role}</span>
                  </li>
                ))}
              </ul>
            </article>
          </section>
        )}

        {tab === 'multivoice' && (
          <section className="grid">
            <article className="card">
              <span className="eyebrow">MULTI-VOICE PERSONA ROUTER (/v1/multivoice)</span>
              <h2>Route Intent</h2>
              <div className="form-row">
                <input
                  type="text"
                  value={voiceInput}
                  onChange={(e) => setVoiceInput(e.target.value)}
                  placeholder="Address a Knight or issue a runic intent..."
                />
                <label className="checkbox">
                  <input
                    type="checkbox"
                    checked={billSafeOnly}
                    onChange={(e) => setBillSafeOnly(e.target.checked)}
                  />
                  billSafeOnly
                </label>
                <button
                  type="button"
                  className="btn-primary"
                  onClick={() => void handleVoiceRoute()}
                >
                  Route
                </button>
              </div>
              {voiceResult && (
                <pre className="code-box">{JSON.stringify(voiceResult, null, 2)}</pre>
              )}
            </article>

            <article className="card">
              <span className="eyebrow">ACTIVE KNIGHT VOICE REGISTRY</span>
              <h3>{personas.length} Personas Loaded</h3>
              <ul className="node-list">
                {personas.map((p) => (
                  <li key={p.knightId}>
                    <strong>{p.displayName}</strong> (<code>{p.voice.preferredLocalEngine}</code>,{' '}
                    {p.voice.billSafe ? 'bill-safe' : 'cloud'})
                  </li>
                ))}
              </ul>
            </article>
          </section>
        )}

        {tab === 'htmx' && (
          <div className="stack">
            <div className="row-actions">
              {HTMX_PANELS.map((panel) => (
                <button
                  key={panel.endpoint}
                  type="button"
                  className={htmxEndpoint === panel.endpoint ? 'btn-primary' : 'btn-secondary'}
                  onClick={() => setHtmxEndpoint(panel.endpoint)}
                >
                  {panel.label}
                </button>
              ))}
            </div>
            <HtmxIsland
              baseUrl={sync?.activeBaseUrl ?? null}
              endpoint={htmxEndpoint}
              title={`Bifrost ${htmxEndpoint}`}
            />
          </div>
        )}

        {tab === 'edge' && (
          <section className="grid">
            <article className="card">
              <span className="eyebrow">WEBGPU + LAZY WEBLLM (JEV_OMEGA)</span>
              <h2>{edgeCaps.recommendedTier}</h2>
              <p className="muted">{edgeCaps.note}</p>
              <div className="kv-grid">
                <div>
                  <span>WebGPU</span>
                  <strong>{edgeCaps.webGpuAvailable ? 'AVAILABLE' : 'FALLBACK'}</strong>
                </div>
                <div>
                  <span>Device Memory</span>
                  <strong>
                    {edgeCaps.deviceMemoryGb ? `${edgeCaps.deviceMemoryGb} GB` : 'Unknown'}
                  </strong>
                </div>
                <div>
                  <span>WebLLM Eligible</span>
                  <strong>{edgeCaps.webLlmEligible ? 'YES (OPT-IN)' : 'GATED'}</strong>
                </div>
              </div>
            </article>

            <article className="card">
              <span className="eyebrow">WEBMCP SURFACE (navigator.modelContext)</span>
              <h2>{webMcpStatus?.supported ? 'LIVE REGISTERED' : 'STANDBY (FALLBACK)'}</h2>
              <p className="muted">
                Registered {webMcpStatus?.registeredCount ?? 0} typed tools under{' '}
                <code>ANYA_OMEGA_L7_GATE</code>:
              </p>
              <ul className="node-list">
                {(webMcpStatus?.toolNames ?? []).map((name) => (
                  <li key={name}>
                    <code>{name}</code>
                  </li>
                ))}
              </ul>
            </article>
          </section>
        )}
      </main>
    </div>
  );
}
