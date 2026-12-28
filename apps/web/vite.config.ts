import path from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { markup } from './markup.ts';
import { LAB_PAGES, labPages } from './pages.ts';
import { searchWords } from './search-words.ts';

/** Every page is its own HTML file, so its words show before any script loads. The labs in the collection add theirs. */
const PAGES = [
  'index.html',
  'labs/index.html',
  'labs/charged-particle/index.html',
  'labs/charged-particle/real-world/index.html',
];

export default defineConfig({
  plugins: [labPages(), markup(), searchWords(), react()],
  server: { port: 5180, strictPort: true },
  preview: { port: 5189, strictPort: true },
  build: {
    rolldownOptions: { input: [...PAGES.map((page) => path.resolve(import.meta.dirname, page)), ...LAB_PAGES] },
    chunkSizeWarningLimit: 900, // three.js, React and the lab are one 830 KB file before compression
  },
});
