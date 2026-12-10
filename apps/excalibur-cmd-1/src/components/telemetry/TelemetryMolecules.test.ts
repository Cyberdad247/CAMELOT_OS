// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MemoryGauge } from './MemoryGauge';
import { NetworkMeshNode } from './NetworkMeshNode';

describe('Telemetry Molecules Suite', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  describe('MemoryGauge', () => {
    it('renders linear variant with 4096MB default ceiling and accessible meter semantics', () => {
      render(React.createElement(MemoryGauge, { usedMB: 2048 }));

      const meter = screen.getByRole('meter');
      expect(meter).toBeInTheDocument();
      expect(meter).toHaveAttribute('aria-valuemin', '0');
      expect(meter).toHaveAttribute('aria-valuemax', '4096');
      expect(meter).toHaveAttribute('aria-valuenow', '2048');
      expect(meter).toHaveAttribute('aria-label', expect.stringContaining('50%'));
      expect(meter).toHaveAttribute('data-variant', 'linear');
      expect(meter).toHaveAttribute('data-warning', 'false');

      const statusText = screen.getByText('2048 / 4096 MB (50%)');
      expect(statusText).toHaveAttribute('aria-live', 'polite');
      expect(statusText).toHaveAttribute('aria-atomic', 'true');
      expect(statusText).toHaveStyle({ color: '#D4AF37' });

      const fill = screen.getByTestId('memory-gauge-fill');
      expect(fill).toHaveStyle({ width: '50%', backgroundColor: '#D4AF37' });
    });

    it('renders circular SVG ring gauge variant with gold normal styling', () => {
      const { container } = render(
        React.createElement(MemoryGauge, {
          usedMB: 1024,
          ceilingMB: 4096,
          variant: 'circular',
          label: 'EDGE NODE',
        }),
      );

      const meter = screen.getByRole('meter');
      expect(meter).toHaveAttribute('data-variant', 'circular');
      expect(meter).toHaveAttribute('aria-valuenow', '1024');
      expect(meter).toHaveAttribute('aria-valuemax', '4096');
      expect(screen.getByText('25%')).toBeInTheDocument();
      expect(screen.getByText('EDGE NODE')).toBeInTheDocument();

      const liveRegion = container.querySelector('[aria-live="polite"]');
      expect(liveRegion).toBeInTheDocument();
      expect(liveRegion).toHaveAttribute('aria-atomic', 'true');

      const circles = container.querySelectorAll('circle');
      expect(circles).toHaveLength(2);
      expect(circles[1]).toHaveAttribute('stroke', '#D4AF37');
    });

    it('switches to garnet warning state at or above 85% ceiling on linear and circular variants', () => {
      const { unmount } = render(
        React.createElement(MemoryGauge, { usedMB: 3482, ceilingMB: 4096 }),
      );

      const linearMeter = screen.getByRole('meter');
      expect(linearMeter).toHaveAttribute('data-warning', 'true');
      expect(screen.getByTestId('memory-gauge-fill')).toHaveStyle({
        backgroundColor: '#DE4258',
      });

      unmount();

      const { container } = render(
        React.createElement(MemoryGauge, {
          usedMB: 3600,
          ceilingMB: 4096,
          variant: 'circular',
        }),
      );

      expect(screen.getByRole('meter')).toHaveAttribute('data-warning', 'true');
      const circles = container.querySelectorAll('circle');
      expect(circles[1]).toHaveAttribute('stroke', '#DE4258');
    });
  });

  describe('NetworkMeshNode', () => {
    it('renders node name, Tailscale IP, role label, latency formatting, and status badge', () => {
      render(
        React.createElement(NetworkMeshNode, {
          name: 'CYBERTRONIA',
          tailscaleIp: '100.64.0.12',
          latencyMs: 18,
          status: 'ONLINE',
          roleLabel: 'SOVEREIGN',
        }),
      );

      expect(screen.getByText('CYBERTRONIA')).toBeInTheDocument();
      expect(screen.getByText('100.64.0.12')).toBeInTheDocument();
      expect(screen.getByText('SOVEREIGN')).toBeInTheDocument();
      expect(screen.getByText('ONLINE')).toBeInTheDocument();

      const latencyBadge = screen.getByTestId('network-latency-badge');
      expect(latencyBadge).toHaveTextContent('18ms');
      expect(latencyBadge).toHaveAttribute('data-latency-tier', 'emerald');
    });

    it('applies gold (<120ms) and garnet (>=120ms) latency tiers accurately', () => {
      const { rerender } = render(
        React.createElement(NetworkMeshNode, {
          name: 'RELAY-01',
          tailscaleIp: '100.64.0.44',
          latencyMs: 85,
          status: 'SYNCING',
        }),
      );

      expect(screen.getByTestId('network-latency-badge')).toHaveAttribute(
        'data-latency-tier',
        'gold',
      );
      expect(screen.getByTestId('network-latency-badge')).toHaveTextContent('85ms');

      rerender(
        React.createElement(NetworkMeshNode, {
          name: 'RELAY-01',
          tailscaleIp: '100.64.0.44',
          latencyMs: 145,
          status: 'DEGRADED',
        }),
      );

      expect(screen.getByTestId('network-latency-badge')).toHaveAttribute(
        'data-latency-tier',
        'garnet',
      );
      expect(screen.getByTestId('network-latency-badge')).toHaveTextContent('145ms');
    });

    it('renders interactive 44px button when onSelect is provided and triggers haptic feedback on click', () => {
      const vibrateSpy = vi.fn().mockReturnValue(true);
      Object.defineProperty(navigator, 'vibrate', {
        value: vibrateSpy,
        configurable: true,
        writable: true,
      });

      const onSelect = vi.fn();
      render(
        React.createElement(NetworkMeshNode, {
          name: 'S26-ULTRA',
          tailscaleIp: '100.64.0.99',
          latencyMs: 22,
          status: 'ONLINE',
          selected: true,
          onSelect,
        }),
      );

      const button = screen.getByRole('button');
      expect(button).toHaveClass('min-h-[44px]');
      expect(button).toHaveAttribute('aria-pressed', 'true');

      fireEvent.click(button);

      expect(vibrateSpy).toHaveBeenCalledWith(14);
      expect(onSelect).toHaveBeenCalledTimes(1);
    });
  });
});
