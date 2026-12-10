import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const cmdAppDir = path.resolve(__dirname, '..');
const appsDir = path.resolve(cmdAppDir, '..');
const sourceDist = path.join(cmdAppDir, 'dist');
const orbAppDir = path.join(appsDir, 'excalibur-s26-orb');
const targetDist = path.join(orbAppDir, 'dist');
const vercelDir = path.join(orbAppDir, '.vercel');

function formatBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(2)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function collectStats(dir) {
  let fileCount = 0;
  let totalBytes = 0;

  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      const sub = collectStats(fullPath);
      fileCount += sub.fileCount;
      totalBytes += sub.totalBytes;
    } else if (entry.isFile()) {
      fileCount += 1;
      totalBytes += fs.statSync(fullPath).size;
    }
  }

  return { fileCount, totalBytes };
}

function stageVercelOrb() {
  if (!fs.existsSync(sourceDist) || !fs.statSync(sourceDist).isDirectory()) {
    console.error(`[stage_vercel_orb] Source dist directory not found: ${sourceDist}`);
    console.error('[stage_vercel_orb] Run "npm run build" in apps/excalibur-cmd-1 first.');
    process.exit(1);
  }

  // Safety guard: ensure targetDist is strictly inside excalibur-s26-orb/dist and never touches .vercel
  const resolvedTarget = path.resolve(targetDist);
  const resolvedVercel = path.resolve(vercelDir);
  if (
    resolvedTarget === resolvedVercel ||
    resolvedTarget.startsWith(`${resolvedVercel}${path.sep}`) ||
    path.basename(resolvedTarget) !== 'dist'
  ) {
    console.error(`[stage_vercel_orb] Unsafe target path refused: ${resolvedTarget}`);
    process.exit(1);
  }

  if (fs.existsSync(resolvedTarget)) {
    fs.rmSync(resolvedTarget, { recursive: true, force: true });
  }

  fs.mkdirSync(resolvedTarget, { recursive: true });
  // Static CDN target: never ship the Node control-plane bundle (server.cjs / sourcemap)
  const SERVER_ONLY = new Set(['server.cjs', 'server.cjs.map']);
  fs.cpSync(sourceDist, resolvedTarget, {
    recursive: true,
    force: true,
    filter: (src) => !SERVER_ONLY.has(path.basename(src)),
  });

  const { fileCount, totalBytes } = collectStats(resolvedTarget);
  console.log(`[stage_vercel_orb] Source: ${sourceDist}`);
  console.log(`[stage_vercel_orb] Target: ${resolvedTarget}`);
  console.log(
    `[stage_vercel_orb] Preserved .vercel link: ${fs.existsSync(resolvedVercel) ? 'yes' : 'not found'}`,
  );
  console.log(
    `[stage_vercel_orb] Staged ${fileCount} files (${formatBytes(totalBytes)} / ${totalBytes} bytes).`,
  );
  console.log('[stage_vercel_orb] Ready to deploy with: cd ../excalibur-s26-orb && vercel --prod');
}

stageVercelOrb();
