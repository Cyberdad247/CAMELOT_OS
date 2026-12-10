// SPDX-License-Identifier: MIT
// Vercel Serverless HTMX Fragment: Bifrost CoS Symbolect Dispatch

function esc(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const FILLER = new Set([
  'please',
  'could',
  'would',
  'just',
  'actually',
  'basically',
  'hello',
  'thanks',
  'the',
  'a',
  'an',
  'you',
  'can',
]);

export default function handler(req, res) {
  let prompt = '//STATUS';
  if (req.method === 'POST') {
    if (typeof req.body === 'string') {
      prompt = new URLSearchParams(req.body).get('prompt') || req.body || prompt;
    } else if (req.body && typeof req.body === 'object') {
      prompt = req.body.prompt || req.body.task || prompt;
    }
  } else if (req.query?.prompt) {
    prompt = req.query.prompt;
  }
  const raw = String(prompt).trim();
  const anchors = raw
    .split(/\s+/)
    .map((w) => w.replace(/^[^a-zA-Z0-9/_-]+|[^a-zA-Z0-9_-]+$/g, ''))
    .filter((w) => w && !FILLER.has(w.toLowerCase()))
    .slice(0, 12);
  const symbolect = `|🧠⊗(⚡💬)⟩ ⟨Omega:${anchors.join('|') || 'BIFROST'}⟩`;
  const anchorBytes = anchors.reduce((a, b) => a + b.length, 0);
  const reductionPct =
    raw.length > anchorBytes && raw.length > 0
      ? Math.floor(((raw.length - anchorBytes) * 100) / raw.length)
      : 0;

  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.status(200).send(`
<article class="rune-card">
  <div class="rune-card-head">
    <span class="badge gold">BIFROST BRIDGE</span>
    <span class="badge ok">VERCEL_EDGE_COS</span>
    <span class="badge">cos-scrubber (-${reductionPct}% bytes)</span>
  </div>
  <code class="symbolect">${esc(symbolect)}</code>
  <div class="dim">Co-Governors: HERMES_PRIME &amp; SIR_HEIMDALL · ${new Date().toISOString()}</div>
</article>
`);
}
