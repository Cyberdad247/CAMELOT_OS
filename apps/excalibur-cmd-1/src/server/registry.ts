import { type NextFunction, type Request, type Response, Router } from 'express';
import { z } from 'zod';
import type { NodeRecord } from '../types';

export const registryRouter = Router();

// Ed25519/X-Camelot-Lease-ID middleware scaffold
const authMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const leaseId = req.headers['x-camelot-lease-id'];
  // In production, validate this Ed25519 signature
  if (!leaseId && process.env.NODE_ENV === 'production') {
    res.status(401).json({ error: 'Unauthorized: Missing X-Camelot-Lease-ID' });
    return;
  }
  next();
};

// In-memory registry, initialized with canonical Sovereign Tailscale Mesh
const nodes: Map<string, NodeRecord> = new Map([
  [
    'vps-camelot-hub',
    {
      id: 'vps-camelot-hub',
      name: 'VPS Camelot Hub (KVM563)',
      status: 'ACTIVE',
      ip: '100.110.180.18',
      load: 18.2,
      lastSeen: Date.now(),
      coordinates: { x: 0, y: 0 },
    },
  ],
  [
    'cybertronia',
    {
      id: 'cybertronia',
      name: 'Cybertronia Orchestrator',
      status: 'online',
      ip: '100.118.224.52',
      load: 8.5,
      lastSeen: Date.now(),
      coordinates: { x: 30, y: -20 },
    },
  ],
  [
    'vashawns-s26-ultra',
    {
      id: 'vashawns-s26-ultra',
      name: 'Excalibur S26 Ultra Sentinel',
      status: 'ACTIVE',
      ip: '100.106.246.126',
      load: 14.1,
      lastSeen: Date.now(),
      coordinates: { x: -40, y: 25 },
    },
  ],
  [
    'muse',
    {
      id: 'muse',
      name: 'OpenMuse Agent Computer (Lukas Ω)',
      status: 'online',
      ip: '100.80.15.18',
      load: 11.0,
      lastSeen: Date.now(),
      coordinates: { x: -60, y: -15 },
    },
  ],
  [
    'fathers-camelot',
    {
      id: 'fathers-camelot',
      name: 'Fathers Camelot Sovereign Node',
      status: 'online',
      ip: '100.121.48.49',
      load: 6.2,
      lastSeen: Date.now(),
      coordinates: { x: 50, y: 35 },
    },
  ],
  [
    'rt7-titan-5g',
    {
      id: 'rt7-titan-5g',
      name: 'RT7 Titan 5G Rugged Sentinel',
      status: 'online',
      ip: '100.75.1.91',
      load: 4.5,
      lastSeen: Date.now(),
      coordinates: { x: -55, y: 45 },
    },
  ],
  [
    'vashawn-fs-s24',
    {
      id: 'vashawn-fs-s24',
      name: 'Galaxy S24 Mobile Sentinel',
      status: 'online',
      ip: '100.91.129.2',
      load: 5.5,
      lastSeen: Date.now(),
      coordinates: { x: -20, y: 55 },
    },
  ],
  [
    'lakesha',
    {
      id: 'lakesha',
      name: 'Lakisha Voice OS Node',
      status: 'online',
      ip: '100.100.155.55',
      load: 15.8,
      lastSeen: Date.now(),
      coordinates: { x: 20, y: 60 },
    },
  ],
  [
    'macbook-pro-3',
    {
      id: 'macbook-pro-3',
      name: 'MacBook Pro Exit Node',
      status: 'syncing',
      ip: '100.113.101.43',
      load: 22.4,
      lastSeen: Date.now(),
      coordinates: { x: -30, y: -50 },
    },
  ],
  [
    'motorola-moto-g-power-5g---2024',
    {
      id: 'motorola-moto-g-power-5g---2024',
      name: 'Moto G Auxiliary Sentinel (Sir Heimdall)',
      status: 'online',
      ip: '100.89.129.105',
      load: 5.0,
      lastSeen: Date.now(),
      coordinates: { x: 65, y: -45 },
    },
  ],
]);

const nodeSchema = z.object({
  id: z.string(),
  name: z.string(),
  status: z.enum(['online', 'offline', 'syncing', 'isolated', 'ACTIVE']),
  ip: z.string(),
  load: z.number().min(0).max(100),
  coordinates: z.object({ x: z.number(), y: z.number() }).optional(),
});

function resolveNodeId(id: string): string {
  if (id === 'camelot-host' || id === 'camelot_host') {
    return 'vps-camelot-hub';
  }
  return id;
}

registryRouter.use(authMiddleware);

registryRouter.get('/', (req, res) => {
  res.json(Array.from(nodes.values()));
});

registryRouter.get('/:id', (req, res) => {
  const targetId = resolveNodeId(req.params.id);
  const node = nodes.get(targetId);
  if (!node) {
    res.status(404).json({ error: 'Node not found' });
    return;
  }
  res.json(node);
});

registryRouter.post('/', (req, res) => {
  try {
    const payload = nodeSchema.parse(req.body);
    const coordinates =
      payload.coordinates &&
      typeof payload.coordinates.x === 'number' &&
      typeof payload.coordinates.y === 'number'
        ? { x: payload.coordinates.x, y: payload.coordinates.y }
        : undefined;
    const newNode: NodeRecord = {
      id: payload.id!,
      name: payload.name!,
      status: payload.status!,
      ip: payload.ip!,
      load: payload.load!,
      coordinates,
      lastSeen: Date.now(),
    };
    nodes.set(newNode.id, newNode);
    res.status(201).json(newNode);
  } catch (error) {
    res.status(400).json({ error: 'Invalid node payload', details: error });
  }
});

registryRouter.put('/:id', (req, res) => {
  try {
    const targetId = resolveNodeId(req.params.id);
    if (!nodes.has(targetId)) {
      res.status(404).json({ error: 'Node not found' });
      return;
    }

    // Partial update validation
    const partialSchema = nodeSchema.partial().omit({ id: true });
    const payload = partialSchema.parse(req.body);

    const existing = nodes.get(targetId)!;
    const nextCoordinates =
      payload.coordinates &&
      typeof payload.coordinates.x === 'number' &&
      typeof payload.coordinates.y === 'number'
        ? { x: payload.coordinates.x, y: payload.coordinates.y }
        : existing.coordinates;
    const updated: NodeRecord = {
      id: existing.id,
      name: payload.name ?? existing.name,
      status: payload.status ?? existing.status,
      ip: payload.ip ?? existing.ip,
      load: payload.load ?? existing.load,
      coordinates: nextCoordinates,
      lastSeen: Date.now(),
    };

    nodes.set(targetId, updated);
    res.json(updated);
  } catch (error) {
    res.status(400).json({ error: 'Invalid update payload', details: error });
  }
});

registryRouter.post('/:id/action', (req, res) => {
  const targetId = resolveNodeId(req.params.id);
  const { action } = req.body; // e.g., 'reboot', 'isolate'

  if (!nodes.has(targetId)) {
    res.status(404).json({ error: 'Node not found' });
    return;
  }

  const node = nodes.get(targetId)!;
  if (action === 'isolate') {
    node.status = 'isolated';
  } else if (action === 'reboot') {
    node.status = 'offline';
  }
  node.lastSeen = Date.now();

  nodes.set(targetId, node);
  res.json({ success: true, node });
});
