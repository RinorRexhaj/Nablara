import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { layTrack, onTrack } from '@nablara/sim/loop';
import coaster from '../src/coaster/index.ts';
import { EDGE, village } from '../src/generator/land.ts';

/** What the script in assets/land wrote about a land. */
function notesOf(land: string): { trees: number[]; river?: number[]; block?: number[] } {
  return JSON.parse(readFileSync(new URL(`../../../assets/land/${land}.json`, import.meta.url), 'utf8'));
}
/** The trees of a land: x, z and how tall, m. */
function treesOf(land: string): [x: number, z: number, tall: number][] {
  const { trees } = notesOf(land);
  const all: [number, number, number][] = [];
  for (let i = 0; i < trees.length; i += 3) {
    const [x = 0, z = 0, tall = 0] = trees.slice(i, i + 3).map((v) => v / 10);
    all.push([x, z, tall]);
  }
  return all;
}

/** What is lower is drawn as a bush, m. The widest crowns reach out by 0.77 of the height, and the widest bushes by 1.16. */
const BUSH = 4.5;

test('no tree or bush of the valley comes near the track, however high the hill is', () => {
  const slider = coaster.world.controls.find(({ key }) => key === 'height');
  assert.ok(slider?.kind === 'slider');
  const trees = treesOf('valley');
  let nearest = Number.POSITIVE_INFINITY;
  for (const drop of [0, 1])
    for (let height = slider.min; height <= slider.max; height += 5) {
      const track = layTrack({ ...coaster.world.start, drop, height });
      for (let along = 0; along < track.long; along += 2) {
        const [x = 0, , z = 0] = onTrack(track, along).at;
        for (const [a, b, tall] of trees)
          nearest = Math.min(nearest, Math.hypot(a - x, b - z) - tall * (tall < BUSH ? 1.2 : 0.8));
      }
    }
  assert.ok(nearest > 4, `${nearest.toFixed(1)} m between the track and a crown`);
});

test('the pines leave the ice free on which the skater turns', () => {
  const pines = treesOf('alps');
  assert.ok(pines.length > 500, `${pines.length} pines`);
  const nearest = Math.min(...pines.map(([x, z, tall]) => Math.hypot(x, z) - tall * 0.3));
  assert.ok(nearest > 10, `${nearest.toFixed(1)} m between the skater and a pine`);
});

test('the turbine stands on a block that fits its cut sides, and its stream never runs up or through a tree', () => {
  const { block = [], river = [] } = notesOf('farmland');
  const { left, right, front, back } = EDGE;
  assert.deepEqual(
    block.slice(2).map((side) => Math.round(side)),
    [left, right, front, back],
  );
  const trees = treesOf('farmland');
  let above = Number.POSITIVE_INFINITY;
  for (let k = 0; k < river.length; k += 4) {
    const [x = 0, level = 0, z = 0, half = 0] = river.slice(k, k + 4).map((v) => v / 10);
    assert.ok(level <= above, `the water runs up at ${x}, ${z}`);
    above = level;
    const nearest = Math.min(...trees.map(([a, b]) => Math.hypot(a - x, b - z)));
    assert.ok(nearest > half, `a tree stands in the water at ${x}, ${z}`);
  }
  assert.ok(river.length > 400);
  for (const [x, z] of village)
    assert.ok(
      Math.min(...trees.map(([a, b]) => Math.hypot(a - x, b - z))) > 5,
      `a tree stands in the house at ${x}, ${z}`,
    );
});
