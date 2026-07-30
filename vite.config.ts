import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  // GitHub Pages serves this repo from /groundtruth/, so assets need that prefix.
  // Scoped to CI (the workflow sets DEPLOY_BASE) so local dev still runs at /.
  base: process.env.DEPLOY_BASE ?? '/',
  plugins: [react()],
  resolve: {
    alias: { '@shared': path.resolve(__dirname, 'shared') },
  },
  server: {
    proxy: {
      '/api': 'http://localhost:8787',
    },
  },
});
