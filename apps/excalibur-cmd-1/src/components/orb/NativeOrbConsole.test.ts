// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import * as haptics from '../../lib/haptics';
import type { TelemetryData } from '../../types';
import { NativeOrbConsole } from './NativeOrbConsole';

function createMockCanvasContext() {
  return {
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    save: vi.fn(),
    restore: vi.fn(),
    globalAlpha: 1,
    fillStyle: '',
    shadowColor: '',
    shadowBlur: 0,
  };
}

const SAMPLE_TELEMETRY: TelemetryData = {
  timestamp: 1733673371000,
  globalLoad: 24.5,
  activeLeases: 4,
  networkEgress: 12.8,
  ramUsageMB: 1850,
  ramCeilingMB: 4096,
  ramPercent: 45.2,
  madvReclaimedMB: 210,
  hardwareCeiling: '4GB_NODE',
  alerts: [],
};

describe('NativeOrbConsole', () => {
  beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      createMockCanvasContext() as unknown as CanvasRenderingContext2D,
    );

    vi.stubGlobal(
      'requestAnimationFrame',
      vi.fn(() => 101),
    );
    vi.stubGlobal('cancelAnimationFrame', vi.fn());
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('renders hero welcome, voice orb, header bar, and quick runes', () => {
    const onOpenClassicOrb = vi.fn();

    render(
      React.createElement(NativeOrbConsole, {
        operator: 'VaShawn O. Head (Vizion)',
        leaseId: 'EXCALIBUR_LEASE_V1000',
        telemetry: SAMPLE_TELEMETRY,
        onOpenClassicOrb,
      }),
    );

    expect(screen.getByText('EXCALIBUR S26 ORB // WORLDTREE')).toBeInTheDocument();
    expect(screen.getByText('VPS HUB :8095')).toBeInTheDocument();
    expect(screen.getByTestId('celestial-phase-pill')).toHaveTextContent(
      /NIGHT LATTICE|SOLAR LATTICE/,
    );
    expect(screen.getByTestId('hero-orb-stage')).toBeInTheDocument();
    expect(screen.getByText(/VaShawn O\. Head \(Vizion\)/)).toBeInTheDocument();
    expect(screen.getByTestId('sovereign-voice-orb')).toBeInTheDocument();
    expect(screen.getByTestId('audio-waveform-canvas')).toHaveAttribute('data-active', 'false');

    // Verify quick runes & Omega Knights strip
    expect(screen.getByRole('button', { name: '//STATUS' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '//BOOT' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '//SYNC_VFS' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '//CRUCIBLE' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Omega_Merlin' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Omega_Anya' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Omega_Boris' })).toBeInTheDocument();

    // Classic /orb button
    fireEvent.click(screen.getByRole('button', { name: /Classic \/orb/i }));
    expect(onOpenClassicOrb).toHaveBeenCalledTimes(1);
  });

  it('executes a quick rune, appends user + Excalibur synthesized response, and calls onExecuteRune', () => {
    const onExecuteRune = vi.fn();

    render(
      React.createElement(NativeOrbConsole, {
        operator: 'Vizion',
        leaseId: 'LEASE_001',
        telemetry: SAMPLE_TELEMETRY,
        onExecuteRune,
      }),
    );

    fireEvent.click(screen.getByRole('button', { name: '//STATUS' }));

    expect(onExecuteRune).toHaveBeenCalledWith('//STATUS');

    const feed = screen.getByTestId('worldtree-chat-feed');
    expect(feed).toBeInTheDocument();
    expect(feed).toHaveTextContent('//STATUS');
    expect(feed).toHaveTextContent('EXCALIBUR // TELEMETRY');
    expect(feed).toHaveTextContent('1850 MB / 4096 MB (45.2%)');
    expect(screen.getByTestId('compact-orb-dock')).toBeInTheDocument();
  });

  it('submits text in the composer, appends messages, and clears the input', () => {
    render(
      React.createElement(NativeOrbConsole, {
        operator: 'Vizion',
        leaseId: 'LEASE_002',
        telemetry: SAMPLE_TELEMETRY,
      }),
    );

    const input = screen.getByLabelText('WorldTree directive input') as HTMLInputElement;
    fireEvent.change(input, { target: { value: 'Audit the WorldTree perimeter' } });
    expect(input.value).toBe('Audit the WorldTree perimeter');

    fireEvent.click(screen.getByRole('button', { name: 'Send directive' }));

    expect(input.value).toBe('');
    const feed = screen.getByTestId('worldtree-chat-feed');
    expect(feed).toHaveTextContent('Audit the WorldTree perimeter');
    expect(feed).toHaveTextContent('EXCALIBUR // MERLIN');
  });

  it('toggles the Voice Orb active listening state with success haptics', () => {
    const hapticSpy = vi.spyOn(haptics, 'triggerHaptic');

    render(
      React.createElement(NativeOrbConsole, {
        operator: 'Vizion',
        leaseId: 'LEASE_003',
        telemetry: null,
      }),
    );

    const orbButton = screen.getByTestId('sovereign-voice-orb');
    expect(orbButton).toHaveAttribute('data-listening', 'false');
    expect(orbButton).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(orbButton);

    expect(hapticSpy).toHaveBeenCalledWith('success');
    expect(orbButton).toHaveAttribute('data-listening', 'true');
    expect(orbButton).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByTestId('audio-waveform-canvas')).toHaveAttribute('data-active', 'true');
    expect(screen.getByTestId('orb-listening-status')).toHaveTextContent(/VOCAL MATRIX ACTIVE/i);

    fireEvent.click(orbButton);

    expect(orbButton).toHaveAttribute('data-listening', 'false');
    expect(screen.getByTestId('audio-waveform-canvas')).toHaveAttribute('data-active', 'false');
  });

  it('opens and interacts with VPS Hermes, PhoneClaw, and Cloudbrain NB_09 drawers to update receipts', () => {
    const onExecuteRune = vi.fn();

    render(
      React.createElement(NativeOrbConsole, {
        operator: 'Vizion',
        leaseId: 'LEASE_004',
        telemetry: SAMPLE_TELEMETRY,
        onExecuteRune,
      }),
    );

    // 1. VPS Hermes drawer
    fireEvent.click(screen.getByRole('tab', { name: /VPS Hermes/i }));
    expect(screen.getByTestId('drawer-hermes')).toBeInTheDocument();
    expect(screen.getByText('100.110.180.18')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Connect Hermes VPS/i }));
    expect(screen.getByTestId('hermes-receipt')).toHaveTextContent(
      /Connected to Hermes VPS \(100\.110\.180\.18:8095\)/i,
    );

    fireEvent.click(screen.getByRole('button', { name: /Invoke Merlin Council/i }));
    expect(screen.getByTestId('hermes-receipt')).toHaveTextContent(
      /Merlin Council invoked on 100\.110\.180\.18/i,
    );
    expect(onExecuteRune).toHaveBeenCalledWith('Omega_Merlin');

    // 2. PhoneClaw drawer
    fireEvent.click(screen.getByRole('tab', { name: /PhoneClaw/i }));
    expect(screen.getByTestId('drawer-phoneclaw')).toBeInTheDocument();
    expect(screen.getByText('100.106.246.126:5555')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Screenshot/i }));
    expect(screen.getByTestId('phoneclaw-receipt')).toHaveTextContent(/Screenshot executed/i);

    fireEvent.click(screen.getByRole('button', { name: /Wake/i }));
    expect(screen.getByTestId('phoneclaw-receipt')).toHaveTextContent(/Wake executed/i);

    // 3. Cloudbrain NB_09 drawer
    fireEvent.click(screen.getByRole('tab', { name: /Cloudbrain NB_09/i }));
    expect(screen.getByTestId('drawer-cloudbrain')).toBeInTheDocument();

    const select = screen.getByLabelText('Cloudbrain Partition') as HTMLSelectElement;
    expect(select.value).toBe('Excalibur NB_09 (cf358ecd)');

    fireEvent.change(select, { target: { value: 'WorldTree Core' } });
    fireEvent.click(screen.getByRole('button', { name: /Query Cloudbrain/i }));
    expect(screen.getByTestId('cloudbrain-receipt')).toHaveTextContent(
      /Cloudbrain query synced → WorldTree Core/i,
    );
  });

  it('progressively enriches Hermes and Cloudbrain drawer receipts when live control-plane endpoints respond', async () => {
    const fetchSpy = vi.fn().mockImplementation(async (url: string) => {
      if (url === '/api/vps/hermes/connect') {
        return {
          ok: true,
          json: async () => ({
            connected: true,
            host: '100.110.180.18',
            endpoints: {
              bifrost: { reachable: true, rtt_ms: 14 },
              mesh: { reachable: true, rtt_ms: 19 },
            },
          }),
        };
      }
      if (url === '/api/cloudbrain/worldtree/query') {
        return {
          ok: true,
          json: async () => ({
            status: 'OK',
            matched_notebooks: [{ id: 'nb1' }, { id: 'nb2' }],
            answer: 'WorldTree Cloudbrain matched 2 notebook(s).',
          }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', fetchSpy);

    render(
      React.createElement(NativeOrbConsole, {
        operator: 'Vizion',
        leaseId: 'LEASE_LIVE',
        telemetry: SAMPLE_TELEMETRY,
      }),
    );

    fireEvent.click(screen.getByRole('tab', { name: /VPS Hermes/i }));
    fireEvent.click(screen.getByRole('button', { name: /Connect Hermes VPS/i }));
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/vps/hermes/connect',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(await screen.findByTestId('hermes-receipt')).toHaveTextContent(/19ms/i);

    fireEvent.click(screen.getByRole('tab', { name: /Cloudbrain NB_09/i }));
    fireEvent.click(screen.getByRole('button', { name: /Query Cloudbrain/i }));
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/cloudbrain/worldtree/query',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(await screen.findByTestId('cloudbrain-receipt')).toHaveTextContent(/2 notebooks/i);
  });

  it('opens the drawer requested via initialDrawer (classic /orb hand-off)', () => {
    render(
      React.createElement(NativeOrbConsole, {
        operator: 'Vizion',
        leaseId: 'LEASE_HANDOFF',
        telemetry: null,
        initialDrawer: 'phoneclaw',
      }),
    );
    expect(screen.getByTestId('drawer-phoneclaw')).toBeInTheDocument();
  });

  it('loads live WorldTree notebooks into the Cloudbrain partition picker', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(async (url: string) => {
        if (url === '/api/cloudbrain/worldtree/notebooks') {
          return {
            ok: true,
            json: async () => ({
              notebooks: [{ id: 'merlin-omega-root', title: 'Sovereign_Workspace: MERLIN_OMEGA' }],
            }),
          };
        }
        return { ok: false, status: 404, json: async () => ({}) };
      }),
    );

    render(
      React.createElement(NativeOrbConsole, {
        operator: 'Vizion',
        leaseId: 'LEASE_NB',
        telemetry: null,
        initialDrawer: 'cloudbrain',
      }),
    );

    expect(
      await screen.findByRole('option', { name: 'Sovereign_Workspace: MERLIN_OMEGA' }),
    ).toBeInTheDocument();
  });

  it('saves a note to Excalibur NB_09 and shows the S26 hardware gate banner on 403', async () => {
    const fetchSpy = vi.fn().mockImplementation(async (url: string) => {
      if (url === '/api/cloudbrain/excalibur/note') {
        return {
          ok: false,
          status: 403,
          json: async () => ({ error: 'S26_HARDWARE_GATE_LOCKED', caller_ip: '10.0.0.4' }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', fetchSpy);

    render(
      React.createElement(NativeOrbConsole, {
        operator: 'Vizion',
        leaseId: 'LEASE_NOTE',
        telemetry: null,
        initialDrawer: 'cloudbrain',
      }),
    );

    fireEvent.change(screen.getByLabelText('Excalibur NB_09 note'), {
      target: { value: 'Orb forged into Command Center' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Save Note to NB_09/i }));

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/cloudbrain/excalibur/note',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(await screen.findByTestId('cloudbrain-gate-banner')).toHaveTextContent(
      /S26 HARDWARE GATE LOCKED/i,
    );
  });

  it('dispatches a free-form PhoneClaw command through Hermes', async () => {
    const fetchSpy = vi.fn().mockImplementation(async (url: string) => {
      if (url === '/api/vps/hermes/dispatch') {
        return {
          ok: true,
          json: async () => ({ status: 'DISPATCHED_LIVE', receipt_id: 'hermes_1_abc' }),
        };
      }
      return { ok: false, status: 404, json: async () => ({}) };
    });
    vi.stubGlobal('fetch', fetchSpy);

    render(
      React.createElement(NativeOrbConsole, {
        operator: 'Vizion',
        leaseId: 'LEASE_PC',
        telemetry: null,
        initialDrawer: 'phoneclaw',
      }),
    );

    fireEvent.change(screen.getByLabelText('PhoneClaw command'), {
      target: { value: 'open camera' },
    });
    fireEvent.click(screen.getByRole('button', { name: /Send to S26/i }));

    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/vps/hermes/dispatch',
      expect.objectContaining({ method: 'POST' }),
    );
    expect(await screen.findByTestId('phoneclaw-receipt')).toHaveTextContent(/hermes_1_abc/);
  });
});
