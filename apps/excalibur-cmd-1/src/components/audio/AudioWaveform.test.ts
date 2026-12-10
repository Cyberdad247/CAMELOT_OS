// @vitest-environment jsdom

import '@testing-library/jest-dom/vitest';
import { cleanup, render, screen } from '@testing-library/react';
import React from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AudioWaveform } from './AudioWaveform';

interface MockCanvasContext {
  clearRect: ReturnType<typeof vi.fn>;
  fillRect: ReturnType<typeof vi.fn>;
  save: ReturnType<typeof vi.fn>;
  restore: ReturnType<typeof vi.fn>;
  globalAlpha: number;
  fillStyle: string;
  shadowColor: string;
  shadowBlur: number;
}

function createMockCanvasContext(): MockCanvasContext {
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

describe('AudioWaveform', () => {
  let mockCtx: MockCanvasContext;
  let rafMock: ReturnType<typeof vi.fn>;
  let cancelRafMock: ReturnType<typeof vi.fn>;
  let rafCallback: FrameRequestCallback | null;

  beforeEach(() => {
    mockCtx = createMockCanvasContext();
    rafCallback = null;

    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      mockCtx as unknown as CanvasRenderingContext2D,
    );

    rafMock = vi.fn((cb: FrameRequestCallback) => {
      rafCallback = cb;
      return 42;
    });
    cancelRafMock = vi.fn();

    vi.stubGlobal('requestAnimationFrame', rafMock);
    vi.stubGlobal('cancelAnimationFrame', cancelRafMock);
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

  it('renders standby bars in idle state without starting an animation loop', () => {
    render(React.createElement(AudioWaveform, { active: false, barCount: 16 }));

    const canvas = screen.getByTestId('audio-waveform-canvas');
    expect(canvas).toBeInTheDocument();
    expect(canvas).toHaveAttribute('aria-hidden', 'true');
    expect(canvas).toHaveAttribute('data-active', 'false');
    expect(rafMock).not.toHaveBeenCalled();

    expect(mockCtx.clearRect).toHaveBeenCalledWith(0, 0, 120, 32);
    expect(mockCtx.fillRect).toHaveBeenCalledTimes(16);
    expect(mockCtx.globalAlpha).toBe(0.35);

    for (const call of mockCtx.fillRect.mock.calls) {
      expect(call[3]).toBe(4);
    }
  });

  it('starts a requestAnimationFrame loop and draws simulated spectrum bars when active', () => {
    render(
      React.createElement(AudioWaveform, {
        active: true,
        accentColor: '#00FFCC',
        barCount: 12,
      }),
    );

    const canvas = screen.getByTestId('audio-waveform-canvas');
    expect(canvas).toHaveAttribute('data-active', 'true');
    expect(rafMock).toHaveBeenCalledTimes(1);
    expect(rafCallback).not.toBeNull();

    rafCallback?.(1000);

    expect(mockCtx.fillStyle).toBe('#00FFCC');
    expect(mockCtx.globalAlpha).toBe(1);
    expect(mockCtx.fillRect).toHaveBeenCalledTimes(12);
    expect(rafMock).toHaveBeenCalledTimes(2);
  });

  it('skips requestAnimationFrame and renders a static high-contrast pattern when prefers-reduced-motion is enabled', () => {
    vi.stubGlobal(
      'matchMedia',
      vi.fn().mockImplementation((query: string) => ({
        matches: query === '(prefers-reduced-motion: reduce)',
        media: query,
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    );

    render(React.createElement(AudioWaveform, { active: true, barCount: 10 }));

    const canvas = screen.getByTestId('audio-waveform-canvas');
    expect(canvas).toHaveAttribute('data-active', 'true');
    expect(rafMock).not.toHaveBeenCalled();
    expect(mockCtx.globalAlpha).toBe(1);
    expect(mockCtx.fillRect).toHaveBeenCalledTimes(10);
  });

  it('cancels animation frame and closes AudioContext on unmount', () => {
    const closeMock = vi.fn().mockResolvedValue(undefined);
    const disconnectMock = vi.fn();
    const connectMock = vi.fn();
    const getByteFrequencyDataMock = vi.fn((arr: Uint8Array) => {
      arr.fill(128);
    });

    const MockAudioContext = vi.fn(function (this: Record<string, unknown>) {
      this.state = 'running';
      this.close = closeMock;
      this.createAnalyser = vi.fn(() => ({
        fftSize: 0,
        smoothingTimeConstant: 0,
        frequencyBinCount: 32,
        getByteFrequencyData: getByteFrequencyDataMock,
        disconnect: disconnectMock,
      }));
      this.createMediaStreamSource = vi.fn(() => ({
        connect: connectMock,
        disconnect: disconnectMock,
      }));
    });

    vi.stubGlobal('AudioContext', MockAudioContext);

    const fakeStream = {} as MediaStream;
    const { unmount } = render(
      React.createElement(AudioWaveform, {
        active: true,
        mediaStream: fakeStream,
      }),
    );

    expect(rafMock).toHaveBeenCalledTimes(1);
    expect(MockAudioContext).toHaveBeenCalledTimes(1);
    expect(connectMock).toHaveBeenCalledTimes(1);

    rafCallback?.(16);
    expect(getByteFrequencyDataMock).toHaveBeenCalledTimes(1);

    unmount();

    expect(cancelRafMock).toHaveBeenCalledWith(42);
    expect(closeMock).toHaveBeenCalledTimes(1);
  });
});
