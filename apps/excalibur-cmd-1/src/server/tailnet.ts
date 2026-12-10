// SPDX-License-Identifier: MIT
// Tailnet: the single reader and port authority for the Tailscale mesh.
//
// Anything that needs to know "who is on the tailnet, and what is exposed on it"
// reads from here. Previously the fleet list, the reachability probe port list,
// and the serve routes were three separate literals that drifted apart (the probe
// list omitted the Omni-Router and carried a stale :8022). This module owns them.
import { execFile } from 'node:child_process';
import express, { type Router } from 'express';
import { DEFAULT_FABRIC_NODE, FABRIC_LEGS, type FabricLeg, listFabricNodes } from './hubFabric';

export const TAILNET_SSH_PORT = 22;
const PEER_CACHE_TTL_MS = 15_000;

export interface TailscalePeerInfo {
  id: string;
  hostname: string;
  dns_name: string;
  ip: string;
  os: string;
  online: boolean;
  is_self: boolean;
  exit_node_option: boolean;
  last_seen: string | null;
  platform_hint: 'termux' | 'linux' | 'windows';
}

/**
 * Ports worth probing on a peer: every fabric leg plus SSH. Derived from
 * FABRIC_LEGS so the probe can never disagree with the hub fabric view again.
 */
export function fleetProbePorts(legs: FabricLeg[] = FABRIC_LEGS): number[] {
  const ports = new Set<number>([TAILNET_SSH_PORT]);
  for (const leg of legs) ports.add(leg.port);
  return [...ports].sort((a, b) => a - b);
}

export interface ServeRoute {
  /** Public (tailnet-facing) URL, e.g. https://cybertronia.tailcd0c29.ts.net:3010 */
  listen: string;
  /** Upstream target the proxy forwards to, e.g. http://127.0.0.1:3010 */
  proxy: string;
  /** Port parsed out of `proxy`, or null when the target has no port. */
  upstream_port: number | null;
}

const LISTEN_RE = /^(https?:\/\/\S+)/;
const PROXY_RE = /proxy\s+(\S+)/;
const PORT_RE = /:(\d+)\/?$/;

/**
 * Parse `tailscale serve status` text into routes. The CLI prints a block per
 * listener followed by one or more path→proxy lines:
 *
 *   https://cybertronia.tailcd0c29.ts.net:3010 (tailnet only)
 *   |-- / proxy http://127.0.0.1:3010
 */
export function parseServeStatus(text: string): ServeRoute[] {
  const routes: ServeRoute[] = [];
  let current: ServeRoute | null = null;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const listen = LISTEN_RE.exec(line);
    if (listen) {
      current = { listen: listen[1], proxy: '', upstream_port: null };
      routes.push(current);
      continue;
    }
    if (!current || current.proxy) continue;
    const proxy = PROXY_RE.exec(line);
    if (!proxy) continue;
    current.proxy = proxy[1];
    const port = PORT_RE.exec(proxy[1]);
    current.upstream_port = port ? Number(port[1]) : null;
  }
  return routes;
}

export type DriftKind = 'unmapped_upstream' | 'duplicate_route';

export interface TopologyDrift {
  kind: DriftKind;
  detail: string;
}

/**
 * A serve route pointing at a port no fabric leg declares means the mesh exposes
 * something the rest of the OS does not know about — traffic works, monitoring
 * and probing silently miss it.
 */
export function detectTopologyDrift(
  routes: ServeRoute[],
  legs: FabricLeg[] = FABRIC_LEGS,
): TopologyDrift[] {
  const known = new Set(fleetProbePorts(legs));
  const drift: TopologyDrift[] = [];
  const seen = new Set<string>();
  for (const route of routes) {
    if (seen.has(route.listen)) {
      drift.push({
        kind: 'duplicate_route',
        detail: `${route.listen} is configured more than once`,
      });
    }
    seen.add(route.listen);
    if (route.upstream_port !== null && !known.has(route.upstream_port)) {
      drift.push({
        kind: 'unmapped_upstream',
        detail: `${route.listen} proxies to :${route.upstream_port}, which is not a known fabric leg`,
      });
    }
  }
  return drift;
}

function inferPlatform(osName: string): 'termux' | 'linux' | 'windows' {
  const low = (osName || '').toLowerCase();
  if (low.includes('android')) return 'termux';
  if (low.includes('win')) return 'windows';
  return 'linux';
}

function execTailscale(args: string[], timeoutMs = 5000): Promise<string | null> {
  return new Promise((resolve) => {
    execFile(
      'tailscale',
      args,
      { timeout: timeoutMs, maxBuffer: 2 * 1024 * 1024 },
      (err, stdout) => {
        if (err || !stdout) {
          resolve(null);
          return;
        }
        resolve(stdout);
      },
    );
  });
}

let cachedPeers: TailscalePeerInfo[] | null = null;
let cacheAtMs = 0;

export async function fetchTailscalePeers(forceRefresh = false): Promise<TailscalePeerInfo[]> {
  if (!forceRefresh && cachedPeers && Date.now() - cacheAtMs < PEER_CACHE_TTL_MS) {
    return cachedPeers;
  }
  const stdout = await execTailscale(['status', '--json']);
  if (!stdout) return cachedPeers || [];
  try {
    const data = JSON.parse(stdout);
    const list: TailscalePeerInfo[] = [];

    if (data.Self) {
      const s = data.Self;
      const ip = (s.TailscaleIPs || [])[0] || '';
      const host = s.HostName || 'cybertronia';
      list.push({
        id: host.toLowerCase(),
        hostname: host,
        dns_name: (s.DNSName || '').replace(/\.$/, ''),
        ip,
        os: s.OS || 'windows',
        online: true,
        is_self: true,
        exit_node_option: Boolean(s.ExitNodeOption),
        last_seen: null,
        platform_hint: inferPlatform(s.OS || 'windows'),
      });
    }

    const peers = data.Peer || {};
    for (const key of Object.keys(peers)) {
      const p = peers[key];
      const ip = (p.TailscaleIPs || [])[0] || '';
      if (!ip) continue;
      const host = p.HostName || key;
      list.push({
        id: host.toLowerCase(),
        hostname: host,
        dns_name: (p.DNSName || '').replace(/\.$/, ''),
        ip,
        os: p.OS || 'unknown',
        online: Boolean(p.Online),
        is_self: false,
        exit_node_option: Boolean(p.ExitNodeOption),
        last_seen: p.LastSeen || null,
        platform_hint: inferPlatform(p.OS || ''),
      });
    }

    list.sort(
      (a, b) => Number(b.online) - Number(a.online) || a.hostname.localeCompare(b.hostname),
    );
    cachedPeers = list;
    cacheAtMs = Date.now();
    return list;
  } catch {
    return cachedPeers || [];
  }
}

export async function readServeRoutes(): Promise<ServeRoute[]> {
  const stdout = await execTailscale(['serve', 'status']);
  return stdout ? parseServeStatus(stdout) : [];
}

export interface TailnetTopology {
  ok: boolean;
  self: TailscalePeerInfo | null;
  online: number;
  total: number;
  nodes: TailscalePeerInfo[];
  serve_routes: ServeRoute[];
  drift: TopologyDrift[];
  fleet_probe_ports: number[];
  services: FabricLeg[];
  default_node: string;
  fabric_nodes: ReturnType<typeof listFabricNodes>;
  checked_utc: string;
}

export interface TailnetReader {
  peers: (force?: boolean) => Promise<TailscalePeerInfo[]>;
  serve: () => Promise<ServeRoute[]>;
}

const defaultReader: TailnetReader = { peers: fetchTailscalePeers, serve: readServeRoutes };

export async function readTailnetTopology(
  forceRefresh = false,
  reader: TailnetReader = defaultReader,
): Promise<TailnetTopology> {
  const [nodes, serveRoutes] = await Promise.all([reader.peers(forceRefresh), reader.serve()]);
  return {
    ok: nodes.length > 0,
    self: nodes.find((node) => node.is_self) ?? null,
    online: nodes.filter((node) => node.online).length,
    total: nodes.length,
    nodes,
    serve_routes: serveRoutes,
    drift: detectTopologyDrift(serveRoutes),
    fleet_probe_ports: fleetProbePorts(),
    services: FABRIC_LEGS,
    default_node: DEFAULT_FABRIC_NODE,
    fabric_nodes: listFabricNodes(),
    checked_utc: new Date().toISOString(),
  };
}

export function createTailnetRouter(reader: TailnetReader = defaultReader): Router {
  const router = express.Router();

  router.get('/topology', async (req, res) => {
    const force = req.query.refresh === '1';
    const topology = await readTailnetTopology(force, reader);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json(topology);
  });

  router.get('/ports', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({
      ok: true,
      ssh: TAILNET_SSH_PORT,
      probe_ports: fleetProbePorts(),
      services: FABRIC_LEGS,
    });
  });

  return router;
}

export const tailnetRouter = createTailnetRouter();
