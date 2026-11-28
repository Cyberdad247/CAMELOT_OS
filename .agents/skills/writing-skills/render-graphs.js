#!/usr/bin/env node

/**
 * Render graphviz diagrams from a skill's SKILL.md to SVG files.
 *
 * Usage:
 *   node render-graphs.js <skill-directory>           # Render each diagram separately
 *   node render-graphs.js <skill-directory> --combine # Combine all into one diagram
 *
 * Extracts every ```dot (and ```graphviz) block from SKILL.md and renders to SVG.
 * Useful for helping your human partner visualize the process flows.
 *
 * Requirements:
 *   - graphviz (dot) on PATH — `dot -V` verifies it
 *
 * Notes:
 *   - CRLF and LF files are both handled.
 *   - Output goes to <skill-directory>/diagrams/, which is treated as generated:
 *     reruns overwrite it and prune files this run did not produce.
 *   - With --combine, node ids are namespaced per diagram (b0_, b1_, ...) so two
 *     diagrams that happen to reuse a label stay two distinct nodes.
 */

import * as fs from 'fs';
import * as path from 'path';
import { execFileSync } from 'child_process';

// Words that must not be namespaced when scanning a graph body.
const DOT_KEYWORDS = new Set([
  'strict', 'digraph', 'graph', 'subgraph', 'node', 'edge',
  'rankdir', 'rank', 'label', 'style', 'shape', 'color', 'fillcolor',
  'fontname', 'fontsize', 'fontcolor', 'penwidth', 'peripheries',
  'arrowhead', 'arrowtail', 'dir', 'constraint', 'width', 'height',
  'margin', 'bgcolor', 'tooltip', 'xlabel', 'headlabel', 'taillabel',
  'lhead', 'ltail', 'compound', 'newrank', 'splines', 'nodesep',
  'ranksep', 'ordering', 'pack', 'true', 'false', 'none'
]);

function extractDotBlocks(markdown) {
  const blocks = [];
  const usedNames = new Set();
  // \r?\n so CRLF files are not silently skipped.
  const regex = /```(?:dot|graphviz)\r?\n([\s\S]*?)```/g;
  let match;

  while ((match = regex.exec(markdown)) !== null) {
    const content = match[1].trim();
    if (!content) continue;

    // Extract digraph name
    const nameMatch = content.match(/digraph\s+"?([\w-]+)"?/);
    let name = nameMatch ? nameMatch[1] : `graph_${blocks.length + 1}`;

    // Two diagrams with the same name would overwrite each other's SVG.
    if (usedNames.has(name)) {
      let suffix = 2;
      while (usedNames.has(`${name}_${suffix}`)) suffix++;
      name = `${name}_${suffix}`;
    }
    usedNames.add(name);

    blocks.push({ name, content });
  }

  return blocks;
}

function extractGraphBody(dotContent) {
  // Extract just the body (nodes and edges) from a digraph
  const match = dotContent.match(/digraph\s+"?[\w-]+"?\s*\{([\s\S]*)\}/);
  if (!match) return '';

  let body = match[1];

  // Remove rankdir (we'll set it once at the top level)
  body = body.replace(/^\s*rankdir\s*=\s*\w+\s*;?\s*$/gm, '');

  return body.trim();
}

/**
 * Rewrite node identifiers in a graph body with a per-diagram prefix.
 * Quoted node names and bare identifiers are renamed; attribute values
 * (anything inside [...]) and dot keywords are left untouched, so labels,
 * shapes, and rank hints survive intact.
 */
function namespaceNodeIds(body, index) {
  const prefix = `b${index}_`;
  const ids = new Map();
  const sanitize = (raw) =>
    raw.replace(/[^A-Za-z0-9_]/g, '_').replace(/^(\d)/, '_$1') || 'node';

  const mapId = (key) => {
    if (!ids.has(key)) ids.set(key, `${prefix}${sanitize(key)}`);
    return ids.get(key);
  };

  let out = '';
  let i = 0;
  let depth = 0;

  while (i < body.length) {
    const ch = body[i];

    if (ch === '[' || ch === ']') {
      depth = Math.max(0, depth + (ch === '[' ? 1 : -1));
      out += ch;
      i++;
      continue;
    }

    if (depth > 0) {
      out += ch;
      i++;
      continue;
    }

    if (ch === '"') {
      const end = body.indexOf('"', i + 1);
      const raw = end === -1 ? body.slice(i + 1) : body.slice(i + 1, end);
      out += mapId(raw);
      i = end === -1 ? body.length : end + 1;
      continue;
    }

    if (/[A-Za-z_]/.test(ch)) {
      let j = i;
      while (j < body.length && /[A-Za-z0-9_]/.test(body[j])) j++;
      const word = body.slice(i, j);
      out += DOT_KEYWORDS.has(word) ? word : mapId(word);
      i = j;
      continue;
    }

    out += ch;
    i++;
  }

  return out;
}

function combineGraphs(blocks, skillName) {
  const bodies = blocks.map((block, i) => {
    const body = namespaceNodeIds(extractGraphBody(block.content), i);
    return `  subgraph cluster_${i} {\n    label="${block.name}";\n${body
      .split('\n')
      .map((line) => '    ' + line.trimStart())
      .join('\n')}\n  }`;
  });

  return `digraph ${skillName}_combined {\n  rankdir=TB;\n  compound=true;\n  newrank=true;\n\n${bodies.join(
    '\n\n'
  )}\n}\n`;
}

function renderToSvg(dotContent) {
  try {
    return execFileSync('dot', ['-Tsvg'], {
      input: dotContent,
      encoding: 'utf-8',
      maxBuffer: 10 * 1024 * 1024
    });
  } catch (err) {
    console.error('Error running dot:', err.message);
    if (err.stderr) console.error(err.stderr.toString());
    return null;
  }
}

function main() {
  const args = process.argv.slice(2);
  const combine = args.includes('--combine');
  const skillDirArg = args.find((a) => !a.startsWith('--'));

  if (!skillDirArg) {
    console.error('Usage: render-graphs.js <skill-directory> [--combine]');
    console.error('');
    console.error('Options:');
    console.error('  --combine    Combine all diagrams into one SVG');
    console.error('');
    console.error('Example:');
    console.error('  node render-graphs.js ../subagent-driven-development');
    console.error('  node render-graphs.js ../subagent-driven-development --combine');
    process.exit(1);
  }

  const skillDir = path.resolve(skillDirArg);
  const skillFile = path.join(skillDir, 'SKILL.md');
  const skillName = path.basename(skillDir).replace(/-/g, '_');

  if (!fs.existsSync(skillFile)) {
    console.error(`Error: ${skillFile} not found`);
    process.exit(1);
  }

  // Check if dot is available. Run the binary directly rather than probing
  // with `which`, which is not a command on Windows.
  try {
    execFileSync('dot', ['-V'], { stdio: 'ignore' });
  } catch {
    console.error('Error: graphviz (dot) not found on PATH. Install with:');
    console.error('  winget install graphviz              # Windows');
    console.error('  brew install graphviz                # macOS');
    console.error('  sudo apt install graphviz            # Debian/Ubuntu');
    process.exit(1);
  }

  const markdown = fs.readFileSync(skillFile, 'utf-8');
  const blocks = extractDotBlocks(markdown);

  if (blocks.length === 0) {
    console.log('No ```dot blocks found in', skillFile);
    process.exit(0);
  }

  console.log(`Found ${blocks.length} diagram(s) in ${path.basename(skillDir)}/SKILL.md`);

  const outputDir = path.join(skillDir, 'diagrams');
  fs.mkdirSync(outputDir, { recursive: true });

  const written = new Set();

  if (combine) {
    const combined = combineGraphs(blocks, skillName);
    const svg = renderToSvg(combined);
    if (svg) {
      const svgName = `${skillName}_combined.svg`;
      const dotName = `${skillName}_combined.dot`;
      fs.writeFileSync(path.join(outputDir, svgName), svg);
      written.add(svgName);
      console.log(`  Rendered: ${svgName}`);

      // Also write the dot source for debugging
      fs.writeFileSync(path.join(outputDir, dotName), combined);
      written.add(dotName);
      console.log(`  Source: ${dotName}`);
    } else {
      console.error('  Failed to render combined diagram');
    }
  } else {
    for (const block of blocks) {
      const svg = renderToSvg(block.content);
      if (svg) {
        const svgName = `${block.name}.svg`;
        fs.writeFileSync(path.join(outputDir, svgName), svg);
        written.add(svgName);
        console.log(`  Rendered: ${svgName}`);
      } else {
        console.error(`  Failed: ${block.name}`);
      }
    }
  }

  // diagrams/ is generated output: drop files this run did not produce so
  // renamed diagrams don't leave stale SVGs behind.
  for (const entry of fs.readdirSync(outputDir)) {
    if (!/\.(svg|dot)$/i.test(entry)) continue;
    if (written.has(entry)) continue;
    fs.unlinkSync(path.join(outputDir, entry));
    console.log(`  Pruned stale: ${entry}`);
  }

  console.log(`\nOutput: ${outputDir}/`);
}

main();
