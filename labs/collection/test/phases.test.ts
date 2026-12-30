import assert from 'node:assert/strict';
import test from 'node:test';
import { faceEarth, onMoon } from '@nablara/scene/moon/light';
import { fromSun, lit, MoonSkySolver, type MoonSkyState, onSky } from '@nablara/sim/moon';
import { Quaternion, Vector3 } from 'three';
import phases from '../src/phases/index.ts';
import { BOARD, boardAt, daysAt, EARTH, MOON, moonAt, ROUND, SHADOW, WAY } from '../src/phases/layout.ts';
import { pole, starsAt, toScene } from '../src/phases/sky.ts';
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

const DEG = Math.PI / 180;
/** Where the Moon's places are for somebody who looks at it, in the scene: to the right of its middle and above it, in shares of its radius. */
function seenFrom(place: number, hours: number, age: number) {
  const solver = new MoonSkySolver();
  solver.reset({ age, place: place * DEG }, 1);
  while (solver.read({} as MoonSkyState).time < hours - 1e-6) solver.step();
  const s = solver.read({} as MoonSkyState);
  const [way, sun, up] = [new Vector3(), new Vector3(), new Vector3()];
  toScene(s.moon, place * DEG, way).normalize();
  toScene(s.sun, place * DEG, sun).normalize();
  const turn = faceEarth(way.clone().negate(), pole(place * DEG, up), new Quaternion());
  const right = way
    .clone()
    .cross(new Vector3(0, 1, 0))
    .normalize();
  const above = right.clone().cross(way);
  const on = (east: number, north: number) => {
    const at = onMoon(east, north).applyQuaternion(turn);
    return [at.dot(right), at.dot(above)] as const;
  };
  return { s, way, sun, turn, on };
}

test('from Europe, Kenya and Australia the Moon is turned as it really is', () => {
  // The Sea of Crises lies near the Moon's western edge in the sky, and Tycho in its far south.
  const europe = seenFrom(50, 7.3, 9);
  assert.ok(europe.on(59, 17)[0] > 0.7 && europe.on(59, 17)[1] > 0, 'Europe: the Sea of Crises to the right');
  assert.ok(europe.on(-11.4, -43.3)[1] < -0.6, 'Europe: Tycho below');
  const australia = seenFrom(-35, 7.3, 9);
  assert.ok(australia.on(59, 17)[0] < -0.7 && australia.on(59, 17)[1] < 0, 'Australia: to the left');
  assert.ok(australia.on(-11.4, -43.3)[1] > 0.6, 'Australia: Tycho above');
  // In Kenya it sets with its western edge first.
  const kenya = seenFrom(0, 7, 4);
  assert.ok(kenya.on(59, 17)[1] < -0.7, 'Kenya: the Sea of Crises below');
  assert.ok(Math.abs(kenya.on(-11.4, -43.3)[0]) > 0.6, 'Kenya: Tycho to one side');
});

test('at every age the lit side points to the Sun, and the lit share is that of the solver', () => {
  for (const place of [50, 0, -35])
    for (let age = 0; age < 29.5; age += 0.7) {
      const { s, way, sun, turn } = seenFrom(place, 6.5, age);
      assert.ok(Math.abs((1 - way.dot(sun)) / 2 - lit(s.angle)) < 1e-6, 'the share');
      // The Sun stands over this longitude of the Moon. After new moon it moves from the far side over the east.
      const noon = onMoon(180 - s.angle / DEG, 0).applyQuaternion(turn);
      assert.ok(noon.distanceTo(sun) < 1e-6, `day ${age} at ${place}`);
    }
});

test('the picture looks south in Europe, north in Australia and west in Kenya, and stars go along with the Sun', () => {
  const at = new Vector3();
  assert.ok(toScene([0, 0, -1], 50 * DEG, at).z < -0.99);
  assert.ok(toScene([0, 0, 1], -35 * DEG, at).z < -0.99);
  assert.ok(toScene([-1, 0, 0], 0, at).z < -0.99);
  for (const place of [50, 0, -35].map((v) => v * DEG)) {
    const star = toScene(onSky(place, 0), place, new Vector3());
    const later = toScene(onSky(place, (5 * 2 * Math.PI) / 24), place, new Vector3());
    assert.ok(star.applyQuaternion(starsAt(place, 5, new Quaternion())).distanceTo(later) < 1e-6);
  }
});

test('the first picture of the evening shows the Moon, also on a phone', () => {
  const [view] = phases.world.views;
  assert.ok(view?.field && view.rise);
  const { way } = seenFrom(50, 6.5, phases.world.start.age);
  for (const aspect of [1.6, 1.1]) {
    const half = Math.tan((view.field / 2) * DEG) * Math.max(1, view.fit[0] / aspect / view.fit[1]);
    assert.ok(Math.abs(way.x / way.z) < 0.9 * half * aspect, 'not beside it');
    assert.ok(way.y / -way.z < 0.85 * half * (1 + 2 * view.rise), 'not above it');
  }
});
