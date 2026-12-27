import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { DataTexture, Quaternion, Vector3 } from 'three';
import { STATION } from '../src/earth/land-below.ts';
import { lakes } from '../src/earth/map.ts';
import { CityLights, dark, litPieces, PIECES } from '../src/earth/night.ts';

const SUNS = [new Vector3(7, 2.2, -3.2), new Vector3(-3, 2, 4), new Vector3(0, 1, 0), new Vector3(3, 3, 1.2)];

test('no city shines where the sun is up, however Earth is turned', () => {
  for (const sun of SUNS)
    for (const turned of [0, 1, 2.5]) {
      const lights = new CityLights(
        { map: new DataTexture(), lit: new Uint8Array(PIECES[0] * PIECES[1]).fill(1) },
        sun,
      );
      lights.quaternion.setFromAxisAngle(new Vector3(0.4, 1, 0).normalize(), turned);
      lights.position.set(2, 0, 1);
      lights.scale.setScalar(0.55);
      lights.updateMatrixWorld();
      const way = sun.clone().normalize().applyQuaternion(new Quaternion().copy(lights.quaternion).invert());
      const { geometry } = lights;
      const [at, paint] = [geometry.getAttribute('normal'), geometry.getAttribute('color')];
      let shining = 0;
      for (let i = 0; i < geometry.drawRange.count; i += 3) {
        const corners = [0, 1, 2].map((k) => geometry.index?.getX(i + k) as number);
        if (corners.every((corner) => paint.getX(corner) === 0)) continue;
        shining++;
        // Each piece is flat, so its brightest and its sunniest places are corners.
        for (const corner of corners)
          assert.ok(
            new Vector3().fromBufferAttribute(at, corner).dot(way) < 0.001,
            `the sun is up at corner ${corner}`,
          );
      }
      assert.ok(shining > 2000, `only ${shining} pieces shine at night`);
    }
});

test('the lights come on slowly while the sun goes down', () => {
  const at = (degrees: number) => dark(Math.sin((degrees * Math.PI) / 180));
  assert.deepEqual([at(40), at(0), at(-5), at(-12), at(-90)], [0, 0, 0, 1, 1]);
  assert.ok(at(-7) > 0 && at(-7) < at(-9) && at(-9) < 1);
});

test('the picture under the space station is made for the place, the height and the sun of its lab', () => {
  const script = readFileSync(new URL('../../../assets/earth/build_earth.py', import.meta.url), 'utf8');
  const scene = readFileSync(new URL('../../../labs/collection/src/gyroscope/world.ts', import.meta.url), 'utf8');
  const [, height, over, sun] =
    /^STATION, OVER, SUN = ([\d.]+), \((.+?)\), \((.+?)\)$/m
      .exec(script)
      ?.map((numbers) => numbers.split(',').map(Number)) ?? [];
  assert.deepEqual(height, [STATION.height]);
  assert.deepEqual(over, [...STATION.over]);
  assert.deepEqual(sun, /const sun: Point = \[(.+?)\]/.exec(scene)?.[1]?.split(',').map(Number));
});

test('the large lakes are where they should be', () => {
  const inside = (x: number, y: number) =>
    lakes().filter((lake) => {
      let odd = false;
      for (const [i, [ax, ay]] of lake.entries()) {
        const [bx, by] = lake.at(i - 1) as [number, number];
        if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) odd = !odd;
      }
      return odd;
    }).length;
  for (const [name, x, y] of [
    ['Victoria', 33, -1],
    ['Superior', -87.5, 47.6],
    ['Baikal', 108, 53.5],
  ] as const)
    assert.equal(inside(x, y), 1, name);
  for (const [name, x, y] of [
    ['Sahara', 10, 23],
    ['Kansas', -98, 38],
  ] as const)
    assert.equal(inside(x, y), 0, name);
});

test('a single town counts, and at the edge of a piece it counts for both', () => {
  const [wide, high] = [192, 128]; // two dots for each piece, both ways
  const lit = (x: number, y: number) => {
    const data = new Uint8Array(4 * wide * high);
    data[4 * (y * wide + x)] = 5;
    return [...litPieces(data, wide, high).entries()].filter(([, on]) => on).map(([i]) => i);
  };
  assert.deepEqual(litPieces(new Uint8Array(4 * wide * high), wide, high).indexOf(1), -1);
  assert.ok(lit(20, 40).includes(20 * PIECES[0] + 10));
  assert.ok(lit(20, 40).includes(20 * PIECES[0] + 9));
  assert.ok(lit(0, 40).includes(20 * PIECES[0] + PIECES[0] - 1), 'Earth is round');
});
