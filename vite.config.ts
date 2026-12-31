import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';

const pkg = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8'));

export default defineConfig({
  base: './',
  plugins: [react()],
  define: { __APP_VERSION__: JSON.stringify(pkg.version) },
  optimizeDeps: { exclude: ['7z-wasm'] },
  // 30 s invece di 5: molti test caricano dentro il test moduli grandi (store, actions) e con la suite intera, sotto
  // carico, il solo caricamento può superare i 5 s (OW-B03); un test bloccato davvero fallisce lo stesso
  test: { environment: 'happy-dom', testTimeout: 30000 },
} as any);
