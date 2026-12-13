import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const sourcePath = resolve(root, 'tokens/tokens.json');
const cssOut = resolve(root, 'tokens/build/tokens.css');
const tsOut = resolve(root, 'src/tokens.generated.ts');

const chaptersOut = resolve(root, 'src/chapters.generated.ts');
const source = JSON.parse(readFileSync(sourcePath, 'utf8'));

function isToken(node) {
  return node && typeof node === 'object' && '$value' in node && '$type' in node;
}

function flatten(node, path = []) {
  const out = [];
  for (const [key, value] of Object.entries(node)) {
    if (key.startsWith('$') || key === 'chapters') continue;
    const next = [...path, key];
    if (isToken(value)) out.push({ path: next, token: value });
    else if (value && typeof value === 'object') out.push(...flatten(value, next));
  }
  return out;
}

function refToCssVar(ref) {
  // "{wt.color.gold}" -> "var(--wt-color-gold)"
  const inner = ref.slice(1, -1).replaceAll('.', '-');
  return `var(--${inner})`;
}

function resolveValue(token) {
  const v = token.$value;
  if (typeof v === 'string') {
    const m = v.match(/^\{([^}]+)\}$/);
    if (m) return refToCssVar(v);
    return v;
  }
  if (Array.isArray(v)) return v.join(', ');
  return String(v);
}

function cssName(path) {
  return `--${path.join('-').replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}`;
}

function tsKey(path) {
  return path
    .join('_')
    .replace(/[A-Z]/g, (m) => `_${m.toLowerCase()}`)
    .toUpperCase();
}

const flat = flatten(source);
const cssLines = [
  '/* GENERATED from tokens/tokens.json by scripts/build-tokens.mjs. Do not hand-edit. */',
  ':root {',
];
for (const { path, token } of flat) {
  if (path[0] === 'alias') continue; // aliases emitted separately
  cssLines.push(`  ${cssName(path)}: ${resolveValue(token)};`);
}
cssLines.push('}');
cssLines.push('');
cssLines.push('/* Deprecated aliases (DTCG $deprecated). Remove at 2.0. */');
cssLines.push(':root {');
for (const { path, token } of flat) {
  if (path[0] !== 'alias') continue;
  cssLines.push(`  ${cssName(path.slice(1))}: ${resolveValue(token)};`);
}
cssLines.push('}');
cssLines.push('');

const tsLines = [
  '// GENERATED from tokens/tokens.json by scripts/build-tokens.mjs. Do not hand-edit.',
  'export const TOKENS = {',
];
for (const { path, token } of flat) {
  if (path[0] === 'alias') continue;
  tsLines.push(`  ${tsKey(path)}: ${JSON.stringify(resolveValue(token))},`);
}
tsLines.push('} as const;');
tsLines.push('');
tsLines.push('export type TokenName = keyof typeof TOKENS;');
tsLines.push('');
tsLines.push('export const TOKEN_CSS_VARS = {');
for (const { path } of flat) {
  if (path[0] === 'alias') continue;
  tsLines.push(`  ${tsKey(path)}: '${cssName(path)}',`);
}
tsLines.push('} as const;');
tsLines.push('');

const chapters = Array.isArray(source.chapters) ? source.chapters : [];
const sentinelLines = [
  '/* GENERATED chapter sentinel positions (source: tokens/tokens.json chapters[]). */',
  ...chapters.map((c, i) => `.wt-sentinel[data-chapter="${i}"] { top: ${c.range[0] * 100}%; }`),
  '',
];
cssLines.push(...sentinelLines);

const chapterLines = [
  '// GENERATED from tokens/tokens.json by scripts/build-tokens.mjs. Do not hand-edit.',
  `export const CHAPTER_DATA = ${JSON.stringify(chapters, null, 2)} as const;`,
  '',
];

mkdirSync(dirname(cssOut), { recursive: true });
mkdirSync(dirname(tsOut), { recursive: true });
writeFileSync(cssOut, cssLines.join('\n'), 'utf8');
writeFileSync(tsOut, tsLines.join('\n'), 'utf8');
writeFileSync(chaptersOut, chapterLines.join('\n'), 'utf8');
console.log(`wrote ${cssOut}`);
console.log(`wrote ${tsOut}`);
console.log(`wrote ${chaptersOut}`);
