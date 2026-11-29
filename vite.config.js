import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  server: { host: '0.0.0.0', port: 5300 },
  build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html') } }, chunkSizeWarningLimit: 1200 },
});
