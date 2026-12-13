# @camelot/worldtree

Shared “World Tree” control-surface package for CAMELOT-OS hosts (Next.js PWA + Vite).

## Hard rules (consumer constraints)

1. **No Tailwind utilities inside the package.** The package ships plain CSS (`tokens.css` + `worldtree.css`). Hosts may use Tailwind around it, but the package must not depend on host Tailwind tokens.
2. **No `'use client'` in the barrel.** `src/index.ts` stays framework-neutral; client-only behavior lives inside components/hooks.
3. **No ambient fetch.** The package never calls the network. Hosts inject a `GraphTransport` (and may pass `vitals`). Use `StaticTransport`/inline transport for deterministic mounts.

## Install / use (workspace)

```tsx
'use client';
import { WorldTree } from '@camelot/worldtree';
import type { GraphTransport } from '@camelot/worldtree';
import '@camelot/worldtree/tokens.css';
import '@camelot/worldtree/worldtree.css';

const transport: GraphTransport = { async fetchGraph() { return MY_GRAPH; } };

export default function Page() {
  return <WorldTree transport={transport} initialChapterId="overture" vitals={{ source: 'unavailable' }} />;
}
```

## Token source of truth

- Edit `tokens/tokens.json` (DTCG-inspired source + chapter data).
- Regenerate: `npm run tokens:build`
- Verify parity: `npm run tokens:check` (G1)
- No-mock-data scan: `npm run check:no-mock` (G8)

Generated files (`tokens/build/*`, `src/*.generated.ts`) are **not** hand-edited.

## Scripts

- `npm run build` — typecheck/build to `dist/` (excludes tests)
- `npm run typecheck` — strict TS check (includes tests)
- `npm run test` — vitest
- `npm run tokens:check` / `npm run check:no-mock` — gates
