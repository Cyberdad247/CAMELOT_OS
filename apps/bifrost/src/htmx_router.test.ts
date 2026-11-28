import express from 'express';
import { describe, expect, it } from 'vitest';
import htmxRouter from './htmx_router';

describe('Bifrost HATEOAS / HTMX Router', () => {
  const app = express();
  app.use('/htmx', htmxRouter);

  it('renders dashboard shell with Luxora Gold accents', async () => {
    // Test endpoint via node request or express route inspection
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/dashboard`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('#D4AF37');
    expect(res.text).toContain('CAMELOT-OS BIFROST GATEWAY');
    expect(res.text).toContain('hx-get="/htmx/knights"');
  });

  it('renders all knight cards with correct attributes', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/knights`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('SIR_HELIOS');
    expect(res.text).toContain('MERLIN_OMEGA');
    expect(res.text).toContain('ANYA_OMEGA');
    expect(res.text).toContain('JEV_OMEGA');
    expect(res.text).toContain('LUKAS_OMEGA');
    expect(res.text).toContain('hx-get="/htmx/knights/SIR_HELIOS/inspect"');
    expect(res.text).toContain('hx-get="/htmx/knights/JEV_OMEGA/inspect"');
  });

  it('renders deep telemetry for JEV_OMEGA (SmolLM3 1.58b System-2)', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/knights/jev_omega/inspect`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('JEV_OMEGA');
    expect(res.text).toContain('0xJEVOMEGATERNARYCORE158');
    expect(res.text).toContain('ONLINE_FOSS');
    expect(res.text).toContain('SmolLM3-3B 1.58b Ternary');
    expect(res.text).toContain('1 MB');
  });

  it('renders deep telemetry for a specific knight', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/knights/sir_helios/inspect`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('0xAB8AA3592B3B4BC1B41F34979CDC184E');
    expect(res.text).toContain('Global Law 03');
    expect(res.text).toContain('32 MB');
  });

  it('returns 404 for unknown knight inspection', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/knights/unknown_knight/inspect`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(404);
    expect(res.text).toContain("Knight 'UNKNOWN_KNIGHT' not found");
  });

  it('renders Compiler Explorer shell at /htmx/explorer', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/explorer`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('CAMELOT CODE EXPLORER');
    expect(res.text).toContain('Godbolt Assimilated');
    expect(res.text).toContain('hx-post="/htmx/explorer/inspect"');
    expect(res.text).toContain('SANDLOCK SECCOMP ARMED');
  });

  it('compiles code to aarch64 assembly via /htmx/explorer/inspect', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/explorer/inspect`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: 'pub fn square(x: i32) -> i32 { x * x }',
            language: 'rust',
            target: 'aarch64',
            demangle: true,
          }),
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('aarch64 Target');
    expect(res.text).toContain('mul');
    expect(res.text).toContain('w0');
    expect(res.text).toContain('solution::square:');
  });

  it('compiles code to WebAssembly WAT via /htmx/explorer/inspect', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/explorer/inspect`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: 'function square(x) { return x * x; }',
            language: 'typescript',
            target: 'wasm',
          }),
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('wasm Target');
    expect(res.text).toContain('(module');
    expect(res.text).toContain('i32.mul');
  });

  it('quantizes code to Triple-QFT Symbolect via /htmx/explorer/inspect', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/explorer/inspect`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            code: 'def square(n):\n    return n * n',
            language: 'python',
            target: 'symbolect',
          }),
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('symbolect Target');
    expect(res.text).toContain('COMPILER_EXPLORER_QUANTIZED');
    expect(res.text).toContain('Z3_FORMAL_SAT');
  });

  it('concretizes an abstract cartridge spec via /htmx/cartridges/concretize', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/cartridges/concretize`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            spec: 'invisioned-marketing-agency@1.1.0 +scoped_net +vfs_write ~auto_deploy arch=aarch64 mem=512',
          }),
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('CONCRETIZED & LAW 03 VERIFIED');
    expect(res.text).toContain('invisioned-marketing-agency@1.1.0');
    expect(res.text).toContain('aarch64');
    expect(res.text).toContain('512 MB');
    expect(res.text).toContain('vfs://worldtree/cartridges/');
    expect(res.text).toContain('sandlock_cage');
  });

  it('rejects cartridge spec violating Global Law 03 ceiling', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/cartridges/concretize`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            spec: 'bloated-cartridge@1.0.0 mem=6000',
          }),
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(400);
    expect(res.text).toContain('Global Law 03 Violation');
    expect(res.text).toContain('exceeds 4096 MB node ceiling');
  });

  it('rejects cartridge spec with denied security variant', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/cartridges/concretize`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            spec: 'agency@1.0.0 +auto_deploy',
          }),
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(400);
    expect(res.text).toContain('Security conflict');
    expect(res.text).toContain('strictly denied');
  });

  // ---------------------------------------------------------------------------
  // Excalibur HTMX Command Center Tests (ConeAI Assimilation)
  // ---------------------------------------------------------------------------

  it('renders Excalibur Command Center shell with S26 Ultra specs', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/excalibur`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('EXCALIBUR HTMX COMMAND CENTER');
    expect(res.text).toContain('vashawns-s26-ultra');
    expect(res.text).toContain('Snapdragon 8 Elite');
    expect(res.text).toContain('Dynamic Island Floating Overlay');
    expect(res.text).toContain('ConeAI');
  });

  it('serves Excalibur live telemetry strip enforcing Law 03 memory ceiling', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/excalibur/telemetry`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('120 Hz');
    expect(res.text).toContain('1420 MB');
    expect(res.text).toContain('Cap: 3,584 MB');
    expect(res.text).toContain('100.106.246.126');
  });

  it('toggles Dynamic Island state between Compact and Expanded', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/excalibur/island/toggle`, {
          method: 'POST',
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('EXCALIBUR DYNAMIC ISLAND (EXPANDED)');
  });

  it('dispatches zero-key system intents (torch, alarm, media, navigate)', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/excalibur/intent/torch`, {
          method: 'POST',
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('Flashlight');
    expect(res.text).toContain('CameraManager.setTorchMode()');
  });

  it('intercepts high-risk action in RiskGuard hardware perimeter', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/excalibur/action`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'click',
            target: 'Confirm Payment $99.00',
          }),
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('Iron Gate / RiskGuard authorization');

    // Verify RiskGuard panel now shows pending approval
    const guardRes = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/excalibur/riskguard`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(guardRes.status).toBe(200);
    expect(guardRes.text).toContain('IRON GATE INTERCEPTION');
    expect(guardRes.text).toContain('Confirm Payment $99.00');

    // Resolve RiskGuard approval
    const resolveRes = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(
          `http://127.0.0.1:${port}/htmx/excalibur/riskguard/resolve?decision=approve`,
          {
            method: 'POST',
          },
        );
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(resolveRes.status).toBe(200);
    expect(resolveRes.text).toContain('Operator Approved action');
  });

  it('executes ConeCode remote terminal commands', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/excalibur/remote/cmd`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ cmd: 'status' }),
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('[ConeCode]');
    expect(res.text).toContain('S26 Ultra Online');
  });

  it('renders Project Minerva scientific research cockpit via HTMX', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/minerva`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('PROJECT MINERVA');
    expect(res.text).toContain('SCIENTIFIC RESEARCH PAPER ANALYSIS ENGINE');
    expect(res.text).toContain('PRISMA-2020');
    expect(res.text).toContain('minerva-document-viewer');
  });

  it('renders markdown document to formatted HTML in Minerva viewer', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/minerva/doc/global/ResearchPlan`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('Research Plan');
    expect(res.text).toContain('MINERVA-RESEARCH-2026');
    expect(res.text).toContain('#D4AF37');
  });

  it('computes real-time meta-analysis and renders SVG forest plot', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/minerva/meta-analysis/calculate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ paradigm: 'SANDBOX', baselineAsr: '84', defendedAsr: '12' }),
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain("Pooled Effect (Hedges' g)");
    expect(res.text).toContain('<svg');
    expect(res.text).toContain('HarmBench');
    expect(res.text).toContain('DerSimonian-Laird');
  });

  it('generates multi-speaker Aoede S2S audio brief dialogue', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/minerva/audio/brief`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ studyId: 'MINERVA-STUDY-001' }),
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('Aoede S2S Stream Active');
    expect(res.text).toContain('Dr. Aris (Host)');
    expect(res.text).toContain('Dr. Thorne (Skeptic)');
  });

  it('renders Excalibur SMS Gateway HTMX surface and handles outbound dispatch', async () => {
    // 1. GET /htmx/excalibur/sms
    const getRes = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/excalibur/sms`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(getRes.status).toBe(200);
    expect(getRes.text).toContain('EXCALIBUR S26 ULTRA CELLULAR GATEWAY');
    expect(getRes.text).toContain('Port :8080');

    // 2. POST /htmx/excalibur/sms/send
    const postRes = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/excalibur/sms/send`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipient: '+12165550199',
            message: '//GO 0x9B4F',
            mode: 'DATA_SMS',
          }),
        });
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(postRes.status).toBe(200);
    expect(postRes.text).toContain('Binary Data-SMS Dispatched (Port 53739)');
    expect(postRes.text).toContain('+12165550199');
  });

  it('renders Sovereign VPS Hub & CloudBrain always-on topology panel', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/cloudbrain`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('VPS Hub & CloudBrain Topology');
    expect(res.text).toContain('Sovereign VPS Hub (KVM563)');
    expect(res.text).toContain('CloudBrain Cognitive Mesh');
    expect(res.text).toContain('74/74 NODES');
    expect(res.text).toContain('Resilient VFS Outbox Buffer');
    expect(res.text).toContain('Source Quota Guardrail');
    expect(res.text).toContain('CAP Theorem in Practice');
  });

  it('renders WorldTree Dual Watchers & Speech Bootstrapper panel', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/watchers`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('WorldTree Dual Watchers &amp; Speech Bootstrapper');
    expect(res.text).toContain('Native Rust Watcher Daemon');
    expect(res.text).toContain('Native Go Watcher Sidecar');
    expect(res.text).toContain('RUST_NOTIFY_PRIMARY');
  });

  it('renders Chameleon Voice & Titan Prompt Engine Bridge panel', async () => {
    const res = await new Promise<{ status: number; text: string }>((resolve) => {
      const server = app.listen(0, async () => {
        const addr = server.address();
        const port = typeof addr === 'object' && addr ? addr.port : 0;
        const resp = await fetch(`http://127.0.0.1:${port}/htmx/chameleon`);
        const text = await resp.text();
        server.close(() => resolve({ status: resp.status, text }));
      });
    });

    expect(res.status).toBe(200);
    expect(res.text).toContain('Chameleon Voice &amp; Titan Prompt Engine Bridge');
    expect(res.text).toContain('SIR_CODEX');
    expect(res.text).toContain('PAL (Program-Aided Language)');
    expect(res.text).toContain('MERLIN_OMEGA');
    expect(res.text).toContain('CHAMELEON_TITAN_BRIDGE');
  });
});
