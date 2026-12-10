import express from 'express';
import { describe, expect, it } from 'vitest';
import { SKILLS_CLOUDBRAIN_UUID, createSirMuseBridgeRouter } from './sirMuseBridge';

describe('sirMuseBridge', () => {
  it('returns status and performs verified Knight <-> SIR_MUSE handshake', async () => {
    const app = express();
    app.use(express.json());
    app.use('/api/muse', createSirMuseBridgeRouter());
    const server = app.listen(0);
    const addr = server.address();
    const port = typeof addr === 'object' && addr ? addr.port : 0;
    try {
      const hResp = await fetch(`http://127.0.0.1:${port}/api/muse/handshake`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ knight_id: 'LUKAS_OMEGA' }),
      });
      expect(hResp.status).toBe(200);
      const receipt = (await hResp.json()) as {
        handshake_id: string;
        skills_cloudbrain_uuid: string;
      };
      expect(receipt.handshake_id).toMatch(/^MUSE-/);
      expect(receipt.skills_cloudbrain_uuid).toBe(SKILLS_CLOUDBRAIN_UUID);

      const sResp = await fetch(`http://127.0.0.1:${port}/api/muse/status`);
      expect(sResp.status).toBe(200);
      const status = (await sResp.json()) as { active_handshakes_count: number };
      expect(status.active_handshakes_count).toBe(1);
    } finally {
      server.close();
    }
  });
});
