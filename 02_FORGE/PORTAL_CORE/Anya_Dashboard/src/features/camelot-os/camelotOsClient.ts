import type { CamelotOsState } from './types';

export const CURRENT_ARCHITECTURE_SNAPSHOT: CamelotOsState = {
  status: 'SNAPSHOT',
  generated_utc: '2026-11-26T00:00:00Z',
  repo_root: 'C:\\Users\\vizio\\CAMELOT_OS',
  version: 'v10001-CYBERTRONIA // APEX MAX',
  summary: {
    architecture_layers: 7,
    schematic_edges: 12,
    active_cartridges: 8,
    knights: 14,
    codex_surfaces_online: 5,
    cloudbrain_queue_pending: 0,
  },
  orchestration: {
    layers: [
      {
        layer: 'L1 — Sovereign Kernel & Agora',
        owner: 'MERLIN_OMEGA / SIR_BORIS',
        purpose: '14-Knight LATTICE_SIGNAL colony, Hermes Prime PhialEngine (MGV self-evolution), Z3 neurosymbolic proofs, and Rust Aegis Shield.',
        source: '01_KERNEL/agora · 01_KERNEL/titan/phials',
      },
      {
        layer: 'L2 — Kinetic Forge & Reya Fabric',
        owner: 'SIR_FORGE / SIR_HELIO',
        purpose: 'Rust/Go/Zig/WASM kinetic hotpath, Reya Universal Fabric (≤350MB cgroups v2 slice), and Multivoice-router sub-100ms duplex voice.',
        source: '02_FORGE · 04_KINETIC · kinetic_edge',
      },
      {
        layer: 'L3 — 4-Tier Hybrid WorldTree Vault',
        owner: 'SIR_ALEX / MORGANA_OMEGA',
        purpose: 'Flash Redis/Sidecar → Qdrant/MemCastle SQLite-vec → Open-Notebook VKG/UKG VFS → Sovereign CloudBrain (275+ NotebookLM mesh).',
        source: '01_KERNEL/memory/hybrid_worldtree_architecture.py · 03_VAULT',
      },
      {
        layer: 'L4 — Bifrost & Runic Control Plane',
        owner: 'ANYA_OMEGA',
        purpose: 'Anya First/Last I/O middleware, Triple-QFT Symbolect serialization, Node Bifrost Gateway (:3001), Go Router SSE (:8077), and //RUNE dispatch.',
        source: 'control_plane · apps/bifrost · control_plane/go_router',
      },
      {
        layer: 'L5 — Defense Grid & Warp Gate',
        owner: 'SIR_SENTINEL / SIR_GHOST',
        purpose: 'Zero-Trust Warp Gate Keypass (Spark ID attestation), HITL Policy Guards (risk ≥ 50), and air-gapped SIR_GHOST secret quarantine.',
        source: '03_VAULT/runtime_state/warp_gate_audit.jsonl · squires/colony.py',
      },
      {
        layer: 'L6 — Tri-Glass PWA & Excalibur Cockpit',
        owner: 'LADY_APIS / SIR_SONUS',
        purpose: 'React 19 / Next.js 15 Luxury Brutalist PWA (:3000), Anya Command Hub, and Android 16 Excalibur S26 Ultra mobile sentinel.',
        source: 'apps/pwa · 02_FORGE/PORTAL_CORE/Anya_Dashboard · 01_KERNEL/EXCALIBUR',
      },
    ],
    edges: [
      { from: 'Anya First Ingress', to: 'Runic Router', contract: 'Triple-QFT Symbolect' },
      { from: 'Bifrost Gateway (:3001)', to: 'Tailscale Mesh', contract: 'Warp Gate Spark ID Keypass' },
      { from: 'Go Router (:8077)', to: 'Anya Dashboard', contract: 'SSE active_knight + mdx + /cognitive/*' },
    ],
    codex_surfaces: {
      cli: true,
      boot: true,
      ledger: true,
      dashboard: true,
      cloudbrain: true,
    },
    switchboard_terminals: [],
    cartridges: {
      active_count: 8,
      names: ['COGNITIVE', 'ENGINEER', 'RESEARCH', 'CREATIVE', 'MARKETING', 'LEGAL', 'BRAINSTORM', 'CRITICAL_THINKING'],
      source: 'cartridges/ · 02_FORGE/cartridges/',
    },
    roster: {
      count: 14,
      agents: ['MERLIN_OMEGA', 'SIR_BORIS', 'SIR_ALEX', 'SIR_FORGE', 'SIR_SENTINEL', 'SIR_DEBUG', 'SIR_GHOST', 'LADY_APIS', 'SIR_HELIO', 'ANYA_OMEGA'],
      source: '01_KERNEL/agora/',
    },
  },
  memory_tiers: [
    {
      id: 'flash',
      label: 'Tier 1 · Flash Hot Cache',
      owner: 'Redis + Go Bifrost Sidecar (:8011)',
      status: 'OK',
      purpose: 'Sub-10ms volatile scratchpads, turn counters, and locks with 0 LLM tokens and automatic in-memory dict fallback.',
      source: '01_KERNEL/memory/hybrid_worldtree_architecture.py',
      action: 'Auto-pruned under 4 GB node RAM ceiling',
    },
    {
      id: 'vector',
      label: 'Tier 2 · Vector Semantic Memory',
      owner: 'Qdrant (:6333) + MemCastle SQLite-vec',
      status: 'OK',
      purpose: 'Sub-50ms semantic KNN retrieval and Graphify (head, relation, tail) triplet indexing across active missions.',
      source: 'Qdrant :6333 · MemCastle SQLite-vec',
      action: 'Synced via /cognitive/fleet & /cognitive/config',
    },
    {
      id: 'tissue',
      label: 'Tier 3 · Local Living Tissue',
      owner: 'Open-Notebook Position-Addressed VFS',
      status: 'OK',
      purpose: 'Air-gapped, zero-latency Markdown/JSON knight tissues and immutable VKG/UKG crystals (.json + .toon).',
      source: '03_VAULT/runtime_state/open_notebook/ · 03_VAULT/UKG/nodes/',
      action: 'Finalized via scripts/finalize_open_notebook_crystal.py',
    },
    {
      id: 'cloudbrain',
      label: 'Tier 4 · Sovereign CloudBrain',
      owner: 'Google NotebookLM WorldTree Mesh',
      status: 'CONFIGURED',
      purpose: '275+ domain-routed notebooks anchored at root UUID a0a4bfb9-e847-4c38-be39-7aee398f0795 for deep cross-document synthesis.',
      source: 'camelot-cloudbrain MCP · WorldTree Manifest',
      action: 'Async file-locked outbox drain',
    },
  ],
  ledgers: {
    root: { exists: true, path: 'PROVENANCE_LEDGER.md' },
    verification: { exists: true, path: '03_VAULT/Missions/verification_ledger.jsonl' },
    cloudbrain_manifest: { exists: true, path: '03_VAULT/runtime_state/worldtree_manifest.json' },
    codex_integration: { exists: true, path: '03_VAULT/runtime_state/codex_integration_latest.json' },
    knight_configuration: { exists: true, path: '03_VAULT/runtime_state/knight_configuration_latest.json' },
    latest_root_excerpt: 'v10001-CYBERTRONIA synchronized',
  },
  outputs: {},
  frontier: {
    schema: 'camelot.frontier_nodes.v2',
    generated_utc: '2026-11-26T00:00:00Z',
    artifact_path: 'docs/architecture/CYBERTRONIA_APEX_MAX_LIVING_ARCHITECTURE.md',
    nodes: [
      {
        node_id: 'vps_hub_kvm563',
        provider: 'tailscale',
        surface: 'Sovereign VPS Hub (162.35.107.134)',
        role: 'SOVEREIGN_FOREFRONT_HUB · ≤8GB Server / 3.6G cgroups',
        permissions: ['bifrost:3001', 'ingress', 'mesh_route'],
        memory_tiers: ['flash', 'vector', 'cloudbrain'],
        status: 'active',
      },
      {
        node_id: 'cybertronia',
        provider: 'windows11',
        surface: 'Cybertronia Master (100.118.224.52)',
        role: 'EDGE_FABRIC_EXTENSION · ≤4GB Node',
        permissions: ['local_forefront', 'vfs', 'forge'],
        memory_tiers: ['flash', 'vector', 'tissue'],
        status: 'active',
      },
      {
        node_id: 'vashawns-s26-ultra',
        provider: 'android16',
        surface: 'Excalibur Cockpit (100.106.246.126)',
        role: 'KINETIC_MOBILE_SENTINEL · ≤4GB Node',
        permissions: ['scrcpy', 'adb_tap', 'voice_ingress'],
        memory_tiers: ['flash', 'tissue'],
        status: 'active',
      },
      {
        node_id: 'lakesha',
        provider: 'multivoice',
        surface: 'Lakesha Voice OS (100.100.155.55)',
        role: 'MULTIVOICE_AUDIO_SENTINEL · ≤4GB Node',
        permissions: ['aoede_s2s', 'duplex_voice', 'pwa'],
        memory_tiers: ['flash', 'vector'],
        status: 'available',
      },
      {
        node_id: 'fothers-camelot',
        provider: 'windows',
        surface: 'Fothers Builder (100.121.48.50)',
        role: 'DISTRIBUTED_SQUIRE_RUNNER · ≤4GB Node',
        permissions: ['squire_scan', 'build_worker'],
        memory_tiers: ['flash', 'tissue'],
        status: 'available',
      },
    ],
    support: {
      status: 'disabled',
      active_session: null,
      sessions: [],
    },
    events: [],
  },
};

function operatorHeaders() {
  const token = window.sessionStorage.getItem('camelot.operatorToken') ?? '';
  return {
    'Content-Type': 'application/json',
    ...(token ? { 'X-Camelot-Operator-Token': token } : {}),
  };
}

export async function loadCamelotOsState(): Promise<CamelotOsState> {
  try {
    const response = await fetch('/api/camelot-os/status', { cache: 'no-store' });
    const contentType = response.headers.get('content-type') ?? '';
    if (response.ok && contentType.includes('application/json')) {
      const data = (await response.json()) as Partial<CamelotOsState>;
      if (data && data.summary && data.orchestration) {
        return data as CamelotOsState;
      }
    }
  } catch {
    // Fall back to canonical architecture snapshot when hosted as a static SPA without a live local API.
  }
  return CURRENT_ARCHITECTURE_SNAPSHOT;
}

export async function activateSupportSession(reason: string, durationMinutes = 120): Promise<CamelotOsState> {
  const response = await fetch('/api/camelot-os/support/activate', {
    method: 'POST',
    headers: operatorHeaders(),
    body: JSON.stringify({ reason, duration_minutes: durationMinutes }),
  });
  if (!response.ok) {
    throw new Error(`Support activation failed (${response.status})`);
  }
  const frontier = await response.json();
  const state = await loadCamelotOsState();
  return { ...state, frontier: { ...state.frontier, ...frontier } };
}

export async function revokeSupportSession(sessionId?: string): Promise<CamelotOsState> {
  const response = await fetch('/api/camelot-os/support/revoke', {
    method: 'POST',
    headers: operatorHeaders(),
    body: JSON.stringify({ session_id: sessionId }),
  });
  if (!response.ok) {
    throw new Error(`Support revoke failed (${response.status})`);
  }
  return loadCamelotOsState();
}
