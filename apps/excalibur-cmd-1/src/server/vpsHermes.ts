import crypto from 'crypto';
import fs from 'fs';
import net from 'net';
import path from 'path';
import { type Request, type Response, Router } from 'express';

export const HERMES_HOST = (process.env.HERMES_VPS_HOST || '100.110.180.18').trim();
export const BIFROST_PORT = 3001;
export const MESH_PORT = 8095;
export const HERMES_AGENT_PORT = Number(process.env.HERMES_AGENT_PORT || 8642);

export interface TcpProbeResult {
  port: number;
  reachable: boolean;
  rtt_ms: number | null;
}

export interface HermesDispatchReceipt {
  receipt_id: string;
  host: string;
  command: string;
  knight: string;
  target: string;
  status: 'DISPATCHED_LIVE' | 'QUEUED_LOCAL_FALLBACK';
  remote_status?: number;
  timestamp: string;
}

function resolveAppRoot(): string {
  const cwd = process.cwd();
  const normalized = cwd.replace(/\\/g, '/');
  if (normalized.endsWith('/apps/excalibur-cmd-1')) {
    return cwd;
  }
  const nested = path.join(cwd, 'apps', 'excalibur-cmd-1');
  if (fs.existsSync(nested)) {
    return nested;
  }
  return cwd;
}

export function probeTcpPort(
  host: string,
  port: number,
  timeoutMs = 1500,
): Promise<TcpProbeResult> {
  return new Promise((resolve) => {
    const start = Date.now();
    let settled = false;

    const finish = (reachable: boolean) => {
      if (settled) return;
      settled = true;
      const rtt_ms = reachable ? Date.now() - start : null;
      resolve({ port, reachable, rtt_ms });
    };

    const socket = net.createConnection({ host, port });
    socket.setTimeout(timeoutMs);

    socket.once('connect', () => {
      socket.destroy();
      finish(true);
    });

    socket.once('timeout', () => {
      socket.destroy();
      finish(false);
    });

    socket.once('error', () => {
      socket.destroy();
      finish(false);
    });
  });
}

function appendDispatchReceipt(filePath: string, receipt: HermesDispatchReceipt): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  let existing: HermesDispatchReceipt[] = [];
  try {
    if (fs.existsSync(filePath)) {
      existing = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as HermesDispatchReceipt[];
    }
  } catch {
    existing = [];
  }
  existing.push(receipt);
  // Keep last 500 receipts to stay well within Law 03 RAM/disk bounds
  if (existing.length > 500) {
    existing = existing.slice(-500);
  }
  fs.writeFileSync(filePath, JSON.stringify(existing, null, 2), 'utf-8');
}

export interface VpsHermesOptions {
  host?: string;
  dispatchesPath?: string;
  probeTimeoutMs?: number;
}

export function createVpsHermesRouter(options: VpsHermesOptions = {}): Router {
  const router = Router();
  const host = options.host || HERMES_HOST;
  const probeTimeoutMs = options.probeTimeoutMs ?? 1500;
  const dispatchesPath =
    options.dispatchesPath || path.join(resolveAppRoot(), 'data', 'hermes_dispatches.json');

  router.get('/status', async (_req: Request, res: Response) => {
    const [bifrost, mesh, agent] = await Promise.all([
      probeTcpPort(host, BIFROST_PORT, probeTimeoutMs),
      probeTcpPort(host, MESH_PORT, probeTimeoutMs),
      probeTcpPort(host, HERMES_AGENT_PORT, probeTimeoutMs),
    ]);

    const status = bifrost.reachable || mesh.reachable || agent.reachable ? 'ONLINE' : 'STANDBY';

    res.json({
      host,
      bifrost: {
        port: BIFROST_PORT,
        reachable: bifrost.reachable,
        rtt_ms: bifrost.rtt_ms,
      },
      mesh: {
        port: MESH_PORT,
        reachable: mesh.reachable,
        rtt_ms: mesh.rtt_ms,
      },
      agent: {
        port: HERMES_AGENT_PORT,
        reachable: agent.reachable,
        rtt_ms: agent.rtt_ms,
      },
      status,
      checked_at: new Date().toISOString(),
    });
  });

  router.post('/connect', async (_req: Request, res: Response) => {
    const [bifrost, mesh, agent] = await Promise.all([
      probeTcpPort(host, BIFROST_PORT, probeTimeoutMs),
      probeTcpPort(host, MESH_PORT, probeTimeoutMs),
      probeTcpPort(host, HERMES_AGENT_PORT, probeTimeoutMs),
    ]);

    const connected = bifrost.reachable || mesh.reachable || agent.reachable;

    res.json({
      connected,
      host,
      endpoints: {
        bifrost: {
          url: `http://${host}:${BIFROST_PORT}`,
          port: BIFROST_PORT,
          reachable: bifrost.reachable,
          rtt_ms: bifrost.rtt_ms,
        },
        mesh: {
          url: `http://${host}:${MESH_PORT}`,
          port: MESH_PORT,
          reachable: mesh.reachable,
          rtt_ms: mesh.rtt_ms,
        },
        agent: {
          url: `http://${host}:${HERMES_AGENT_PORT}`,
          port: HERMES_AGENT_PORT,
          reachable: agent.reachable,
          rtt_ms: agent.rtt_ms,
        },
      },
      tunnel: 'tailscale-wireguard',
      timestamp: new Date().toISOString(),
    });
  });

  router.post('/dispatch', async (req: Request, res: Response) => {
    const { command, knight, target } = req.body || {};
    if (typeof command !== 'string' || command.trim().length === 0) {
      res.status(400).json({ error: 'INVALID_COMMAND', message: 'command is required' });
      return;
    }

    const cleanCommand = command.trim();
    const resolvedKnight =
      typeof knight === 'string' && knight.trim().length > 0 ? knight.trim() : 'HERMES_PRIME';
    const resolvedTarget =
      typeof target === 'string' && target.trim().length > 0 ? target.trim() : host;
    const receipt_id = `hermes_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`;
    const timestamp = new Date().toISOString();

    let remoteOk = false;
    let remoteStatus: number | undefined;
    let remoteBody: unknown = undefined;

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    try {
      const resp = await fetch(`http://${host}:${MESH_PORT}/api/dispatch`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          receipt_id,
          command: cleanCommand,
          knight: resolvedKnight,
          target: resolvedTarget,
          timestamp,
        }),
        signal: controller.signal,
      });
      remoteStatus = resp.status;
      if (resp.ok) {
        remoteOk = true;
        try {
          remoteBody = await resp.json();
        } catch {
          remoteBody = await resp.text().catch(() => '');
        }
      }
    } catch {
      remoteOk = false;
    } finally {
      clearTimeout(timer);
    }

    const receipt: HermesDispatchReceipt = {
      receipt_id,
      host,
      command: cleanCommand,
      knight: resolvedKnight,
      target: resolvedTarget,
      status: remoteOk ? 'DISPATCHED_LIVE' : 'QUEUED_LOCAL_FALLBACK',
      remote_status: remoteStatus,
      timestamp,
    };

    appendDispatchReceipt(dispatchesPath, receipt);

    if (remoteOk) {
      res.json({
        status: 'DISPATCHED_LIVE',
        receipt_id,
        host,
        command: cleanCommand,
        knight: resolvedKnight,
        target: resolvedTarget,
        remote_status: remoteStatus,
        remote_response: remoteBody,
        timestamp,
      });
      return;
    }

    res.json({
      status: 'QUEUED_LOCAL_FALLBACK',
      receipt_id,
      host,
      command: cleanCommand,
      knight: resolvedKnight,
      target: resolvedTarget,
      timestamp,
    });
  });

  return router;
}

export const vpsHermesRouter = createVpsHermesRouter();
