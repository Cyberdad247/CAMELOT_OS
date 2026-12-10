import { useEffect, useRef } from 'react';
import { cn } from '../../lib/utils';

export interface AudioWaveformProps {
  active: boolean;
  accentColor?: string;
  mediaStream?: MediaStream | null;
  barCount?: number;
  width?: number;
  height?: number;
  className?: string;
}

interface DrawBarsOptions {
  width: number;
  height: number;
  accentColor: string;
  opacity: number;
  glow: boolean;
}

const STANDBY_BAR_HEIGHT = 4;
const STANDBY_OPACITY = 0.35;

function drawBars(
  ctx: CanvasRenderingContext2D,
  barHeights: Float32Array,
  { width, height, accentColor, opacity, glow }: DrawBarsOptions,
): void {
  const count = barHeights.length;
  ctx.clearRect(0, 0, width, height);
  if (count === 0) return;

  const gap = Math.max(2, Math.floor(width / (count * 3)));
  const totalGap = gap * (count - 1);
  const barWidth = Math.max(2, (width - totalGap) / count);
  const totalWidth = count * barWidth + totalGap;
  const startX = Math.max(0, (width - totalWidth) / 2);

  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.fillStyle = accentColor;
  ctx.shadowColor = glow ? accentColor : 'transparent';
  ctx.shadowBlur = glow ? 6 : 0;

  for (let i = 0; i < count; i++) {
    const barHeight = Math.max(STANDBY_BAR_HEIGHT, Math.min(height, barHeights[i]));
    const x = startX + i * (barWidth + gap);
    const y = height - barHeight;
    ctx.fillRect(x, y, barWidth, barHeight);
  }

  ctx.restore();
}

export function AudioWaveform({
  active,
  accentColor = '#D4AF37',
  mediaStream = null,
  barCount = 16,
  width = 120,
  height = 32,
  className,
}: AudioWaveformProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const count = Math.max(1, Math.floor(barCount));
    const barHeights = new Float32Array(count);

    // Standby state: subtle low-profile bars without an active animation loop
    if (!active) {
      barHeights.fill(STANDBY_BAR_HEIGHT);
      drawBars(ctx, barHeights, {
        width,
        height,
        accentColor,
        opacity: STANDBY_OPACITY,
        glow: false,
      });
      return;
    }

    // Reduced-motion path: single static high-contrast bar pattern, no RAF loop
    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);

    if (prefersReducedMotion) {
      const center = (count - 1) / 2 || 1;
      for (let i = 0; i < count; i++) {
        const dist = Math.abs(i - center) / center;
        const envelope = 1 - 0.55 * dist * dist;
        const modulation = 0.72 + 0.28 * Math.sin(i * 1.15 + 0.6);
        barHeights[i] = Math.max(STANDBY_BAR_HEIGHT, height * envelope * modulation);
      }
      drawBars(ctx, barHeights, {
        width,
        height,
        accentColor,
        opacity: 1,
        glow: true,
      });
      return;
    }

    // Live Web Audio API analyzer (optional, falls back to deterministic simulation)
    let audioContext: AudioContext | null = null;
    let analyser: AnalyserNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let frequencyData: Uint8Array<ArrayBuffer> | null = null;

    if (mediaStream && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;

      if (AudioCtx) {
        try {
          audioContext = new AudioCtx();
          analyser = audioContext.createAnalyser();
          analyser.fftSize = 64;
          analyser.smoothingTimeConstant = 0.8;
          source = audioContext.createMediaStreamSource(mediaStream);
          source.connect(analyser);
          frequencyData = new Uint8Array(analyser.frequencyBinCount);
        } catch {
          if (audioContext && audioContext.state !== 'closed') {
            void Promise.resolve(audioContext.close()).catch(() => {});
          }
          audioContext = null;
          analyser = null;
          source = null;
          frequencyData = null;
        }
      }
    }

    let rafId: number | null = null;
    let cancelled = false;
    const center = (count - 1) / 2 || 1;

    const renderFrame = (timestamp: number) => {
      if (cancelled) return;

      if (analyser && frequencyData) {
        analyser.getByteFrequencyData(frequencyData);
        const binCount = frequencyData.length;
        for (let i = 0; i < count; i++) {
          const binIndex = Math.min(binCount - 1, Math.floor((i / count) * binCount));
          const normalized = frequencyData[binIndex] / 255;
          barHeights[i] = Math.max(STANDBY_BAR_HEIGHT, normalized * height);
        }
      } else {
        const t = timestamp * 0.004;
        for (let i = 0; i < count; i++) {
          const dist = Math.abs(i - center) / center;
          const envelope = 1 - 0.55 * dist * dist;
          const wave =
            0.5 + 0.35 * Math.sin(t * 1.8 + i * 0.55) + 0.15 * Math.cos(t * 3.1 - i * 0.9);
          barHeights[i] = Math.max(
            STANDBY_BAR_HEIGHT,
            Math.min(height, height * (0.18 + 0.82 * envelope * wave)),
          );
        }
      }

      drawBars(ctx, barHeights, {
        width,
        height,
        accentColor,
        opacity: 1,
        glow: true,
      });

      rafId = window.requestAnimationFrame(renderFrame);
    };

    rafId = window.requestAnimationFrame(renderFrame);

    return () => {
      cancelled = true;
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (source) {
        try {
          source.disconnect();
        } catch {
          // Ignore teardown disconnect errors
        }
      }
      if (analyser) {
        try {
          analyser.disconnect();
        } catch {
          // Ignore teardown disconnect errors
        }
      }
      if (audioContext && audioContext.state !== 'closed') {
        void Promise.resolve(audioContext.close()).catch(() => {});
      }
    };
  }, [active, accentColor, mediaStream, barCount, width, height]);

  return (
    <canvas
      ref={canvasRef}
      width={width}
      height={height}
      aria-hidden="true"
      data-testid="audio-waveform-canvas"
      data-active={active ? 'true' : 'false'}
      className={cn('block select-none', className)}
    />
  );
}
