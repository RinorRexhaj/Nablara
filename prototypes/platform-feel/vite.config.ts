import { readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

// Every HTML file is a page. Lab 1's solver and the reference kit are imported from their own folders, unchanged.
const pages = readdirSync(import.meta.dirname).filter(f => f.endsWith('.html'));
export default defineConfig({
  base: './',
  server: { fs: { allow: ['../..'] } },
  build: { rolldownOptions: { input: pages } },
});
