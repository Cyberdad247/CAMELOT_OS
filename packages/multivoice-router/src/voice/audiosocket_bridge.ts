/**
 * packages/multivoice-router/src/voice/audiosocket_bridge.ts
 * ==============================================================================
 * Asterisk 22 AudioSocket Protocol Bridge & Real-Time Duplex Resampler
 * ==============================================================================
 * Assimilated from: AiPBX (Asterisk 22 AudioSocket C Module)
 * Protocol Spec: https://docs.asterisk.org/Configuration/Channel-Drivers/AudioSocket/
 *
 * Frame Format:
 * - 1 byte: Message Type (0x00=Hangup, 0x01=UUID, 0x03=DTMF, 0x10=Audio slin, 0xFF=Error)
 * - 2 bytes: Payload length (Big Endian uint16)
 * - N bytes: Payload (320 bytes = 20ms of 8 kHz 16-bit LE mono PCM for 0x10)
 */

export const AUDIOSOCKET_KIND = {
  HANGUP: 0x00,
  UUID: 0x01,
  DTMF: 0x03,
  AUDIO_8KHZ: 0x10,
  ERROR: 0xff,
} as const;

export type AudioSocketKind = (typeof AUDIOSOCKET_KIND)[keyof typeof AUDIOSOCKET_KIND];

export const PSTN_SAMPLE_RATE = 8000;
export const HD_LIVE_SAMPLE_RATE = 24000;
export const FRAME_DURATION_MS = 20;
export const SAMPLES_PER_FRAME_8K = (PSTN_SAMPLE_RATE * FRAME_DURATION_MS) / 1000; // 160 samples
export const BYTES_PER_FRAME_8K = SAMPLES_PER_FRAME_8K * 2; // 320 bytes
export const SAMPLES_PER_FRAME_24K = (HD_LIVE_SAMPLE_RATE * FRAME_DURATION_MS) / 1000; // 480 samples
export const BYTES_PER_FRAME_24K = SAMPLES_PER_FRAME_24K * 2; // 960 bytes

export interface AudioSocketMessage {
  kind: AudioSocketKind;
  length: number;
  payload: Uint8Array;
}

export interface AudioSocketSessionConfig {
  callUuid: string;
  energyThreshold?: number; // RMS threshold for barge-in interruption (default 1200)
  enableLuhnRedaction?: boolean;
}

/**
 * Validates a credit card number using Luhn's algorithm (Mod 10).
 */
export function isLuhnValid(cardNumberStr: string): boolean {
  const digits = cardNumberStr.replace(/\D/g, '').split('').map(Number);
  if (digits.length < 13 || digits.length > 19) {
    return false;
  }
  let sum = 0;
  const reversed = digits.slice().reverse();
  for (let i = 0; i < reversed.length; i++) {
    let digit = reversed[i];
    if (i % 2 === 1) {
      digit *= 2;
      sum += digit > 9 ? digit - 9 : digit;
    } else {
      sum += digit;
    }
  }
  return sum % 10 === 0;
}

/**
 * Redacts credit cards (Luhn validated) and SSNs from transcripts before ingestion.
 */
export function redactLuhnAndPii(text: string): string {
  if (!text) return '';

  // Credit card pattern (13-19 digits, optional dashes/spaces)
  const cardRegex = /\b(?:\d[ -]*?){13,19}\b/g;
  let scrubbed = text.replace(cardRegex, (match) => {
    const rawDigits = match.replace(/\D/g, '');
    return isLuhnValid(rawDigits) ? '[REDACTED-CARD]' : match;
  });

  // US Social Security Number (###-##-####)
  const ssnRegex = /\b\d{3}-\d{2}-\d{4}\b/g;
  scrubbed = scrubbed.replace(ssnRegex, '[REDACTED-SSN]');

  return scrubbed;
}

/**
 * Calculates root-mean-square (RMS) energy of 16-bit LE PCM samples.
 */
export function calculateRmsEnergy(pcmSamples: Int16Array): number {
  if (!pcmSamples || pcmSamples.length === 0) return 0;
  let sumSquares = 0;
  for (let i = 0; i < pcmSamples.length; i++) {
    const val = pcmSamples[i];
    sumSquares += val * val;
  }
  return Math.round(Math.sqrt(sumSquares / pcmSamples.length));
}

/**
 * Detects whether caller speech energy exceeds the barge-in interruption threshold.
 */
export function isBargeInDetected(pcmSamples: Int16Array, threshold = 1200): boolean {
  return calculateRmsEnergy(pcmSamples) >= threshold;
}

/**
 * Upsamples 8 kHz 16-bit signed linear PCM to 24 kHz (3x interpolation) for Gemini Live.
 */
export function upsample8kTo24k(pcm8k: Int16Array): Int16Array {
  const len8k = pcm8k.length;
  const out24k = new Int16Array(len8k * 3);

  for (let i = 0; i < len8k; i++) {
    const curr = pcm8k[i];
    const next = i + 1 < len8k ? pcm8k[i + 1] : curr;
    const diff = (next - curr) / 3;

    out24k[i * 3] = curr;
    out24k[i * 3 + 1] = Math.round(curr + diff);
    out24k[i * 3 + 2] = Math.round(curr + diff * 2);
  }

  return out24k;
}

/**
 * Downsamples 24 kHz 16-bit signed linear PCM to 8 kHz (3:1 decimation) for Asterisk AudioSocket.
 */
export function downsample24kTo8k(pcm24k: Int16Array): Int16Array {
  const len8k = Math.floor(pcm24k.length / 3);
  const out8k = new Int16Array(len8k);

  for (let i = 0; i < len8k; i++) {
    // 3-point moving average anti-aliasing filter before decimation
    const sum = pcm24k[i * 3] + pcm24k[i * 3 + 1] + pcm24k[i * 3 + 2];
    out8k[i] = Math.round(sum / 3);
  }

  return out8k;
}

/**
 * Encodes an AudioSocket frame (Type + Length BE uint16 + Payload).
 */
export function encodeAudioSocketMessage(
  kind: AudioSocketKind,
  payload: Uint8Array = new Uint8Array(0),
): Uint8Array {
  const length = payload.byteLength;
  const buffer = new Uint8Array(3 + length);
  buffer[0] = kind;
  buffer[1] = (length >> 8) & 0xff;
  buffer[2] = length & 0xff;
  buffer.set(payload, 3);
  return buffer;
}

/**
 * Decodes an AudioSocket message from raw buffer bytes.
 */
export function decodeAudioSocketMessage(buffer: Uint8Array): AudioSocketMessage | null {
  if (buffer.length < 3) return null;
  const kind = buffer[0] as AudioSocketKind;
  const length = (buffer[1] << 8) | buffer[2];
  if (buffer.length < 3 + length) return null; // Incomplete frame

  const payload = buffer.subarray(3, 3 + length);
  return { kind, length, payload };
}

/**
 * Manages an active Asterisk AudioSocket session bridging PSTN and AI duplex channels.
 */
export class AudioSocketSession {
  public readonly config: AudioSocketSessionConfig;
  public isActive = false;
  public isBargeInActive = false;
  private pcmIncomingBuffer: Int16Array[] = [];

  constructor(config: AudioSocketSessionConfig) {
    this.config = {
      energyThreshold: 1200,
      enableLuhnRedaction: true,
      ...config,
    };
    this.isActive = true;
  }

  /**
   * Processes an incoming 8 kHz slin audio frame from Asterisk AudioSocket.
   * Checks for speech interruption (barge-in) and returns upsampled 24 kHz audio for Gemini Live.
   */
  public handleInboundAsteriskFrame(rawFrameBytes: Uint8Array): {
    bargeInDetected: boolean;
    pcm24kSamples: Int16Array;
  } {
    if (!this.isActive) {
      return { bargeInDetected: false, pcm24kSamples: new Int16Array(0) };
    }

    const sampleCount = Math.floor(rawFrameBytes.length / 2);
    const pcm8k = new Int16Array(sampleCount);
    const view = new DataView(
      rawFrameBytes.buffer,
      rawFrameBytes.byteOffset,
      rawFrameBytes.byteLength,
    );

    for (let i = 0; i < sampleCount; i++) {
      pcm8k[i] = view.getInt16(i * 2, true); // Little endian
    }

    const energy = calculateRmsEnergy(pcm8k);
    const bargeIn = energy >= (this.config.energyThreshold ?? 1200);
    this.isBargeInActive = bargeIn;

    const pcm24k = upsample8kTo24k(pcm8k);
    return { bargeInDetected: bargeIn, pcm24kSamples: pcm24k };
  }

  /**
   * Converts 24 kHz outbound speech from Gemini Live into 8 kHz frames for Asterisk playback.
   */
  public prepareOutboundAsteriskFrames(pcm24kSamples: Int16Array): Uint8Array[] {
    if (!this.isActive || this.isBargeInActive) {
      // If caller is interrupting, drop outbound playback buffer
      return [];
    }

    const pcm8k = downsample24kTo8k(pcm24kSamples);
    const frames: Uint8Array[] = [];

    // Slice into 160-sample (20ms / 320-byte) chunks
    for (let offset = 0; offset < pcm8k.length; offset += SAMPLES_PER_FRAME_8K) {
      const chunkLen = Math.min(SAMPLES_PER_FRAME_8K, pcm8k.length - offset);
      const rawPayload = new Uint8Array(chunkLen * 2);
      const view = new DataView(rawPayload.buffer);

      for (let i = 0; i < chunkLen; i++) {
        view.setInt16(i * 2, pcm8k[offset + i], true);
      }

      frames.push(encodeAudioSocketMessage(AUDIOSOCKET_KIND.AUDIO_8KHZ, rawPayload));
    }

    return frames;
  }

  /**
   * Sanitizes transcripts generated during the call before writing to memory or VFS.
   */
  public sanitizeTranscript(transcriptText: string): string {
    if (!this.config.enableLuhnRedaction) return transcriptText;
    return redactLuhnAndPii(transcriptText);
  }

  public terminate(): Uint8Array {
    this.isActive = false;
    return encodeAudioSocketMessage(AUDIOSOCKET_KIND.HANGUP);
  }
}
