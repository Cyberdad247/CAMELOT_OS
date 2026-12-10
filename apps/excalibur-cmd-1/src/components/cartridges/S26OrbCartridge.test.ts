// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  S26OrbCartridge,
  EXCALIBUR_ORB_URL,
  EXCALIBUR_ORB_ORIGIN,
  EXCALIBUR_ORB_LOCAL_URL,
} from './S26OrbCartridge';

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

describe('S26OrbCartridge (Unified Native WorldTree + Classic /orb + Vercel Aperture)', () => {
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
    vi.stubGlobal('navigator', {
      vibrate: vi.fn(),
    });
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('mounts NativeOrbConsole by default without recursive iframe overhead', () => {
    render(
      React.createElement(S26OrbCartridge, {
        operator: 'VaShawn O. Head (Vizion)',
        leaseId: 'EXCALIBUR_LEASE_SOVEREIGN_V1000',
        telemetry: null,
      }),
    );

    expect(screen.getByTestId('native-orb-console')).toBeInTheDocument();
    expect(screen.getByTestId('sovereign-voice-orb')).toBeInTheDocument();
    expect(screen.queryByTestId('s26-orb-iframe')).not.toBeInTheDocument();
  });

  it('switches cleanly between Native WorldTree, Local Mirror (/orb/index.html), and Live Vercel', () => {
    render(
      React.createElement(S26OrbCartridge, {
        operator: 'VaShawn O. Head (Vizion)',
        leaseId: 'EXCALIBUR_LEASE_SOVEREIGN_V1000',
        telemetry: null,
      }),
    );

    // Classic /orb button inside NativeOrbConsole switches to local mirror iframe
    fireEvent.click(screen.getByRole('button', { name: /classic \/orb/i }));
    const localIframe = screen.getByTestId('s26-orb-iframe') as HTMLIFrameElement;
    expect(localIframe).toHaveAttribute('src', EXCALIBUR_ORB_LOCAL_URL);
    expect(localIframe.getAttribute('allow')).toContain('microphone');

    // Switch to Live Vercel iframe
    fireEvent.click(screen.getByRole('button', { name: /live vercel/i }));
    expect(screen.getByTestId('s26-orb-iframe')).toHaveAttribute('src', EXCALIBUR_ORB_URL);

    // Switch back to Native WorldTree console
    fireEvent.click(screen.getByRole('button', { name: /native worldtree/i }));
    expect(screen.getByTestId('native-orb-console')).toBeInTheDocument();
    expect(screen.queryByTestId('s26-orb-iframe')).not.toBeInTheDocument();
  });

  it('prevents infinite iframe recursion when hosted directly on excalibur-s26-orb.vercel.app', () => {
    render(
      React.createElement(S26OrbCartridge, {
        operator: 'VaShawn O. Head (Vizion)',
        leaseId: 'EXCALIBUR_LEASE_SOVEREIGN_V1000',
        telemetry: null,
        initialMode: 'vercel',
        hostOriginOverride: EXCALIBUR_ORB_ORIGIN,
      }),
    );

    const iframe = screen.getByTestId('s26-orb-iframe') as HTMLIFrameElement;
    expect(iframe).toHaveAttribute('src', EXCALIBUR_ORB_LOCAL_URL);
    expect(screen.getByText(/recursion shield active/i)).toBeInTheDocument();
  });

  it('dispatches EXCALIBUR_SHELL_HANDSHAKE on iframe load and EXCALIBUR_EXECUTE_RUNE on quick rune click', () => {
    render(
      React.createElement(S26OrbCartridge, {
        operator: 'VaShawn O. Head (Vizion)',
        leaseId: 'EXCALIBUR_LEASE_SOVEREIGN_V1000',
        telemetry: null,
        initialMode: 'vercel',
      }),
    );

    const iframe = screen.getByTestId('s26-orb-iframe') as HTMLIFrameElement;
    const postMessageSpy = vi.fn();
    Object.defineProperty(iframe, 'contentWindow', {
      value: { postMessage: postMessageSpy },
      configurable: true,
    });

    fireEvent.load(iframe);
    expect(postMessageSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'EXCALIBUR_SHELL_HANDSHAKE',
        source: 'excalibur-cmd-1',
        leaseId: 'EXCALIBUR_LEASE_SOVEREIGN_V1000',
      }),
      EXCALIBUR_ORB_ORIGIN,
    );

    const statusBtn = screen.getByRole('button', { name: '//STATUS' });
    fireEvent.click(statusBtn);
    expect(postMessageSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        type: 'EXCALIBUR_EXECUTE_RUNE',
        rune: '//STATUS',
      }),
      EXCALIBUR_ORB_ORIGIN,
    );
  });

  it('handles EXCALIBUR_SWITCH_CARTRIDGE from trusted Vercel origin and ignores untrusted origins', () => {
    const onSelectCartridge = vi.fn();
    render(
      React.createElement(S26OrbCartridge, {
        operator: 'VaShawn O. Head (Vizion)',
        leaseId: 'EXCALIBUR_LEASE_SOVEREIGN_V1000',
        telemetry: null,
        onSelectCartridge,
      }),
    );

    window.dispatchEvent(
      new MessageEvent('message', {
        origin: 'https://evil.example.com',
        data: { type: 'EXCALIBUR_SWITCH_CARTRIDGE', cartridgeId: 'kba-executive' },
      }),
    );
    expect(onSelectCartridge).not.toHaveBeenCalled();

    window.dispatchEvent(
      new MessageEvent('message', {
        origin: EXCALIBUR_ORB_ORIGIN,
        data: { type: 'EXCALIBUR_SWITCH_CARTRIDGE', cartridgeId: 'kba-executive' },
      }),
    );
    expect(onSelectCartridge).toHaveBeenCalledWith('kba-executive');
  });
});
