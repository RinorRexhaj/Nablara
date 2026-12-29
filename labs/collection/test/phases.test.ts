import assert from 'node:assert/strict';
import test from 'node:test';
import { fromSun } from '@nablara/sim/moon';
import { Vector3 } from 'three';
import phases from '../src/phases/index.ts';
import { BOARD, boardAt, daysAt, EARTH, MOON, moonAt, ROUND, SHADOW, WAY } from '../src/phases/layout.ts';
import { camera } from './viewer.ts';

const circle = Array.from({ length: 48 }, (_, i) => (i * Math.PI) / 24);

test('Earth’s shadow, the Moon and the picture From Earth never touch, at any age and in both views', () => {
  assert.ok(SHADOW > WAY + MOON, 'the shadow reaches past the full moon');
  // A computer, an embed, a phone, and a phone on its side.
  for (const view of phases.idea.views)
    for (const aspect of [1.45, 1.1, 1.3, 2.2]) {
      const eye = camera(view, [0, 0, 0], aspect);
      const [right, up] = [0, 1].map((i) => new Vector3().setFromMatrixColumn(eye.matrixWorld, i)) as [
        Vector3,
        Vector3,
      ];
      const seen = (at: Vector3) => {
        const { x, y } = at.project(eye);
        return [x * aspect, y] as const;
      };
      /** The outline of something round, as large as it looks from here. */
      const round = (at: Vector3, radius: number) =>
        circle.map((a) =>
          seen(
            at
              .clone()
              .addScaledVector(right, radius * Math.cos(a))
              .addScaledVector(up, radius * Math.sin(a)),
          ),
        );
      const middle = boardAt(right, up, new Vector3());
      const [bx, by] = seen(middle.clone());
      const size = Math.min(...round(middle, BOARD.size).map(([x, y]) => Math.hypot(x - bx, y - by)));
      const clear = (points: (readonly [number, number])[], what: string) => {
        const gap = Math.min(...points.map(([x, y]) => Math.hypot(x - bx, y - by))) / size;
        assert.ok(gap > 1.1, `${what} comes as near as ${gap.toFixed(2)} radii, ${view.name}, ${aspect}`);
      };
      for (let days = 0; days <= 29.5; days += 0.1)
        clear(round(new Vector3(...moonAt(fromSun(days))), MOON), `the Moon after ${days.toFixed(1)} days`);
      for (const x of [0, SHADOW / 2, SHADOW])
        clear(
          circle.map((a) => seen(new Vector3(x, EARTH * Math.cos(a), EARTH * Math.sin(a)))),
          'the shadow',
        );
      for (const [x, y] of round(middle, BOARD.size)) assert.ok(Math.abs(x) < aspect && Math.abs(y) < 1, 'it is whole');
    }
});

test('the Moon can be led all the way round, and the slider gets the day of the place', () => {
  for (let days = 0; days < 29.5; days += 0.1)
    assert.ok(Math.abs(daysAt(new Vector3(...moonAt(fromSun(days)))) - days) < 1e-6 || days < 1e-6, `${days}`);
  const [first, last] = [ROUND[0], ROUND.at(-1)];
  assert.ok(first && last && Math.hypot(...first.map((v, i) => v - (last[i] ?? 0))) < 1e-9, 'the way is closed');
});
