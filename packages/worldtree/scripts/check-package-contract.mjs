import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const pkg = JSON.parse(readFileSync(resolve(root, 'package.json'), 'utf8'));

const errors = [];

function mustExist(rel, label) {
  if (!existsSync(resolve(root, rel))) errors.push(`${label} missing: ${rel}`);
}

mustExist('dist/index.js', 'build output');
mustExist('dist/index.d.ts', 'types output');
mustExist('dist/worldtree.css', 'css output');
mustExist('tokens/build/tokens.css', 'token css');
mustExist('src/worldtree.css', 'source css');

// export map targets must exist
for (const [key, value] of Object.entries(pkg.exports ?? {})) {
  const target = typeof value === 'string' ? value : value?.default ?? value?.types;
  if (typeof target === 'string') mustExist(target.replace(/^\.\//, ''), `export ${key}`);
}

// no tests in dist
function walk(dir) {
  const out = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = resolve(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}
if (existsSync(resolve(root, 'dist'))) {
  for (const f of walk(resolve(root, 'dist'))) {
    if (/\.(test|spec)\./.test(f)) errors.push(`test file leaked into dist: ${f}`);
  }
}

// sideEffects must protect css
const sideEffects = pkg.sideEffects ?? [];
if (!Array.isArray(sideEffects) || !sideEffects.some((s) => String(s).includes('css'))) {
  errors.push('package.json sideEffects must include css patterns');
}

if (errors.length) {
  console.error('G_PKG FAIL: package contract violations:');
  for (const e of errors) console.error(` - ${e}`);
  process.exit(1);
}
console.log('G_PKG PASS: package contract ok (exports/files/dist/sideEffects)');
