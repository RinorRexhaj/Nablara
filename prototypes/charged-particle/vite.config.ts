import { defineConfig } from 'vite';
// The solver runner is imported from the reference kit, two folders up.
export default defineConfig({ base: './', server: { fs: { allow: ['../..'] } } });
