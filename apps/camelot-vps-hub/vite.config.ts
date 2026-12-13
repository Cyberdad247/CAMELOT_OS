import { createRequire } from 'node:module';
import path from 'path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// `three` is hoisted to the workspace root, so an app-local node_modules path
// does not exist. Resolve the real package location instead of assuming one.
const require = createRequire(import.meta.url);
// `three` does not export ./package.json; its main entry is build/three.cjs, so the
// package root is two directories up from the resolved entry point.
const threeDir = path.dirname(path.dirname(require.resolve('three')));

// @camelot/worldtree ships ESM source with .js specifiers that map to .ts.
function resolveWorldtreeJs() {
  return {
    name: 'resolve-worldtree-js',
    enforce: 'pre' as const,
    async resolveId(this: any, source: string, importer: string | undefined) {
      if (importer && importer.includes('packages/worldtree/src') && source.endsWith('.js')) {
        const tsSource = source.replace(/\.js$/, '.ts');
        const resolved = await this.resolve(tsSource, importer, { skipSelf: true });
        if (resolved) return resolved;
        const tsxSource = source.replace(/\.js$/, '.tsx');
        return this.resolve(tsxSource, importer, { skipSelf: true });
      }
      return null;
    },
  };
}

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss(), resolveWorldtreeJs()],
    resolve: {
      alias: [
        { find: '@', replacement: path.resolve(__dirname, '.') },
        { find: '@camelot/worldtree/tokens.css', replacement: path.resolve(__dirname, '../../packages/worldtree/tokens/build/tokens.css') },
        { find: '@camelot/worldtree/worldtree.css', replacement: path.resolve(__dirname, '../../packages/worldtree/src/worldtree.css') },
        { find: '@camelot/worldtree', replacement: path.resolve(__dirname, '../../packages/worldtree/src/index.ts') },
        {
          find: /^three\/webgpu$/,
          replacement: path.join(threeDir, 'build/three.webgpu.js'),
        },
        {
          find: /^three\/examples\/jsm\/(.*)/,
          replacement: path.join(threeDir, 'examples/jsm/$1'),
        },
        {
          find: /^three$/,
          replacement: path.join(threeDir, 'build/three.module.js'),
        },
      ],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
