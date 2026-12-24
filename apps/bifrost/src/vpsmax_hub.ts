// SPDX-License-Identifier: MIT
// Camelot VPSMAX Hub Engine for Bifrost Gateway.
// Synthesizes Camelot-OS-VMAX (vpsMaxRoutes.ts: SSRF-safe relay guard,
// reconcile state, upstream remote tracking, snapshot digests) with
// Camelot-VPS (authority epoch + runtime knight registry) and Bifrost mesh nodes.

import crypto from 'node:crypto';
import os from 'node:os';
import express, { type RequestHandler } from 'express';
import { z } from 'zod';

export type VpsMaxReconcileState = 'LIVE_SSE' | 'RELAY_SYNCED' | 'LOCAL_MIRROR';

export interface VpsMaxUpstreamRemote {
  id: string;
  name: string;
  url: string;
  role: 'canonical_monorepo' | 'vps_runtime' | 'vmax_ux' | 'multivoice_router' | 'spec_mirror';
}

export interface VpsMaxSnapshotRecord {
  id: string;
  label: string;
  createdAt: string;
  authorityEpoch: number;
  syncSequence: number;
  digest: string;
}

export interface VpsMaxNodeSummary {
  id: string;
  name: string;
  ip: string;
  role: string;
  status: string;
  governingKnight?: string;
}

export interface VpsMaxHubState {
  hubId: 'CAMELOT_VPSMAX_HUB';
  startupKnight: 'SIR_HELIOS';
  middleware: 'ANYA_OMEGA_L7_GATE';
  authorityEpoch: number;
  syncSequence: number;
  lastSyncedAt: string;
  reconcileState: VpsMaxReconcileState;
  relayUrl: string | null;
  ramGovernance: {
    hostUsedMb: number;
    hostTotalMb: number;
    nodeCeilingMb: 4096;
    serverCeilingMb: 8192;
  };
  upstreamRemotes: VpsMaxUpstreamRemote[];
  nodes: VpsMaxNodeSummary[];
  snapshots: VpsMaxSnapshotRecord[];
}

export const CANONICAL_UPSTREAM_REMOTES: readonly VpsMaxUpstreamRemote[] = [
  {
    id: 'origin',
    name: 'Camelot-Ecosystem',
    url: 'https://github.com/Cyberdad247/Camelot-Ecosystem.git',
    role: 'canonical_monorepo',
  },
  {
    id: 'camelot-vps',
    name: 'Camelot-VPS',
    url: 'https://github.com/Cyberdad247/Camelot-VPS.git',
    role: 'vps_runtime',
  },
  {
    id: 'vmax',
    name: 'Camelot-OS-VMAX',
    url: 'https://github.com/Cyberdad247/Camelot-OS-VMAX.git',
    role: 'vmax_ux',
  },
  {
    id: 'multivoice-remote',
    name: 'Multivoice-router',
    url: 'https://github.com/Cyberdad247/Multivoice-router.git',
    role: 'multivoice_router',
  },
  {
    id: 'camelot-os',
    name: 'CAMELOT_OS',
    url: 'https://github.com/Cyberdad247/CAMELOT_OS.git',
    role: 'spec_mirror',
  },
];

function shortDigest(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex').slice(0, 12);
}

/**
 * SSRF guard ported from Camelot-OS-VMAX vpsMaxRoutes.ts.
 * Allows http/https mesh or external relay URLs while blocking cloud metadata
 * endpoints, link-local ranges, and wildcard bind addresses.
 */
export function isSafeHttpsOrMeshUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase();
    if (
      host === '169.254.169.254' ||
      host === 'metadata.google.internal' ||
      host === 'metadata.goog' ||
      host === '0.0.0.0' ||
      host.startsWith('169.254.') ||
      host.startsWith('fe80:')
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export class VpsMaxHubEngine {
  private authorityEpoch = 1;
  private syncSequence = 1;
  private lastSyncedAt = new Date().toISOString();
  private reconcileState: VpsMaxReconcileState = 'LIVE_SSE';
  private relayUrl: string | null = null;
  private readonly snapshots: VpsMaxSnapshotRecord[] = [];
  private readonly getNodes: () => VpsMaxNodeSummary[];

  constructor(options?: { getNodes?: () => VpsMaxNodeSummary[]; initialRelayUrl?: string }) {
    this.getNodes = options?.getNodes ?? (() => []);
    const candidate = (options?.initialRelayUrl ?? process.env.VPS_MAX_HUB_URL ?? '').trim();
    if (candidate && isSafeHttpsOrMeshUrl(candidate)) {
      this.relayUrl = candidate;
    }
  }

  public getState(): VpsMaxHubState {
    const totalMb = Math.round(os.totalmem() / (1024 * 1024));
    const freeMb = Math.round(os.freemem() / (1024 * 1024));
    return {
      hubId: 'CAMELOT_VPSMAX_HUB',
      startupKnight: 'SIR_HELIOS',
      middleware: 'ANYA_OMEGA_L7_GATE',
      authorityEpoch: this.authorityEpoch,
      syncSequence: this.syncSequence,
      lastSyncedAt: this.lastSyncedAt,
      reconcileState: this.reconcileState,
      relayUrl: this.relayUrl,
      ramGovernance: {
        hostUsedMb: Math.max(0, totalMb - freeMb),
        hostTotalMb: totalMb,
        nodeCeilingMb: 4096,
        serverCeilingMb: 8192,
      },
      upstreamRemotes: [...CANONICAL_UPSTREAM_REMOTES],
      nodes: this.getNodes(),
      snapshots: [...this.snapshots],
    };
  }

  public sync(input?: { relayUrl?: string; bumpEpoch?: boolean }): {
    synced: true;
    syncSequence: number;
    authorityEpoch: number;
    reconcileState: VpsMaxReconcileState;
    receiptHash: string;
  } {
    if (input?.relayUrl !== undefined) {
      const trimmed = input.relayUrl.trim();
      if (trimmed.length === 0) {
        this.relayUrl = null;
        this.reconcileState = 'LOCAL_MIRROR';
      } else if (!isSafeHttpsOrMeshUrl(trimmed)) {
        throw new Error('UNSAFE_RELAY_URL');
      } else {
        this.relayUrl = trimmed;
        this.reconcileState = 'RELAY_SYNCED';
      }
    }
    if (input?.bumpEpoch) {
      this.authorityEpoch += 1;
    }
    this.syncSequence += 1;
    this.lastSyncedAt = new Date().toISOString();
    const receiptHash = shortDigest(
      `${this.authorityEpoch}:${this.syncSequence}:${this.lastSyncedAt}:${this.relayUrl ?? 'local'}`,
    );
    return {
      synced: true,
      syncSequence: this.syncSequence,
      authorityEpoch: this.authorityEpoch,
      reconcileState: this.reconcileState,
      receiptHash,
    };
  }

  public createSnapshot(label: string): VpsMaxSnapshotRecord {
    const createdAt = new Date().toISOString();
    const digest = shortDigest(`${label}:${this.authorityEpoch}:${this.syncSequence}:${createdAt}`);
    const record: VpsMaxSnapshotRecord = {
      id: `snap_${digest}`,
      label,
      createdAt,
      authorityEpoch: this.authorityEpoch,
      syncSequence: this.syncSequence,
      digest,
    };
    this.snapshots.unshift(record);
    if (this.snapshots.length > 25) {
      this.snapshots.length = 25;
    }
    return record;
  }
}

const syncSchema = z.object({
  relayUrl: z.string().max(512).optional(),
  bumpEpoch: z.boolean().optional(),
});

const snapshotSchema = z.object({
  label: z.string().min(1).max(120),
});

export function createVpsMaxHubRouter(options?: {
  requireOperator?: RequestHandler;
  getNodes?: () => VpsMaxNodeSummary[];
}) {
  const router = express.Router();
  const engine = new VpsMaxHubEngine({ getNodes: options?.getNodes });
  const guard: RequestHandler = options?.requireOperator ?? ((_req, _res, next) => next());

  router.get('/state', (_req, res) => {
    res.status(200).json(engine.getState());
  });

  router.post('/sync', guard, (req, res) => {
    const parsed = syncSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_SYNC_PAYLOAD', details: parsed.error.flatten() });
      return;
    }
    try {
      const receipt = engine.sync(parsed.data);
      res.status(200).json(receipt);
    } catch (err) {
      if (err instanceof Error && err.message === 'UNSAFE_RELAY_URL') {
        res.status(400).json({ error: 'UNSAFE_RELAY_URL' });
        return;
      }
      throw err;
    }
  });

  router.post('/snapshots', guard, (req, res) => {
    const parsed = snapshotSchema.safeParse(req.body ?? {});
    if (!parsed.success) {
      res.status(400).json({ error: 'INVALID_SNAPSHOT_PAYLOAD', details: parsed.error.flatten() });
      return;
    }
    const record = engine.createSnapshot(parsed.data.label);
    res.status(201).json(record);
  });

  return router;
}
