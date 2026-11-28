import { describe, expect, it } from 'vitest';
import {
  AUDIOSOCKET_KIND,
  AudioSocketSession,
  BYTES_PER_FRAME_8K,
  calculateRmsEnergy,
  decodeAudioSocketMessage,
  downsample24kTo8k,
  encodeAudioSocketMessage,
  isBargeInDetected,
  isLuhnValid,
  redactLuhnAndPii,
  upsample8kTo24k,
} from './audiosocket_bridge';

describe('Asterisk 22 AudioSocket Bridge & Resampler', () => {
  it('validates credit card numbers with Luhn Mod 10 formula', () => {
    // Valid Visa test vector
    expect(isLuhnValid('4532015112830366')).toBe(true);
    // Invalid card number (fails checksum)
    expect(isLuhnValid('4532015112830367')).toBe(false);
    // Too short
    expect(isLuhnValid('12345')).toBe(false);
  });

  it('redacts credit cards and SSNs from transcripts', () => {
    const raw = 'Customer authorized payment using card 4532-0151-1283-0366 and SSN 123-45-6789.';
    const scrubbed = redactLuhnAndPii(raw);
    expect(scrubbed).toContain('[REDACTED-CARD]');
    expect(scrubbed).toContain('[REDACTED-SSN]');
    expect(scrubbed).not.toContain('4532-0151-1283-0366');
    expect(scrubbed).not.toContain('123-45-6789');
  });

  it('encodes and decodes AudioSocket binary protocol frames', () => {
    const payload = new Uint8Array([0x01, 0x02, 0x03, 0x04]);
    const encoded = encodeAudioSocketMessage(AUDIOSOCKET_KIND.AUDIO_8KHZ, payload);

    expect(encoded[0]).toBe(0x10); // KIND_AUDIO_8KHZ
    expect((encoded[1] << 8) | encoded[2]).toBe(4); // Length 4

    const decoded = decodeAudioSocketMessage(encoded);
    expect(decoded).not.toBeNull();
    expect(decoded?.kind).toBe(AUDIOSOCKET_KIND.AUDIO_8KHZ);
    expect(decoded?.length).toBe(4);
    expect(Array.from(decoded?.payload ?? [])).toEqual([0x01, 0x02, 0x03, 0x04]);
  });

  it('upsamples 8 kHz audio to 24 kHz via linear interpolation', () => {
    const pcm8k = new Int16Array([100, 400, 1000]);
    const pcm24k = upsample8kTo24k(pcm8k);

    expect(pcm24k.length).toBe(9); // 3x sample rate expansion
    expect(pcm24k[0]).toBe(100);
    expect(pcm24k[1]).toBe(200); // 100 + 100
    expect(pcm24k[2]).toBe(300); // 100 + 200
    expect(pcm24k[3]).toBe(400);
  });

  it('downsamples 24 kHz audio to 8 kHz with anti-aliasing decimation', () => {
    const pcm24k = new Int16Array([100, 200, 300, 400, 500, 600]);
    const pcm8k = downsample24kTo8k(pcm24k);

    expect(pcm8k.length).toBe(2);
    expect(pcm8k[0]).toBe(200); // avg(100, 200, 300)
    expect(pcm8k[1]).toBe(500); // avg(400, 500, 600)
  });

  it('calculates RMS energy and detects speech interruption (barge-in)', () => {
    const silence = new Int16Array(160);
    expect(calculateRmsEnergy(silence)).toBe(0);
    expect(isBargeInDetected(silence, 1200)).toBe(false);

    const speech = new Int16Array(160).fill(5000);
    expect(calculateRmsEnergy(speech)).toBe(5000);
    expect(isBargeInDetected(speech, 1200)).toBe(true);
  });

  it('operates AudioSocketSession with duplex streaming and barge-in gating', () => {
    const session = new AudioSocketSession({
      callUuid: 'call_test_001',
      energyThreshold: 1200,
      enableLuhnRedaction: true,
    });
    expect(session.isActive).toBe(true);

    // 1. Inbound silent frame
    const silentPayload = new Uint8Array(BYTES_PER_FRAME_8K);
    const inboundRes = session.handleInboundAsteriskFrame(silentPayload);
    expect(inboundRes.bargeInDetected).toBe(false);
    expect(inboundRes.pcm24kSamples.length).toBe(480); // 160 * 3

    // 2. Outbound frames generated when no barge-in
    const syntheticOutbound24k = new Int16Array(480).fill(300);
    const outboundFrames = session.prepareOutboundAsteriskFrames(syntheticOutbound24k);
    expect(outboundFrames.length).toBe(1);
    expect(outboundFrames[0].byteLength).toBe(BYTES_PER_FRAME_8K + 3);

    // 3. Inbound loud speech triggers barge-in
    const loudPayload = new Uint8Array(BYTES_PER_FRAME_8K);
    const view = new DataView(loudPayload.buffer);
    for (let i = 0; i < 160; i++) {
      view.setInt16(i * 2, 8000, true);
    }
    const loudInbound = session.handleInboundAsteriskFrame(loudPayload);
    expect(loudInbound.bargeInDetected).toBe(true);
    expect(session.isBargeInActive).toBe(true);

    // 4. Outbound frames should be dropped while barge-in is active
    const droppedFrames = session.prepareOutboundAsteriskFrames(syntheticOutbound24k);
    expect(droppedFrames.length).toBe(0);

    // 5. Sanitizes transcript
    const scrubbed = session.sanitizeTranscript('Credit card is 4532015112830366 here.');
    expect(scrubbed).toContain('[REDACTED-CARD]');

    // 6. Termination
    const hangupFrame = session.terminate();
    expect(hangupFrame[0]).toBe(AUDIOSOCKET_KIND.HANGUP);
    expect(session.isActive).toBe(false);
  });
});
