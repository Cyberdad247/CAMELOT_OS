#!/usr/bin/env node
// SPDX-License-Identifier: MIT
/**
 * Camelot-OS Universal Install, Build & Deploy CLI (Global Law 6 — Zero Python).
 * Cross-platform (Windows / Linux / macOS) single entrypoint for:
 *   - Cybertronia (Primary Sovereign Node, <= 8 GB server / <= 4 GB node)
 *   - VPS Hub (100.110.180.18 24/7 Mirror & Failover)
 *   - Edge Node (Lightweight static VMAX PWA Shell)
 *
 * Usage:
 *   node scripts/camelot-deploy.mjs <preflight|install|build|verify|deploy|all>
 *     [--profile cybertronia|vps-hub|edge] [--dry-run] [--apply-tailscale]
 */

import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const IS_WIN = process.platform === 'win32';
const NPX = IS_WIN ? 'npx.cmd' : 'npx';
const NPM = IS_WIN ? 'npm.cmd' : 'npm';

function parseArgs(argv) {
  const positional = [];
  const flags = {
    profile: 'cybertronia',
    dryRun: false,
    applyTailscale: false,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--dry-run') flags.dryRun = true;
    else if (arg === '--apply-tailscale') flags.applyTailscale = true;
    else if (arg === '--profile' && argv[i + 1]) {
      flags.profile = argv[i + 1];
      i += 1;
    } else if (!arg.startsWith('-')) {
      positional.push(arg);
    }
  }
  const command = positional[0] || 'preflight';
  return { command, flags };
}

function probeBinary(cmd, args = ['--version']) {
  const res = spawnSync(cmd, args, { encoding: 'utf8', shell: IS_WIN });
  if (res.status === 0) {
    return { ok: true, version: (res.stdout || res.stderr || '').trim().split(/\r?\n/)[0] };
  }
  return { ok: false, version: null };
}

function runStep(label, cmd, args, { dryRun = false, env = {} } = {}) {
  console.log(`\n==> [${label}] ${cmd} ${args.join(' ')}`);
  if (dryRun) {
    console.log('    (dry-run: skipped execution)');
    return true;
  }
  const res = spawnSync(cmd, args, {
    cwd: ROOT,
    stdio: 'inherit',
    shell: IS_WIN,
    env: { ...process.env, ...env },
  });
  if (res.status !== 0) {
    throw new Error(`Step "${label}" failed with exit code ${res.status}`);
  }
  return true;
}

function stepPreflight(profile) {
  const totalMb = Math.round(os.totalmem() / (1024 * 1024));
  const freeMb = Math.round(os.freemem() / (1024 * 1024));
  const usedMb = Math.max(0, totalMb - freeMb);
  const ceilingMb = profile === 'edge' ? 4096 : 8192;

  const checks = {
    platform: `${os.platform()} ${os.arch()}`,
    hostname: os.hostname(),
    profile,
    ram: {
      usedMb,
      totalMb,
      ceilingMb,
      pressurePct: Math.round((usedMb / Math.max(1, totalMb)) * 1000) / 10,
    },
    toolchains: {
      node: { ok: true, version: process.version },
      npm: probeBinary(NPM),
      git: probeBinary('git'),
      tailscale: probeBinary('tailscale', ['version']),
      cargo: probeBinary('cargo'),
      go: probeBinary('go', ['version']),
    },
  };

  console.log(JSON.stringify(checks, null, 2));
  const majorNode = Number.parseInt(process.version.replace(/^v/, '').split('.')[0], 10);
  if (majorNode < 20) {
    throw new Error(`Node >= 20 required (detected ${process.version})`);
  }
  if (!checks.toolchains.git.ok) {
    throw new Error('git is required for Camelot-OS deployment');
  }
  return checks;
}

function stepInstall(flags) {
  const hasLock = fs.existsSync(path.join(ROOT, 'package-lock.json'));
  runStep('install:node', NPM, [hasLock ? 'ci' : 'install'], { dryRun: flags.dryRun });
  const dbUrl =
    process.env.DATABASE_URL ||
    'postgresql://placeholder:placeholder@localhost:5432/placeholder?schema=public';
  runStep('install:prisma', NPM, ['run', 'db:generate'], {
    dryRun: flags.dryRun,
    env: { DATABASE_URL: dbUrl },
  });
}

function stepBuild(flags) {
  runStep('build:vmax-shell', NPX, ['vite', 'build', 'apps/vmax-shell'], {
    dryRun: flags.dryRun,
  });
  runStep('typecheck:vmax-shell', NPX, ['tsc', '-p', 'apps/vmax-shell/tsconfig.json', '--noEmit'], {
    dryRun: flags.dryRun,
  });

  if (flags.profile === 'vps-hub') {
    const goCheck = probeBinary('go', ['version']);
    if (goCheck.ok) {
      runStep('build:vpsctl', 'go', ['build', './...'], {
        dryRun: flags.dryRun,
      });
    } else {
      console.log('==> [build:vpsctl] Go toolchain not found — skipping optional vpsctl build.');
    }
  }
}

function stepVerify(flags) {
  runStep(
    'verify:biome',
    NPX,
    [
      'biome',
      'check',
      'apps/vmax-shell/src',
      'apps/bifrost/src/multivoice_persona_router.ts',
      'apps/bifrost/src/vpsmax_hub.ts',
    ],
    { dryRun: flags.dryRun },
  );
  runStep(
    'verify:vitest',
    NPX,
    [
      'vitest',
      'run',
      'apps/vmax-shell/src/lib/hybridSync.test.ts',
      'apps/vmax-shell/src/lib/webmcp.test.ts',
      'apps/bifrost/src/multivoice_persona_router.test.ts',
      'apps/bifrost/src/vpsmax_hub.test.ts',
      'apps/bifrost/src/server.test.ts',
      'packages/db/src/ledgerValidator.test.ts',
    ],
    { dryRun: flags.dryRun },
  );
  runStep('verify:mesh', 'node', ['scripts/check_mesh_health.mjs', '--config'], {
    dryRun: flags.dryRun,
  });
}

function stepDeploy(flags) {
  const distIndex = path.join(ROOT, 'apps', 'vmax-shell', 'dist', 'index.html');
  const distReady = fs.existsSync(distIndex);
  console.log('\n=== CAMELOT-OS UNIVERSAL DEPLOYMENT PLAN ===');
  console.log(`Profile          : ${flags.profile}`);
  console.log(`VMAX Shell Dist  : ${distReady ? 'READY (apps/vmax-shell/dist)' : 'NOT BUILT YET'}`);
  console.log('Bifrost Entry    : apps/bifrost (serves VMAX PWA at / + /v1/* + /htmx/* on :3001)');

  if (flags.profile === 'cybertronia') {
    console.log('Tailscale HTTPS  : tailscale serve --bg 3001');
    if (flags.applyTailscale) {
      runStep('deploy:tailscale-serve', 'tailscale', ['serve', '--bg', '3001'], {
        dryRun: flags.dryRun,
      });
    }
  } else if (flags.profile === 'vps-hub') {
    console.log('VPS Mirror Sync  : rsync -avz apps/vmax-shell/dist/ vps-camelot-hub:/opt/camelot/vmax-shell/dist/');
    console.log('VPS Systemd      : ssh vps-camelot-hub "sudo systemctl restart vps-hermes-bridge"');
  } else {
    console.log('Edge Static Host : Serve apps/vmax-shell/dist/ over HTTPS (Node <= 4 GB RAM ceiling)');
  }
}

function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  const validCommands = new Set(['preflight', 'install', 'build', 'verify', 'deploy', 'all']);
  if (!validCommands.has(command)) {
    console.error(`Unknown command: ${command}. Expected one of: ${[...validCommands].join(', ')}`);
    process.exit(1);
  }

  if (command === 'preflight' || command === 'all') stepPreflight(flags.profile);
  if (command === 'install' || command === 'all') stepInstall(flags);
  if (command === 'build' || command === 'all') stepBuild(flags);
  if (command === 'verify' || command === 'all') stepVerify(flags);
  if (command === 'deploy' || command === 'all') stepDeploy(flags);
}

try {
  main();
} catch (err) {
  console.error(`\n[CAMELOT-DEPLOY ERROR] ${err instanceof Error ? err.message : String(err)}`);
  process.exit(1);
}
