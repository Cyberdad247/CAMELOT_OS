import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import { AlfredDock } from './components/AlfredDock';
import { CartridgeLoadingFallback } from './components/CartridgeLoadingFallback';
import { ErrorBoundary } from './components/ErrorBoundary';
import { HolographicGlobe } from './components/HolographicGlobe';
import { NodeInventory } from './components/NodeInventory';
import { SovereignActions } from './components/SovereignActions';
import { TelemetryHeader } from './components/TelemetryHeader';
import { TenantCarousel } from './components/TenantCarousel';
import { BioAuthModal } from './components/command/BioAuthModal';
import { CommandVisorModal } from './components/command/CommandVisorModal';
import { DesktopGrid } from './components/dashboard/DesktopGrid';
import { ArchMageCouncilPanel } from './components/telemetry/ArchMageCouncilPanel';
import { WatchtowerWatchdogPanel } from './components/telemetry/WatchtowerWatchdogPanel';
import {
  applyEdgeNodeAction,
  createEdgeTelemetrySnapshot,
  loadNodesWithEdgeFallback,
} from './lib/edgeTelemetry';
import { useEcosystemStore } from './state/useEcosystemStore';
import type { CartridgeId, NodeRecord, TelemetryData } from './types';

const OPERATOR_LEASE_ID = 'EXCALIBUR_LEASE_SOVEREIGN_V1000';

const VALID_CARTRIDGE_IDS = new Set<CartridgeId>([
  'excalibur-ecc',
  'ecosystem-pwa',
  'kba-executive',
  'digital-factory',
  '1vizion-rcrds',
  'vps-bifrost-hub',
  'sms-gateway',
  'excalibur-s26-orb',
]);

export function resolveShellMode(locationLike?: { search?: string }): 'standard' | 'classic' {
  const search =
    locationLike?.search ?? (typeof window !== 'undefined' ? window.location.search : '');
  if (!search) return 'standard';
  const params = new URLSearchParams(search);
  return params.get('shell')?.toLowerCase() === 'classic' ? 'classic' : 'standard';
}

export function resolveInitialCartridge(locationLike?: {
  hostname?: string;
  search?: string;
}): CartridgeId {
  const loc =
    locationLike ??
    (typeof window !== 'undefined'
      ? { hostname: window.location.hostname, search: window.location.search }
      : { hostname: '', search: '' });

  if (loc.search) {
    const params = new URLSearchParams(loc.search);
    const requested = params.get('cartridge') as CartridgeId | null;
    if (requested && VALID_CARTRIDGE_IDS.has(requested)) {
      return requested;
    }
  }

  if ((loc.hostname || '').toLowerCase().includes('excalibur-s26-orb')) {
    return 'excalibur-s26-orb';
  }

  return 'excalibur-ecc';
}

// Dynamic Code Splitting for Tenant Carousel Cartridges (Lightweight Initial Load & Strict 4GB Boundary)
const KbaExecutiveCartridge = lazy(() =>
  import('./components/cartridges/KbaExecutiveCartridge').then((m) => ({
    default: m.KbaExecutiveCartridge,
  })),
);
const DigitalFactoryCartridge = lazy(() =>
  import('./components/cartridges/DigitalFactoryCartridge').then((m) => ({
    default: m.DigitalFactoryCartridge,
  })),
);
const OneVizionRecordsCartridge = lazy(() =>
  import('./components/cartridges/OneVizionRecordsCartridge').then((m) => ({
    default: m.OneVizionRecordsCartridge,
  })),
);
const VpsBifrostHubCartridge = lazy(() =>
  import('./components/cartridges/VpsBifrostHubCartridge').then((m) => ({
    default: m.VpsBifrostHubCartridge,
  })),
);
const SmsGatewayCartridge = lazy(() =>
  import('./components/cartridges/SmsGatewayCartridge').then((m) => ({
    default: m.SmsGatewayCartridge,
  })),
);
const S26OrbCartridge = lazy(() =>
  import('./components/cartridges/S26OrbCartridge').then((m) => ({
    default: m.S26OrbCartridge,
  })),
);

export default function App() {
  const [nodes, setNodes] = useState<NodeRecord[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [telemetry, setTelemetry] = useState<TelemetryData | null>(null);

  // Operator access is direct; server-side lease enforcement remains the backstop.
  const [activeLeaseId, setActiveLeaseId] = useState(OPERATOR_LEASE_ID);
  const operator = 'VaShawn O. Head (Vizion)';
  const [activeCartridge, setActiveCartridge] = useState<CartridgeId>(() =>
    resolveInitialCartridge(),
  );
  const [isCommandVisorOpen, setIsCommandVisorOpen] = useState(false);
  const [isBioAuthOpen, setIsBioAuthOpen] = useState(false);
  const lastSlashTimestamp = useRef<number>(0);

  const { deviceMode } = useEcosystemStore();

  // Global keyboard shortcuts: Cmd+K / Ctrl+K or double-slash ("//") opens Sovereign Command Visor
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandVisorOpen((prev) => !prev);
        return;
      }

      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
        return;
      }

      if (e.key === '/') {
        const now = Date.now();
        if (now - lastSlashTimestamp.current < 450) {
          e.preventDefault();
          setIsCommandVisorOpen(true);
          lastSlashTimestamp.current = 0;
        } else {
          lastSlashTimestamp.current = now;
        }
      }
    };

    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  useEffect(() => {
    let isCancelled = false;
    let edgeInterval: ReturnType<typeof setInterval> | null = null;

    const startEdgeTelemetryPulse = () => {
      if (isCancelled) return;
      setTelemetry((prev) => prev ?? createEdgeTelemetrySnapshot());
      if (!edgeInterval) {
        edgeInterval = setInterval(() => {
          if (!isCancelled) {
            setTelemetry(createEdgeTelemetrySnapshot());
          }
        }, 2000);
      }
    };

    const stopEdgeTelemetryPulse = () => {
      if (edgeInterval) {
        clearInterval(edgeInterval);
        edgeInterval = null;
      }
    };

    // Fetch initial node registry with automatic static-edge fallback
    loadNodesWithEdgeFallback().then(({ nodes: loadedNodes, mode }) => {
      if (isCancelled) return;
      setNodes(loadedNodes);
      if (loadedNodes.length > 0) {
        setSelectedNodeId((prev) => prev ?? loadedNodes[0].id);
      }
      if (mode === 'edge') {
        startEdgeTelemetryPulse();
      }
    });

    // Connect telemetry stream (SSE) with graceful Vercel Edge fallback
    const eventSource = new EventSource('/api/telemetry');
    eventSource.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data) as TelemetryData;
        stopEdgeTelemetryPulse();
        setTelemetry(data);
      } catch (e) {
        console.error('Telemetry parse error:', e);
      }
    };
    eventSource.onerror = () => {
      eventSource.close();
      startEdgeTelemetryPulse();
    };

    return () => {
      isCancelled = true;
      stopEdgeTelemetryPulse();
      eventSource.close();
    };
  }, []);

  const handleLockVault = async () => {
    try {
      if (activeLeaseId) {
        await fetch('/api/auth/seal', {
          method: 'POST',
          headers: {
            'X-Camelot-Lease-ID': activeLeaseId,
          },
        });
      }
    } catch (e) {
      console.error('Error locking vault:', e);
    }
    setActiveLeaseId(OPERATOR_LEASE_ID);
    setActiveCartridge('excalibur-ecc');
    setIsBioAuthOpen(true);
  };

  const handleExecuteRune = (rune: string) => {
    const upper = rune.trim().toUpperCase();
    if (upper.startsWith('//ORB')) {
      setActiveCartridge('excalibur-s26-orb');
    } else if (upper.startsWith('//STATUS')) {
      setActiveCartridge('excalibur-ecc');
    } else if (upper.startsWith('//FORGE')) {
      setActiveCartridge('digital-factory');
    } else if (upper.startsWith('//SCAN') || upper.startsWith('//HEAL')) {
      setActiveCartridge('vps-bifrost-hub');
    } else if (upper.startsWith('//PLAN')) {
      setActiveCartridge('kba-executive');
    }
  };

  const handleNodeAction = async (id: string, action: string) => {
    try {
      const res = await fetch(`/api/nodes/${id}/action`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Camelot-Lease-ID': activeLeaseId || OPERATOR_LEASE_ID,
        },
        body: JSON.stringify({ action }),
      });
      if (!res.ok) {
        setNodes((prev) => applyEdgeNodeAction(prev, id, action));
        return;
      }
      const payload = await res.json();
      if (payload?.node) {
        setNodes((prev) => prev.map((n) => (n.id === id ? payload.node : n)));
      } else {
        setNodes((prev) => applyEdgeNodeAction(prev, id, action));
      }
    } catch {
      setNodes((prev) => applyEdgeNodeAction(prev, id, action));
    }
  };

  const selectedNode = Array.isArray(nodes)
    ? nodes.find((n) => n.id === selectedNodeId) || null
    : null;

  return (
    <div className="flex flex-col h-screen w-screen overflow-hidden bg-[#050510] text-[#F1EFF4] font-['Spectral'] selection:bg-[#D4AF37] selection:text-black">
      <TelemetryHeader
        telemetry={telemetry}
        onOpenCommandVisor={() => setIsCommandVisorOpen(true)}
      />

      <div className="flex-1 flex flex-col overflow-hidden">
        <TenantCarousel
          activeCartridge={activeCartridge}
          onSelectCartridge={setActiveCartridge}
          onLockVault={handleLockVault}
          leaseId={activeLeaseId}
          operator={operator}
        />

        <main
          role="main"
          aria-label="Excalibur Command Center Workspace"
          className="flex-1 overflow-hidden relative"
        >
          {activeCartridge === 'ecosystem-pwa' && (
            <ErrorBoundary
              cartridgeName="Camelot Ecosystem PWA (S26 Edge Shell)"
              onReset={() => setActiveCartridge('excalibur-ecc')}
            >
              <div
                className={`h-full overflow-y-auto p-2 sm:p-4 md:p-6 pb-20 ${
                  deviceMode === 'mobile_s26'
                    ? 'max-w-[480px] mx-auto border-x border-[#4B0082]/60 shadow-[0_0_50px_rgba(75,0,130,0.4)] bg-[#050510]/95 min-h-full'
                    : 'max-w-[1600px] mx-auto'
                }`}
              >
                <DesktopGrid />
              </div>
            </ErrorBoundary>
          )}

          {activeCartridge === 'excalibur-ecc' && (
            <div className="h-full p-2 sm:p-4 md:p-6 lg:p-8 overflow-hidden">
              <div className="h-full max-w-[1600px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 relative">
                {/* Glass 1: Blueprint OS / Node Inventory */}
                <div className="hidden md:block lg:col-span-3 h-full">
                  <NodeInventory
                    nodes={nodes}
                    selectedId={selectedNodeId}
                    onSelect={setSelectedNodeId}
                  />
                </div>

                {/* Glass 2: Holographic Globe (Main Canvas) */}
                <div className="col-span-1 lg:col-span-6 h-full min-h-[40vh] flex flex-col relative">
                  {/* Mobile node selector overlay */}
                  <div className="md:hidden absolute top-4 left-4 right-4 z-20">
                    <select
                      className="w-full bg-[#121217]/90 border border-[#9D4EDD]/40 text-[#F0EAD6] p-3 rounded-lg font-mono text-xs focus:outline-none focus:border-[#E5B842] min-h-[44px]"
                      value={selectedNodeId || ''}
                      onChange={(e) => setSelectedNodeId(e.target.value)}
                    >
                      <option value="" disabled>
                        SELECT A NODE
                      </option>
                      {nodes.map((n) => (
                        <option key={n.id} value={n.id}>
                          {n.name} [{n.status}]
                        </option>
                      ))}
                    </select>
                  </div>
                  {resolveShellMode() === 'classic' ? (
                    <div className="h-full border border-[#D4AF37]/40 bg-[#050510]/90 rounded-xl p-4 flex flex-col justify-between font-mono text-xs text-[#F0EAD6]">
                      <div>
                        <div className="text-[#D4AF37] uppercase tracking-widest text-[10px] mb-1">
                          Classic Safe Shell (?shell=classic)
                        </div>
                        <p className="text-[#F0EAD6]/75">
                          Zero-WebGL minimal command surface active. Selected scope:{' '}
                          <span className="text-[#D4AF37]">
                            {selectedNode?.name ?? 'cybertronia'}
                          </span>
                          .
                        </p>
                      </div>
                      <div className="flex gap-2 pt-3">
                        <a
                          href="/"
                          className="px-3 py-1.5 border border-[#D4AF37] text-[#D4AF37] rounded uppercase text-[10px]"
                        >
                          Restore Full Shell
                        </a>
                        <a
                          href="/hybrid"
                          className="px-3 py-1.5 border border-white/20 text-[#F0EAD6] rounded uppercase text-[10px]"
                        >
                          Open /hybrid HTMX
                        </a>
                      </div>
                    </div>
                  ) : (
                    <HolographicGlobe />
                  )}
                </div>

                {/* Glass 3: Sovereign Actions + Watchtower + Arch-Mage Council */}
                <div className="lg:col-span-3 h-full flex flex-col gap-4 overflow-y-auto pr-1">
                  <SovereignActions node={selectedNode} onAction={handleNodeAction} />
                  <WatchtowerWatchdogPanel targetScope={selectedNode?.name ?? 'cybertronia'} />
                  <ArchMageCouncilPanel
                    targetScope={selectedNode?.name ?? 'vps-camelot-hub'}
                    activeCartridge={activeCartridge}
                  />
                </div>
              </div>
            </div>
          )}

          {activeCartridge === 'kba-executive' && (
            <ErrorBoundary
              cartridgeName="KBA Executive (Cartridge 01)"
              onReset={() => setActiveCartridge('excalibur-ecc')}
            >
              <Suspense
                fallback={<CartridgeLoadingFallback cartridgeName="KBA Executive (Cartridge 01)" />}
              >
                <KbaExecutiveCartridge />
              </Suspense>
            </ErrorBoundary>
          )}
          {activeCartridge === 'digital-factory' && (
            <ErrorBoundary
              cartridgeName="Digital Factory (Cartridge 02)"
              onReset={() => setActiveCartridge('excalibur-ecc')}
            >
              <Suspense
                fallback={
                  <CartridgeLoadingFallback cartridgeName="Digital Factory (Cartridge 02)" />
                }
              >
                <DigitalFactoryCartridge />
              </Suspense>
            </ErrorBoundary>
          )}
          {activeCartridge === '1vizion-rcrds' && (
            <ErrorBoundary
              cartridgeName="1VIZION RCRDS (Cartridge 03)"
              onReset={() => setActiveCartridge('excalibur-ecc')}
            >
              <Suspense
                fallback={<CartridgeLoadingFallback cartridgeName="1VIZION RCRDS (Cartridge 03)" />}
              >
                <OneVizionRecordsCartridge />
              </Suspense>
            </ErrorBoundary>
          )}
          {activeCartridge === 'vps-bifrost-hub' && (
            <ErrorBoundary
              cartridgeName="VPS Hub & Bifrost Bridge (Cartridge 04)"
              onReset={() => setActiveCartridge('excalibur-ecc')}
            >
              <Suspense
                fallback={
                  <CartridgeLoadingFallback cartridgeName="VPS Hub & Bifrost Bridge (Cartridge 04)" />
                }
              >
                <VpsBifrostHubCartridge />
              </Suspense>
            </ErrorBoundary>
          )}
          {activeCartridge === 'sms-gateway' && (
            <ErrorBoundary
              cartridgeName="Excalibur Cellular Gate (Cartridge 05)"
              onReset={() => setActiveCartridge('excalibur-ecc')}
            >
              <Suspense
                fallback={
                  <CartridgeLoadingFallback cartridgeName="Excalibur Cellular Gate (Cartridge 05)" />
                }
              >
                <SmsGatewayCartridge />
              </Suspense>
            </ErrorBoundary>
          )}
          {activeCartridge === 'excalibur-s26-orb' && (
            <ErrorBoundary
              cartridgeName="S26 Orb Live (Cartridge 06)"
              onReset={() => setActiveCartridge('excalibur-ecc')}
            >
              <Suspense
                fallback={<CartridgeLoadingFallback cartridgeName="S26 Orb Live (Cartridge 06)" />}
              >
                <S26OrbCartridge
                  operator={operator}
                  leaseId={activeLeaseId}
                  telemetry={telemetry}
                  onSelectCartridge={setActiveCartridge}
                />
              </Suspense>
            </ErrorBoundary>
          )}
        </main>

        {/* Alfred Audio Engine Dock */}
        {(activeCartridge === 'excalibur-ecc' ||
          activeCartridge === 'ecosystem-pwa' ||
          activeCartridge === 'vps-bifrost-hub' ||
          activeCartridge === 'sms-gateway') && <AlfredDock />}
      </div>

      {/* Sovereign Command Visor (Cmd+K / //) */}
      <CommandVisorModal
        isOpen={isCommandVisorOpen}
        onClose={() => setIsCommandVisorOpen(false)}
        onSelectCartridge={setActiveCartridge}
        onExecuteRune={handleExecuteRune}
      />

      {/* Biometric / Warp Gate Airlock Modal */}
      <BioAuthModal
        isOpen={isBioAuthOpen}
        operator={operator}
        leaseId={activeLeaseId}
        onClose={() => setIsBioAuthOpen(false)}
        onVerifySuccess={() => {
          setActiveLeaseId(OPERATOR_LEASE_ID);
          setIsBioAuthOpen(false);
        }}
      />
    </div>
  );
}
