import { defineConfig } from 'vite';
import { resolve } from 'node:path';
export default defineConfig({
  server: { host: '0.0.0.0', port: 5300 },
  build: { rollupOptions: { input: { main: resolve(__dirname, 'index.html') } }, chunkSizeWarningLimit: 1200 },
});
