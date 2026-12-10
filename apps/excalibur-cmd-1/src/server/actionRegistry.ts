// SPDX-License-Identifier: MIT
// Agent-Native Assimilation E1: Single-Source defineExcaliburAction Registry + W3C WebMCP + A2A Agent Card
import express from 'express';
import { z } from 'zod';
import { readAppState, updateAppState } from './appState';
import { getBifrostStatus } from './bifrostBridge';
import { mintOnboardingPill } from './qrPill';
import { fetchTailscalePeers } from './tailscaleFleet';

export interface ExcaliburActionDef<TInput = any, TOutput = any> {
  name: string;
  description: string;
  schema: z.ZodType<TInput>;
  inputSchemaJson: Record<string, unknown>;
  run: (input: TInput) => Promise<TOutput>;
}

const registry = new Map<string, ExcaliburActionDef>();

export function defineExcaliburAction<TInput, TOutput>(def: ExcaliburActionDef<TInput, TOutput>) {
  registry.set(def.name, def);
  return def;
}

// Register canonical actions ONCE -> auto-exposed to HTTP, HTMX, W3C WebMCP, and A2A
defineExcaliburAction({
  name: 'bifrost_status',
  description:
    'Probe all 4 Bifrost Sovereign Bridge legs (Go :8011, KVM563 :3001, Morgana :8001, CLIProxy :8080).',
  schema: z.object({}),
  inputSchemaJson: { type: 'object', properties: {} },
  run: async () => await getBifrostStatus(),
});

defineExcaliburAction({
  name: 'tailscale_devices',
  description: 'List all live Tailscale mesh devices with IP, OS, and online status.',
  schema: z.object({ refresh: z.boolean().optional() }),
  inputSchemaJson: { type: 'object', properties: { refresh: { type: 'boolean' } } },
  run: async ({ refresh }) => {
    const devices = await fetchTailscalePeers(Boolean(refresh));
    return { total: devices.length, online: devices.filter((d) => d.online).length, devices };
  },
});

defineExcaliburAction({
  name: 'mint_qr_pill',
  description: 'Mint a 15-minute stateless HMAC-signed single-use QR Onboarding Pill for any node.',
  schema: z.object({
    node: z.string().default('s26-ultra'),
    platform: z.enum(['termux', 'linux', 'windows']).default('termux'),
  }),
  inputSchemaJson: {
    type: 'object',
    properties: {
      node: { type: 'string' },
      platform: { type: 'string', enum: ['termux', 'linux', 'windows'] },
    },
  },
  run: async ({ node, platform }) => mintOnboardingPill(node, platform, true),
});

defineExcaliburAction({
  name: 'get_app_state',
  description:
    'Read shared Excalibur application_state (focused node, cartridge, tier, last rune).',
  schema: z.object({}),
  inputSchemaJson: { type: 'object', properties: {} },
  run: async () => readAppState(),
});

defineExcaliburAction({
  name: 'set_app_state',
  description:
    'Update shared Excalibur application_state so UI and Camelot Knights stay synchronized.',
  schema: z.object({
    active_node: z.string().optional(),
    active_cartridge: z.string().optional(),
    active_tier: z.string().optional(),
    last_rune: z.string().optional(),
    updated_by: z.string().optional(),
  }),
  inputSchemaJson: {
    type: 'object',
    properties: {
      active_node: { type: 'string' },
      active_cartridge: { type: 'string' },
      active_tier: { type: 'string' },
      last_rune: { type: 'string' },
      updated_by: { type: 'string' },
    },
  },
  run: async (patch) => updateAppState(patch),
});

export function buildAgentCard() {
  return {
    schema_version: 'a2a-agent-card/1.0',
    name: 'Excalibur Command Center (Cybertronia)',
    node_id: 'cybertronia',
    url: process.env.EXCALIBUR_PUBLIC_URL || 'https://cybertronia.tailcd0c29.ts.net:3010',
    governors: ['ANYA_OMEGA', 'SIR_HELIOS', 'MERLIN_OMEGA', 'SIR_HEIMDALL'],
    ram_ceiling_mb: 4096,
    hub_peer: 'http://100.110.180.18:8095',
    capabilities: {
      htmx: true,
      webgpu: true,
      webmcp: true,
      webllm: true,
      stateless_qr_pill: true,
      shared_app_state: true,
    },
    actions: Array.from(registry.values()).map((a) => ({
      name: a.name,
      description: a.description,
      endpoint: `/api/actions/${a.name}`,
      inputSchema: a.inputSchemaJson,
    })),
  };
}

export const actionRegistryRouter = express.Router();
actionRegistryRouter.use(express.urlencoded({ extended: false }));

actionRegistryRouter.get('/', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    ok: true,
    count: registry.size,
    actions: Array.from(registry.values()).map((a) => ({
      name: a.name,
      description: a.description,
      inputSchema: a.inputSchemaJson,
    })),
  });
});

actionRegistryRouter.get('/webmcp.json', (_req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).json({
    schema_version: 'webmcp/1.0',
    tools: Array.from(registry.values()).map((a) => ({
      name: `excalibur_${a.name}`,
      description: a.description,
      endpoint: `/api/actions/${a.name}`,
      inputSchema: a.inputSchemaJson,
    })),
  });
});

actionRegistryRouter.post('/:actionName', async (req, res) => {
  const def = registry.get(req.params.actionName);
  if (!def) {
    res.status(404).json({ ok: false, error: `Unknown action: ${req.params.actionName}` });
    return;
  }
  const parsed = def.schema.safeParse(req.body ?? {});
  if (!parsed.success) {
    res.status(400).json({ ok: false, error: 'Invalid input schema', issues: parsed.error.issues });
    return;
  }
  try {
    const result = await def.run(parsed.data);
    res.setHeader('Cache-Control', 'no-store');
    res.status(200).json({ ok: true, action: def.name, result });
  } catch (err) {
    res.status(500).json({ ok: false, error: err instanceof Error ? err.message : String(err) });
  }
});
