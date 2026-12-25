import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

const page = (name: string) => path.resolve(import.meta.dirname, `${name}.html`);

/** Every page is its own HTML file, so its words show before any script loads. */
export default defineConfig(({ mode }) => ({
  plugins: [react()],
  server: { port: 5180, strictPort: true },
  preview: { port: 5189, strictPort: true },
  build: {
    outDir: mode === 'check' ? 'out/check' : 'dist',
    rolldownOptions: { input: mode === 'check' ? [page('index'), page('stack-check')] : [page('index')] },
  },
}));
