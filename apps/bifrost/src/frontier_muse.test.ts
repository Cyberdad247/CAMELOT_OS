// SPDX-License-Identifier: MIT
import express from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  CHIMERA_NODE_UUID,
  FrontierMuseBridge,
  WORLDTREE_ROOT_UUID,
  createFrontierMuseRouter,
} from './frontier_muse';
import type { SmsGatewayClient } from './sms_gateway_adapter';

describe('Frontier Muse Bifrost Bridge & Sir-Muse Veil', () => {
  let bridge: FrontierMuseBridge;
  let mockSmsGateway: SmsGatewayClient;

  beforeEach(() => {
    process.env.CLIPROXY_API_KEY = process.env.CLIPROXY_API_KEY || 'test-cliproxy-key';
    mockSmsGateway = {
      sendSms: vi.fn().mockResolvedValue({ success: true, messageId: 'sms-123' }),
    } as unknown as SmsGatewayClient;

    bridge = new FrontierMuseBridge({
      museNodeUrl: 'http://100.80.15.18:8400',
      operatorPhone: '+12165864607',
      smsGateway: mockSmsGateway,
      autoSmsOnRiskGate: true,
    });
  });

  describe('Telemetry & State Invariants', () => {
    it('reports online state conforming to 4GB RAM ceiling and 512MB cartridge limit', () => {
      const state = bridge.getState();
      expect(state.online).toBe(true);
      expect(state.ip).toBe('100.80.15.18');
      expect(state.veilActive).toBe(true);
      expect(state.governingKnight).toContain('SIR_MUSE');
      expect(state.twinAgent).toBe('pepper');
      expect(state.twinCoordinates).toBe('100.80.15.18:8400');
      expect(state.ramLimitMb).toBe(4096);
      expect(state.cartridgeLimitMb).toBe(512);
      expect(state.ramUsedMb).toBeLessThanOrEqual(512);
      expect(state.activeTasksCount).toBe(0);
      expect(state.pendingApprovalsCount).toBe(0);
      expect(state.mirroredKnightsCount).toBeGreaterThanOrEqual(8);
    });
  });

  describe('Sir-Muse Veil: Knight Mirroring & Mobile Link', () => {
    it('initializes canonical knights in the veil mirror matrix including twin Pepper', () => {
      const mirrors = bridge.getVeilMirrors();
      const knightIds = mirrors.map((m) => m.knightId);
      expect(knightIds).toContain('MERLIN_Ω');
      expect(knightIds).toContain('ANYA_Ω');
      expect(knightIds).toContain('LADY_MNEMOSYNE');
      expect(knightIds).toContain('LUKAS_Ω');
      expect(knightIds).toContain('SIR_HELIOS');
      expect(knightIds).toContain('PEPPER');
    });

    it('coordinates state and directives with twin Pepper on the muse node', () => {
      const res = bridge.coordinateWithTwinPepper('SYNC_WORKSPACE_STATE', { branch: 'main' });
      expect(res.status).toBe('COORDINATED_SYNCHRONIZED');
      expect(res.twinCounterpart).toBe('pepper');
      expect(res.twinCoordinates).toBe('100.80.15.18:8400');
      expect(res.authenticated).toBe(true);

      const mirrors = bridge.getVeilMirrors();
      const pepperMirror = mirrors.find((m) => m.knightId === 'PEPPER');
      expect(pepperMirror?.lastThought).toContain('100.80.15.18:8400');
    });

    it('updates knight mirror state dynamically', () => {
      const updated = bridge.updateKnightMirror(
        'MERLIN_Ω',
        'Refactoring Directed Acyclic Graph topology for cellular routing',
        'ACTIVE_PULSE',
      );
      expect(updated.knightId).toBe('MERLIN_Ω');
      expect(updated.status).toBe('ACTIVE_PULSE');
      expect(updated.lastThought).toContain('Refactoring Directed Acyclic Graph');
      expect(updated.mirroredToPhone).toBe(true);
    });

    it('mirrors high-priority knight alerts directly to operator phone via SMS', async () => {
      const sent = await bridge.mirrorToPhone(
        'Merlin has detected an architectural bottleneck on port 3001',
        'HIGH',
      );
      expect(sent).toBe(true);
      expect(mockSmsGateway.sendSms).toHaveBeenCalledTimes(1);
      const call = (mockSmsGateway.sendSms as any).mock.calls[0][0];
      expect(call.phoneNumbers).toEqual(['+12165864607']);
      expect(call.message).toContain('HIGH URGENCY');
    });
  });

  describe('Lady Mnemosyne CloudBrain Chimera Transformation', () => {
    it('executes Chimera transformation tethering to CloudBrain node ba87d454', () => {
      const res = bridge.executeChimeraTransformation({
        sourceKnight: 'SIR_HELIOS',
        title: 'Cellular Veil Bridge',
        text: 'Synchronizing Excalibur mobile sentinel with Bifrost bridge and Lady Mnemosyne.',
      });
      expect(res.transformationId).toMatch(/^CHIMERA-[A-F0-9]{6}$/);
      expect(res.sourceKnight).toBe('SIR_HELIOS');
      expect(res.chimeraNodeUuid).toBe(CHIMERA_NODE_UUID);
      expect(res.worldTreeRootUuid).toBe(WORLDTREE_ROOT_UUID);
      expect(res.status).toBe('LIVING_CLOUDBRAIN_EMBEDDED');
      expect(res.triplets.length).toBeGreaterThanOrEqual(3);
      expect(res.symbolectAnchor).toContain('|🧠⊗(⚡💬)⟩');

      // Check Lady Mnemosyne's mirror was updated in the veil
      const mirrors = bridge.getVeilMirrors();
      const mnemosyne = mirrors.find((m) => m.knightId === 'LADY_MNEMOSYNE');
      expect(mnemosyne?.lastThought).toContain(res.transformationId);
    });
  });

  describe('Risk Evaluation & Dispatch', () => {
    it('evaluates safe read-only queries with low risk and auto-completes', async () => {
      const task = await bridge.dispatchTask('Inspect directory status and list files');
      expect(task.risk).toBe(10);
      expect(task.status).toBe('COMPLETED');
      expect(task.output).toContain('Landlock sandbox');
      expect(task.smsPaged).toBe(false);
      expect(mockSmsGateway.sendSms).not.toHaveBeenCalled();
    });

    it('intercepts high-risk destructive tasks and generates Iron Gate nonce + SMS page', async () => {
      const task = await bridge.dispatchTask('rm -rf /tmp/test && delete database logs');
      expect(task.risk).toBeGreaterThanOrEqual(50);
      expect(task.status).toBe('PENDING_APPROVAL');
      expect(task.nonce).toMatch(/^0x[A-F0-9]{8}$/);
      expect(task.grantKey).toContain(task.nonce ?? '');
      expect(task.smsPaged).toBe(true);
      expect(mockSmsGateway.sendSms).toHaveBeenCalledTimes(1);

      // Verify state reflects pending approval
      const state = bridge.getState();
      expect(state.pendingApprovalsCount).toBe(1);
    });

    it('resolves approval with valid nonce and completes task execution', async () => {
      const task = await bridge.dispatchTask('exec command kill background workers');
      expect(task.status).toBe('PENDING_APPROVAL');
      const nonce = task.nonce ?? '';

      const resolved = await bridge.resolveApproval(nonce, true, 'operator_sms');
      expect(resolved).not.toBeNull();
      expect(resolved?.status).toBe('COMPLETED');
      expect(resolved?.output).toContain('Landlock sandbox');

      const state = bridge.getState();
      expect(state.pendingApprovalsCount).toBe(0);
    });

    it('rejects approval when denied, leaving zero state mutation', async () => {
      const task = await bridge.dispatchTask('format root partition');
      expect(task.status).toBe('PENDING_APPROVAL');
      const nonce = task.nonce ?? '';

      const resolved = await bridge.resolveApproval(nonce, false, 'operator_sms');
      expect(resolved).not.toBeNull();
      expect(resolved?.status).toBe('REJECTED');
      expect(resolved?.output).toContain('Rejected by operator_sms');
    });
  });

  describe('Frontier Muse Router Endpoints', () => {
    it('creates router with all required endpoints', () => {
      const router = createFrontierMuseRouter(bridge);
      expect(router).toBeDefined();
      expect(typeof router).toBe('function');
    });

    it('has tailscale telemetry and ping endpoints configured', () => {
      const router = createFrontierMuseRouter(bridge);
      // Express router stack inspection
      const routes = (router as unknown as { stack: Array<{ route?: { path: string } }> }).stack
        .filter((r) => r.route)
        .map((r) => r.route?.path);
      expect(routes).toContain('/tailscale/telemetry');
      expect(routes).toContain('/tailscale/ping');
      expect(routes).toContain('/veil/pepper/telemetry');
      expect(routes).toContain('/veil/pepper/coordinate');
      expect(routes).toContain('/veil/pepper/nose');
      expect(routes).toContain('/veil/pepper/nose/status');
      expect(routes).toContain('/veil/pepper/infer');
      expect(routes).toContain('/veil/pepper/proxy-status');
    });
  });

  describe('Pepper Muse Twin Nose Access & Olfactory Concierge', () => {
    it('grants Pepper nose access to Lady Aurelia olfactory matrix with Pink Peppercorn notes', () => {
      const match = bridge.matchOlfactoryForPepper({
        intent: 'sovereign focus and intense work',
        mood: 'clarity',
      });

      expect(match.status).toBe('SUCCESS');
      expect(match.matchedProfile).toBe('Royal Oud & Bergamot');
      expect(match.olfactoryNotes).toContain('Pink Peppercorn');
      expect(match.governingConcierge).toBe('LADY_AURELIA_Ω');
      expect(match.twinRecipient).toBe('pepper');
      expect(match.variantSku).toBe('VAR-BODYSPRAY-OUD');
      expect(match.cliproxyAvailable).toBe(true);
    });

    it('matches Midnight Incense for sacred/meditative intent', () => {
      const match = bridge.matchOlfactoryForPepper({
        intent: 'sacred meditation in the sanctuary',
        mood: 'peace',
      });

      expect(match.status).toBe('SUCCESS');
      expect(match.matchedProfile).toBe('Midnight Incense');
      expect(match.olfactoryNotes).toContain('Frankincense');
    });

    it('correctly strips banned semantic markers per brand singularity', () => {
      const match = bridge.matchOlfactoryForPepper({
        intent: 'sacred apothecary illumination ritual',
      });

      expect(match.strippedMarkers).toContain('apothecary');
      expect(match.strippedMarkers).toContain('illumination');
    });
  });
});
