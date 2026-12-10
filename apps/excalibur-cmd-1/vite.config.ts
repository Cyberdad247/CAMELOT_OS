import path from 'path';
import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { type PluginOption, defineConfig } from 'vite';

const plugins = [react(), tailwindcss()] as unknown as PluginOption[];

export default defineConfig(() => {
  return {
    plugins,
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
    test: {
      // Global Law 03 (4GB Node RAM Ceiling): single worker avoids V8 zone OOMs on 8GB hosts
      maxWorkers: 1,
      minWorkers: 1,
    },
  };
});
