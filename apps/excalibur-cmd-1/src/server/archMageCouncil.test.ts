import express from 'express';
import { describe, expect, it } from 'vitest';
import { createArchMageCouncilRouter } from './archMageCouncil';
import { createInterfaceTransferPill, verifyTransferToken } from './qrPill';

describe('Global VPS Interface Transfer QR Pill & Arch-Mage Council', () => {
  it('generates a signed global VPS S26 interface transfer QR pill with inline SVG', async () => {
    const pill = await createInterfaceTransferPill({
      scope: 'vps-camelot-hub',
      cartridge: 'excalibur-ecc',
      knight: 'MERLIN_OMEGA',
      shell: 'standard',
      baseUrl: 'https://hermesagent.tailcd0c29.ts.net:3010',
    });

    expect(pill.pill_id).toMatch(/^XFER-/);
    expect(pill.transfer_url).toContain(
      'https://hermesagent.tailcd0c29.ts.net:3010/api/pill/transfer/claim/',
    );
    expect(pill.qr_svg).toContain('<svg');

    const claims = verifyTransferToken(pill.token);
    expect(claims).not.toBeNull();
    expect(claims?.scope).toBe('vps-camelot-hub');
    expect(claims?.knight).toBe('MERLIN_OMEGA');
  });

  it('rejects tampered transfer QR tokens', () => {
    expect(verifyTransferToken('tampered.signature')).toBeNull();
  });

  it('mounts Arch-Mage Council status & deliberate routes cleanly', async () => {
    const app = express();
    app.use(express.json());
    app.use(
      '/api/council',
      createArchMageCouncilRouter({
        vpsHost: '127.0.0.1',
        openCodexPort: 59991,
        openClaudePort: 59992,
        bifrostPort: 59993,
        timeoutMs: 200,
      }),
    );
    const server = app.listen(0);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    try {
      const sResp = await fetch(`http://127.0.0.1:${port}/api/council/status`);
      expect(sResp.status).toBe(200);
      const sData = (await sResp.json()) as { council: string; totalEngines: number };
      expect(sData.council).toBe('ARCH_MAGE_COUNCIL_OF_MERLIN');
      expect(sData.totalEngines).toBe(3);

      const dResp = await fetch(`http://127.0.0.1:${port}/api/council/deliberate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ directive: 'Optimize VPS global PWA', mode: 'optimize' }),
      });
      expect(dResp.status).toBe(200);
      const dData = (await dResp.json()) as { lead: string; engines: unknown[] };
      expect(dData.lead).toBe('MERLIN_OMEGA');
      expect(dData.engines.length).toBe(2);
    } finally {
      server.close();
    }
  });
});
