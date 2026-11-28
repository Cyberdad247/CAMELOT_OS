// SPDX-License-Identifier: MIT
import crypto from 'node:crypto';
import express from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  SmsGatewayClient,
  createSmsGatewayRouter,
  verifyWebhookSignature,
} from './sms_gateway_adapter';

describe('Bifrost Android SMS Gateway Adapter', () => {
  const secretKey = 'test-secret-vault-key';

  describe('HMAC-SHA256 Signature Verification (PayloadSigningPlugin Parity)', () => {
    it('successfully validates a valid signature and timestamp', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const rawBody = JSON.stringify({ event: 'sms:received', data: { message: 'Ping' } });
      const message = rawBody + timestamp;
      const signature = crypto.createHmac('sha256', secretKey).update(message).digest('hex');

      const isValid = verifyWebhookSignature(rawBody, signature, timestamp, secretKey);
      expect(isValid).toBe(true);
    });

    it('rejects tampered raw body', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const rawBody = JSON.stringify({ event: 'sms:received', data: { message: 'Ping' } });
      const signature = crypto
        .createHmac('sha256', secretKey)
        .update(rawBody + timestamp)
        .digest('hex');

      const tamperedBody = JSON.stringify({
        event: 'sms:received',
        data: { message: 'Malicious' },
      });
      const isValid = verifyWebhookSignature(tamperedBody, signature, timestamp, secretKey);
      expect(isValid).toBe(false);
    });

    it('rejects expired timestamp beyond maximum drift (replay prevention)', () => {
      const oldTimestamp = (Math.floor(Date.now() / 1000) - 400).toString(); // 400 seconds ago
      const rawBody = JSON.stringify({ event: 'sms:received', data: { message: 'Old' } });
      const signature = crypto
        .createHmac('sha256', secretKey)
        .update(rawBody + oldTimestamp)
        .digest('hex');

      const isValid = verifyWebhookSignature(rawBody, signature, oldTimestamp, secretKey, 300);
      expect(isValid).toBe(false);
    });

    it('rejects invalid signature string or wrong secret key', () => {
      const timestamp = Math.floor(Date.now() / 1000).toString();
      const rawBody = JSON.stringify({ event: 'ping' });
      const wrongSignature = crypto
        .createHmac('sha256', 'wrong-key')
        .update(rawBody + timestamp)
        .digest('hex');

      const isValid = verifyWebhookSignature(rawBody, wrongSignature, timestamp, secretKey);
      expect(isValid).toBe(false);
    });
  });

  describe('SmsGatewayClient Operations', () => {
    let client: SmsGatewayClient;

    beforeEach(() => {
      client = new SmsGatewayClient({
        gatewayUrl: 'http://100.106.246.126:8080',
        webhookSecret: secretKey,
        defaultDataSmsPort: 53739,
      });
      vi.restoreAllMocks();
    });

    it('initializes with default configuration', () => {
      const cfg = client.getConfig();
      expect(cfg.gatewayUrl).toBe('http://100.106.246.126:8080');
      expect(cfg.defaultDataSmsPort).toBe(53739);
      expect(cfg.webhookSecret).toBe(secretKey);
    });

    it('dispatches standard SMS payload to mock server endpoint', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ id: 'srv_123', state: 'Pending' }),
      });
      vi.stubGlobal('fetch', mockFetch);

      const res = await client.sendSms({
        phoneNumbers: ['+12165550199'],
        message: 'Titanium Law Verification //GO 0x9B4F',
      });

      expect(res.success).toBe(true);
      expect(res.id).toMatch(/^sms_/);
      expect(mockFetch).toHaveBeenCalledTimes(1);

      const calledBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(calledBody.phoneNumbers).toEqual(['+12165550199']);
      expect(calledBody.textMessage.text).toBe('Titanium Law Verification //GO 0x9B4F');

      const history = client.getHistory();
      expect(history.length).toBe(1);
      expect(history[0].type).toBe('SMS');
      expect(history[0].status).toBe('SENT');
    });

    it('formats and dispatches binary Data-SMS to port 53739', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ id: 'srv_data_123' }),
      });
      vi.stubGlobal('fetch', mockFetch);

      const payloadBytes = Buffer.from('CELLULAR_HEARTBEAT_ACK:CYBERTRONIA');
      const res = await client.sendDataSms({
        phoneNumbers: ['+12165550199'],
        payload: payloadBytes,
      });

      expect(res.success).toBe(true);
      expect(res.id).toMatch(/^datasms_/);

      const calledBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(calledBody.dataMessage.port).toBe(53739);
      expect(calledBody.dataMessage.data).toBe(payloadBytes.toString('base64'));

      const history = client.getHistory();
      expect(history[0].type).toBe('DATA_SMS');
      expect(history[0].port).toBe(53739);
      expect(history[0].status).toBe('SENT');
    });

    it('formats and dispatches MMS with attachments', async () => {
      const mockFetch = vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({ id: 'srv_mms_123' }),
      });
      vi.stubGlobal('fetch', mockFetch);

      const res = await client.sendMms({
        phoneNumbers: ['+12165550199'],
        subject: 'Telemetry Chart',
        text: 'Snapshot attached',
        attachments: [
          {
            contentType: 'image/png',
            name: 'chart.png',
            data: 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY44YAAAAASUVORK5CYII=',
          },
        ],
      });

      expect(res.success).toBe(true);
      expect(res.id).toMatch(/^mms_/);

      const calledBody = JSON.parse(mockFetch.mock.calls[0][1].body);
      expect(calledBody.mmsMessage.subject).toBe('Telemetry Chart');
      expect(calledBody.mmsMessage.attachments.length).toBe(1);
    });

    it('processes incoming webhook and triggers Titanium Law III HITL callback on //GO nonce', async () => {
      let hitlApproved = false;
      let approvedNonce = '';

      client.setHitlCallback((nonce, from, _text) => {
        approvedNonce = nonce;
        hitlApproved = true;
        return true;
      });

      const timestamp = Math.floor(Date.now() / 1000).toString();
      const rawBody = JSON.stringify({
        event: 'sms:received',
        data: {
          from: '+12165550199',
          message: 'Confirmed authorization //GO 0x9B4F',
        },
      });
      const signature = crypto
        .createHmac('sha256', secretKey)
        .update(rawBody + timestamp)
        .digest('hex');

      const outcome = await client.processIncomingWebhook(rawBody, signature, timestamp);
      expect(outcome.valid).toBe(true);
      expect(outcome.handled).toBe(true);
      expect(hitlApproved).toBe(true);
      expect(approvedNonce).toBe('0x9B4F');

      const history = client.getHistory();
      expect(history.length).toBe(1);
      expect(history[0].direction).toBe('INBOUND');
      expect(history[0].status).toBe('RECEIVED');
    });
  });
});
