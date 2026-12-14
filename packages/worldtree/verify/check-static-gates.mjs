import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const root = resolve(here, '..');
const src = resolve(root, 'src');

function walk(dir) {
  const out = [];
  for (const ent of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) out.push(...walk(p));
    else out.push(p);
  }
  return out;
}

const files = walk(src);
const read = (p) => readFileSync(p, 'utf8');
const errors = [];
const pass = (name) => console.log(`PASS ${name}`);

const sourceFiles = files.filter((f) => /\.(ts|tsx|css)$/.test(f));
const tsxFiles = files.filter((f) => f.endsWith('.tsx'));
const css = read(resolve(src, 'worldtree.css'));
const generatedCss = read(resolve(root, 'tokens/build/tokens.css'));

// G2: no Tailwind utility patterns / no inline style props in TSX
{
  const tw =
    /\b(?:p|m|px|py|pt|pb|pl|pr|mx|my|mt|mb|ml|mr|flex|grid|absolute|relative|sticky|top-\d|left-\d|z-\d|bg-|text-(?:xs|sm|base|lg|xl)|font-|rounded|shadow|gap-\d|w-\d|h-\d)\b/;
  for (const f of tsxFiles) {
    const t = read(f);
    if (/\bstyle=\{/.test(t)) errors.push(`G2: inline style in ${f.replace(root, '')}`);
    // Heuristic: className string literal that looks like Tailwind utility soup.
    const m = t.match(/className="([^"]+)"/g) || [];
    for (const hit of m) {
      if (tw.test(hit) && !hit.includes('wt-'))
        errors.push(`G2: possible Tailwind utility in ${f.replace(root, '')}: ${hit}`);
    }
  }
  if (!errors.some((e) => e.startsWith('G2'))) pass('G2 no-tailwind/no-inline-style (static)');
}

// G7: reduced-motion rule exists
if (/@media\s*\(prefers-reduced-motion:\s*reduce\)/.test(css) && /animation:\s*none/.test(css)) {
  pass('G7 reduced-motion CSS present');
} else {
  errors.push('G7: reduced-motion guard missing in worldtree.css');
}

// G9: provenance discipline (no banned mock literals, NOT WIRED present)
{
  const banned = [/\b0x[0-9a-fA-F]{8,16}\b/, /Math\.random\(/, /\b4890\b/];
  for (const f of sourceFiles) {
    const t = read(f);
    for (const b of banned)
      if (b.test(t)) errors.push(`G9: banned mock literal ${b} in ${f.replace(root, '')}`);
  }
  const tree = read(resolve(src, 'WorldTree.tsx'));
  if (!tree.includes('NOT WIRED')) errors.push('G9: WorldTree.tsx missing NOT WIRED rendering');
  if (!errors.some((e) => e.startsWith('G9'))) pass('G9 provenance/no-mock-literals');
}

// G10: no raw hex outside generated token files / tokens.json
{
  const allow = [
    /tokens\.generated\.ts$/,
    /chapters\.generated\.ts$/,
    /tokens\.json$/,
    /tokens[\\\/]build[\\\/]tokens\.css$/,
  ];
  for (const f of sourceFiles) {
    if (allow.some((r) => r.test(f))) continue;
    const t = read(f);
    const hexes = t.match(/#[0-9A-Fa-f]{3,8}\b/g) || [];
    if (hexes.length) errors.push(`G10: raw hex in ${f.replace(root, '')}: ${hexes.join(',')}`);
  }
  // tokens.json is the source of truth and may contain hexes by definition
  if (!errors.some((e) => e.startsWith('G10')))
    pass('G10 no raw hex outside token source/generated');
}

// G12: scroll-timeline + fallback present
{
  const hasTimeline =
    /scroll-timeline\s*:|animation-timeline\s*:/.test(css) ||
    /scroll-timeline\s*:|animation-timeline\s*:/.test(generatedCss);
  const hasSupports =
    /@supports\s*\(animation-timeline\s*:/.test(css) ||
    /@supports\s+not\s*\(animation-timeline\s*:/.test(css);
  if (hasTimeline) pass('G12 scroll-timeline declaration present');
  else errors.push('G12: no scroll-timeline/animation-timeline declaration found');
  // @supports is required once P1 lands; for P0 scaffold we warn, not fail hard.
  if (hasSupports) pass('G12 @supports guard present');
  else console.log('WARN G12 @supports fallback not yet present (required by P1)');
}

if (errors.length) {
  console.error(`\nFAIL ${errors.length} issue(s):`);
  for (const e of errors) console.error(` - ${e}`);
  process.exit(1);
}
console.log('\nStatic gate harness: OK');
