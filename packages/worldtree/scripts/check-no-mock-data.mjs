import { readFileSync, readdirSync, statSync } from 'node:fs';
import { extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../src/', import.meta.url));
const BAD = [
  { name: 'Math.random()', re: /Math\.random\s*\(/ },
  { name: 'literal 16-hex hash', re: /\b0x[0-9a-fA-F]{8,16}\b/ },
  { name: 'simulated RAM default', re: /\?\?\s*4890\b/ },
];

function walk(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) out.push(...walk(p));
    else if (['.ts', '.tsx', '.css'].includes(extname(name))) out.push(p);
  }
  return out;
}

const files = walk(root);
const hits = [];
for (const file of files) {
  const text = readFileSync(file, 'utf8');
  const lines = text.split(/\r?\n/);
  lines.forEach((line, i) => {
    for (const rule of BAD) {
      if (rule.re.test(line)) hits.push(`${file}:${i + 1}: ${rule.name}: ${line.trim()}`);
    }
  });
}

if (hits.length > 0) {
  console.error('G8 FAIL: mock/fabricated data patterns found in src/:');
  for (const h of hits) console.error(` - ${h}`);
  process.exit(1);
}
console.log('G8 PASS: no mock-data patterns found in src/');
