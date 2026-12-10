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

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: [
        { find: '@', replacement: path.resolve(__dirname, '.') },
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
