// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App, { resolveInitialCartridge } from './App';
import { EDGE_FALLBACK_NODES } from './lib/edgeTelemetry';
import type { NodeRecord, TelemetryData } from './types';

vi.mock('./components/TelemetryHeader', () => ({
  TelemetryHeader: ({ telemetry }: { telemetry: TelemetryData | null }) =>
    React.createElement(
      'div',
      {
        'data-testid': 'telemetry-header',
        'data-ram': telemetry ? String(telemetry.ramUsageMB) : 'none',
      },
      telemetry ? `RAM:${telemetry.ramUsageMB}` : 'RAM:none',
    ),
}));

vi.mock('./components/NodeInventory', () => ({
  NodeInventory: ({ nodes }: { nodes: NodeRecord[] }) =>
    React.createElement(
      'div',
      { 'data-testid': 'node-inventory' },
      nodes.map((n) => `${n.id}:${n.status}`).join(','),
    ),
}));

vi.mock('./components/HolographicGlobe', () => ({
  HolographicGlobe: () => React.createElement('div', { 'data-testid': 'holographic-globe' }),
}));

vi.mock('./components/SovereignActions', () => ({
  SovereignActions: ({
    node,
    onAction,
  }: {
    node: NodeRecord | null;
    onAction: (id: string, action: string) => void;
  }) =>
    React.createElement(
      'div',
      { 'data-testid': 'sovereign-actions' },
      node
        ? React.createElement(
            'button',
            {
              type: 'button',
              'data-testid': 'trigger-isolate',
              onClick: () => onAction(node.id, 'isolate'),
            },
            `Isolate ${node.id} (${node.status})`,
          )
        : 'No node selected',
    ),
}));

vi.mock('./components/AlfredDock', () => ({
  AlfredDock: () => React.createElement('div', { 'data-testid': 'alfred-dock' }),
}));

vi.mock('./components/ExcaliburAuthCartridge', () => ({
  ExcaliburAuthCartridge: () =>
    React.createElement('div', { 'data-testid': 'excalibur-auth-cartridge' }),
}));

vi.mock('./components/auth/OnboardingFlow', () => ({
  OnboardingFlow: () => React.createElement('div', { 'data-testid': 'onboarding-flow' }),
}));

vi.mock('./components/dashboard/DesktopGrid', () => ({
  DesktopGrid: () => React.createElement('div', { 'data-testid': 'desktop-grid' }),
}));

vi.mock('./components/TenantCarousel', () => ({
  TenantCarousel: ({
    leaseId,
    operator,
    activeCartridge,
  }: {
    leaseId: string | null;
    operator: string;
    activeCartridge: string;
  }) =>
    React.createElement(
      'nav',
      { 'data-testid': 'tenant-carousel', 'data-active': activeCartridge },
      `${operator}:${leaseId}:${activeCartridge}`,
    ),
}));

vi.mock('./components/CartridgeLoadingFallback', () => ({
  CartridgeLoadingFallback: () =>
    React.createElement('div', { 'data-testid': 'cartridge-loading' }),
}));

vi.mock('./components/ErrorBoundary', () => ({
  ErrorBoundary: ({ children }: { children: React.ReactNode }) =>
    React.createElement('div', { 'data-testid': 'error-boundary' }, children),
}));

vi.mock('./components/cartridges/S26OrbCartridge', () => ({
  S26OrbCartridge: ({
    onExecuteRune,
  }: {
    onExecuteRune?: (rune: string) => void;
  }) =>
    React.createElement(
      'div',
      { 'data-testid': 's26-orb-cartridge' },
      React.createElement(
        'button',
        {
          type: 'button',
          'data-testid': 'orb-status-rune',
          onClick: () => onExecuteRune?.('//STATUS'),
        },
        'Orb //STATUS',
      ),
    ),
}));

vi.mock('./state/useEcosystemStore', () => ({
  useEcosystemStore: () => ({ deviceMode: 'desktop' }),
}));

class StubEventSource {
  static lastInstance: StubEventSource | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  close = vi.fn();

  constructor() {
    StubEventSource.lastInstance = this;
  }
}

describe('App operator access & edge resilience', () => {
  beforeEach(() => {
    StubEventSource.lastInstance = null;
    window.history.replaceState({}, '', '/');
    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: false,
        status: 404,
        json: async () => ({ error: 'Not Found' }),
      }),
    );
    vi.stubGlobal('EventSource', StubEventSource);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('mounts the operator console immediately with edge fallback nodes and telemetry when /api is static', async () => {
    render(React.createElement(App));

    expect(screen.queryByTestId('onboarding-flow')).not.toBeInTheDocument();
    expect(screen.queryByTestId('excalibur-auth-cartridge')).not.toBeInTheDocument();
    expect(await screen.findByTestId('tenant-carousel')).toHaveTextContent(
      'VaShawn O. Head (Vizion):EXCALIBUR_LEASE_SOVEREIGN_V1000:excalibur-ecc',
    );
    expect(screen.getByTestId('holographic-globe')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByTestId('node-inventory')).toHaveTextContent(EDGE_FALLBACK_NODES[0].id);
    });

    // Trigger SSE error (as on static Vercel Edge) and confirm 4GB edge telemetry snapshot activates
    StubEventSource.lastInstance?.onerror?.(new Event('error'));
    await waitFor(() => {
      expect(screen.getByTestId('telemetry-header')).not.toHaveAttribute('data-ram', 'none');
    });

    // Execute node action offline without window.alert failure
    const alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {});
    fireEvent.click(screen.getByTestId('trigger-isolate'));

    await waitFor(() => {
      expect(screen.getByTestId('node-inventory')).toHaveTextContent(
        `${EDGE_FALLBACK_NODES[0].id}:isolated`,
      );
    });
    expect(alertSpy).not.toHaveBeenCalled();
  });

  it('resolves initial cartridge from ?cartridge= query or excalibur-s26-orb hostname and keeps Orb mounted on //STATUS', async () => {
    expect(resolveInitialCartridge({ hostname: 'excalibur-s26-orb.vercel.app', search: '' })).toBe(
      'excalibur-s26-orb',
    );
    expect(
      resolveInitialCartridge({
        hostname: 'excalibur-s26-orb.vercel.app',
        search: '?cartridge=kba-executive',
      }),
    ).toBe('kba-executive');
    expect(resolveInitialCartridge({ hostname: 'localhost', search: '?cartridge=invalid' })).toBe(
      'excalibur-ecc',
    );

    window.history.replaceState({}, '', '/?cartridge=excalibur-s26-orb');
    render(React.createElement(App));

    const orb = await screen.findByTestId('s26-orb-cartridge');
    expect(orb).toBeInTheDocument();

    // Clicking conversational //STATUS inside Orb must NOT unmount S26OrbCartridge
    fireEvent.click(screen.getByTestId('orb-status-rune'));
    expect(screen.getByTestId('s26-orb-cartridge')).toBeInTheDocument();
  });
});
