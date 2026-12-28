import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { layTrack, onTrack } from '@nablara/sim/loop';
import coaster from '../src/coaster/index.ts';
import turbine from '../src/generator/index.ts';
import { MIST, POLES, REACH, village } from '../src/generator/land.ts';

/** What the script in assets/land wrote about a land. */
function notesOf(land: string): { trees: number[]; river?: number[]; across?: number[]; down?: number[] } {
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

/** What is lower is drawn as a bush, m. The widest crowns reach out by 0.98 of the height, and the widest bushes by 1.16. */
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
          nearest = Math.min(nearest, Math.hypot(a - x, b - z) - tall * (tall < BUSH ? 1.2 : 0.98));
      }
    }
  assert.ok(nearest > 4, `${nearest.toFixed(1)} m between the track and a crown`);
});

test('the pines leave the ice free on which the skater turns', () => {
  const pines = treesOf('peaks');
  assert.deepEqual(pines, treesOf('alps')); // both are the same mountains
  assert.ok(pines.length > 500, `${pines.length} pines`);
  const nearest = Math.min(...pines.map(([x, z, tall]) => Math.hypot(x, z) - tall * 0.3));
  assert.ok(nearest > 10, `${nearest.toFixed(1)} m between the skater and a pine`);
});

test('the land round the turbine reaches past the mist, and its river never runs up or through a tree', () => {
  const { across = [], down = [], river = [] } = notesOf('farmland');
  for (const lines of [across, down]) {
    assert.deepEqual([lines[0], lines.at(-1)], [-REACH * 10, REACH * 10]);
    assert.ok(lines.every((v, i) => !i || v > (lines[i - 1] as number)));
  }
  const trees = treesOf('farmland');
  let above = Number.POSITIVE_INFINITY;
  for (let k = 0; k < river.length; k += 4) {
    const [x = 0, level = 0, z = 0, half = 0] = river.slice(k, k + 4).map((v) => v / 10);
    assert.ok(level <= above, `the water runs up at ${x}, ${z}`);
    above = level;
    const nearest = Math.min(...trees.map(([a, b]) => Math.hypot(a - x, b - z)));
    assert.ok(nearest > half, `a tree stands in the water at ${x}, ${z}`);
    assert.ok(half > 4, `the river is only ${2 * half} m wide at ${x}, ${z}`);
  }
  assert.ok(river.length > 400);
  // It begins and ends in the mist, and not in the middle of the country.
  for (const end of [river.slice(0, 4), river.slice(-4)]) {
    const [x = 0, , z = 0] = end.map((v) => v / 10);
    assert.ok(Math.max(Math.abs(x), Math.abs(z)) > REACH, `the river begins or ends at ${x}, ${z}`);
  }
  const near = ([x, z]: readonly [number, number]) => Math.min(...trees.map(([a, b]) => Math.hypot(a - x, b - z)));
  for (const [x, z] of village) assert.ok(near([x, z]) > 5, `a tree stands in the house at ${x}, ${z}`);
  for (const [x, z] of POLES) {
    assert.ok(near([x, z]) > 2, `a tree stands in the pole at ${x}, ${z}`);
    const house = Math.min(...village.map(([a, b]) => Math.hypot(a - x, b - z)));
    assert.ok(house > 9, `the pole at ${x}, ${z} stands in a house`);
  }
});

test('no hill or tree round the turbine is as high as the lowest place of the camera', () => {
  const { views, middle = [0, 0, 0], farthest = 20 } = turbine.world;
  assert.ok(views.every(({ flat }) => !flat));
  const lowest = middle[1] * 40;
  const { bounds } = JSON.parse(
    readFileSync(new URL('../../../assets/land/farmland.manifest.json', import.meta.url), 'utf8'),
  );
  assert.ok(bounds.max[1] + 5 < lowest, `the highest hill is ${bounds.max[1]} m`);
  // From as far away as it goes, the mist is thick before the land ends, also from straight above.
  const [high, side] = [lowest + farthest * 40, REACH];
  assert.ok(Math.hypot(high, side) > MIST * 40 && side > MIST * 40);
});
