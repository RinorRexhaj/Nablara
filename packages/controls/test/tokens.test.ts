import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

const css = readFileSync(new URL('../src/tokens.css', import.meta.url), 'utf8');
const colours = new Map(
  [...css.matchAll(/(--[\w-]+):\s*(#[0-9a-f]{6})/g)].map(([, name = '', hex = '']) => [name, hex]),
);
// The grounds change --ui-focus further down the file, so read the first value: the interface's own.
const channels = (name: string) => {
  const hex = css.match(new RegExp(`${name}:\\s*(#[0-9a-f]{6})`))?.[1];
  assert.ok(hex, `${name} is missing`);
  return [1, 3, 5].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as [number, number, number];
};
/** Contrast between two colours, as WCAG defines it. */
function contrast(a: string, b: string) {
  const light = (name: string) => {
    const [red, green, blue] = channels(name).map((c) => {
      const share = c / 255;
      return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
    }) as [number, number, number];
    return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
  };
  const [low, high] = [light(a), light(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
}

test('text has at least 4.5 to 1 contrast, and outlines and marks in the scene 3 to 1', () => {
  const pairs: [string, string, number][] = [
    ['--ui-on-solid', '--ui-solid', 4.5],
    ['--ui-on-solid', '--ui-solid-hover', 4.5],
    ['--ui-on-solid', '--ui-solid-press', 4.5],
    ['--ui-text', '--ui-press', 4.5],
    ['--ui-edge', '--ui-room', 3],
    ['--ui-edge', '--ui-panel', 3],
  ];
  for (const ground of ['--ui-room', '--ui-panel', '--ui-raised'])
    for (const text of ['--ui-text', '--ui-soft']) pairs.push([text, ground, 4.5]);
  // By day the words are on plates, in the colours of the bench.
  for (const [colours, ground] of [
    ['bench', '--bench'],
    ['world', '--world'],
    ['bench', '--day-plate'],
  ] as const) {
    for (const text of ['ink', 'soft']) pairs.push([`--${colours}-${text}`, ground, 4.5]);
    for (const name of ['going', 'push']) pairs.push([`--phys-${name}-${colours}`, ground, 4.5]); // also arrow names
    for (const mark of ['field', 'plus', 'minus', 'hot']) pairs.push([`--phys-${mark}-${colours}`, ground, 3]);
  }
  const low = pairs.filter(([a, b, least]) => contrast(a, b) < least);
  assert.deepEqual(low, []);
});

test('the interface has no hue, so colour is left for the physics', () => {
  const names = [...colours.keys()].filter((name) => name.startsWith('--ui-'));
  assert.ok(names.length > 8);
  for (const name of names) {
    const c = channels(name);
    assert.ok(Math.max(...c) - Math.min(...c) <= 16, `${name} is tinted`);
  }
});
