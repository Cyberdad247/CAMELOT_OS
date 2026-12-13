import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const cssPath = resolve(root, 'tokens/build/tokens.css');
const tsPath = resolve(root, 'src/tokens.generated.ts');
const chaptersPath = resolve(root, 'src/chapters.generated.ts');

const beforeCss = readFileSync(cssPath, 'utf8');
const beforeTs = readFileSync(tsPath, 'utf8');
const beforeChapters = readFileSync(chaptersPath, 'utf8');

// Rebuild in place (deterministic) then compare.
const run = spawnSync(process.execPath, [resolve(root, 'scripts/build-tokens.mjs')], {
  cwd: root,
  encoding: 'utf8',
});
if (run.status !== 0) {
  console.error(run.stdout);
  console.error(run.stderr);
  process.exit(run.status ?? 1);
}
const afterCss = readFileSync(cssPath, 'utf8');
const afterTs = readFileSync(tsPath, 'utf8');
const afterChapters = readFileSync(chaptersPath, 'utf8');

let ok = true;
if (beforeCss !== afterCss) {
  console.error('G1 FAIL: tokens/build/tokens.css is out of date. Run: npm run tokens:build');
  ok = false;
}
if (beforeTs !== afterTs) {
  console.error('G1 FAIL: src/tokens.generated.ts is out of date. Run: npm run tokens:build');
  ok = false;
}
if (beforeChapters !== afterChapters) {
  console.error('G1 FAIL: src/chapters.generated.ts is out of date. Run: npm run tokens:build');
  ok = false;
}
if (ok) console.log('G1 PASS: generated tokens are in parity with tokens/tokens.json');
process.exit(ok ? 0 : 1);
