import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { layTrack, onTrack } from '@nablara/sim/loop';
import coaster from '../src/coaster/index.ts';

/** What the script in assets/land wrote about the coaster's valley: x, z and how tall, in tenths of a metre. */
const { trees } = JSON.parse(readFileSync(new URL('../../../assets/land/valley.json', import.meta.url), 'utf8')) as {
  trees: number[];
};

/** What is lower is drawn as a bush, m. The widest crowns reach out by 0.77 of the height, and the widest bushes by 1.16. */
const BUSH = 4.5;

test('no tree or bush of the valley comes near the track, however high the hill is', () => {
  const slider = coaster.world.controls.find(({ key }) => key === 'height');
  assert.ok(slider?.kind === 'slider');
  let nearest = Number.POSITIVE_INFINITY;
  for (const drop of [0, 1])
    for (let height = slider.min; height <= slider.max; height += 5) {
      const track = layTrack({ ...coaster.world.start, drop, height });
      for (let along = 0; along < track.long; along += 2) {
        const [x = 0, , z = 0] = onTrack(track, along).at;
        for (let i = 0; i < trees.length; i += 3) {
          const [a = 0, b = 0, tall = 0] = trees.slice(i, i + 3).map((v) => v / 10);
          nearest = Math.min(nearest, Math.hypot(a - x, b - z) - tall * (tall < BUSH ? 1.2 : 0.8));
        }
      }
    }
  assert.ok(nearest > 4, `${nearest.toFixed(1)} m between the track and a crown`);
});
