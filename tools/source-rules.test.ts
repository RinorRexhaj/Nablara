import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import test from 'node:test';

/** Rules from CLAUDE.md that the linter can't express. Biome covers imports, clocks and the DOM in packages/sim. */
const root = path.resolve(import.meta.dirname, '..');
const sources = (folder: string) =>
  readdirSync(path.join(root, folder), { recursive: true, encoding: 'utf8' })
    .filter((file) => /\.tsx?$/.test(file) && !file.split(path.sep).includes('node_modules'))
    .map((file) => path.join(folder, file));
const using = (files: string[], call: RegExp) =>
  files.filter((file) => call.test(readFileSync(path.join(root, file), 'utf8')));

test('solvers never call Math.random: the seed is passed in', () => {
  const files = sources('packages/sim/src');
  assert.ok(files.length > 0);
  assert.deepEqual(using(files, /Math\s*\.\s*random/), []);
});

test('nothing uses onBeforeCompile: custom shaders live in one shared module', () => {
  assert.deepEqual(using([...sources('packages'), ...sources('labs'), ...sources('apps')], /onBeforeCompile/), []);
});
