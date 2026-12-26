import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as sea from '../src/solvers/tsunami.ts';

const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got - want) <= Math.abs(want) * share, `${what}: ${got} instead of ${want}`);
const hump = (x: number, at: number, wide: number, high: number) => high * Math.exp(-(((x - at) / wide) ** 2));

test('a calm sea stays calm over any floor, also at a beach', () => {
  const floor = Float64Array.from({ length: 200 }, (_, i) => (i < 150 ? -400 + 380 * Math.sin(i / 9) : (i - 160) * 2));
  const water = floor.map((v) => Math.max(0, -v));
  const flow = new Float64Array(200);
  const before = water.slice();
  for (let i = 0; i < 500; i++) sea.moveSea({ water, flow }, floor, 100, 0.5);
  for (const [i, v] of water.entries()) assert.ok(Math.abs(v - (before[i] ?? 0)) < 1e-9, `cell ${i}`);
});

test('over an even floor, a long wave runs at √(g·depth) and splits into two halves', () => {
  const [n, size, depth] = [600, 1000, 4000];
  const floor = new Float64Array(n).fill(-depth);
  const water = Float64Array.from({ length: n }, (_, i) => depth + hump((i + 0.5) * size, 300e3, 25e3, 0.1));
  const flow = new Float64Array(n);
  const start = water.reduce((sum, v) => sum + v, 0);
  const time = 800;
  for (let i = 0; i < time / 2.5; i++) sea.moveSea({ water, flow }, floor, size, 2.5);
  const right = [...water.subarray(300)].map((v) => v - depth);
  const middle = right.reduce((sum, v, i) => sum + v * (i + 0.5) * size, 0) / right.reduce((sum, v) => sum + v, 0);
  near(middle, sea.speedAt(depth) * time, 0.002, 'way of the middle of the wave');
  near(Math.max(...right), 0.05, 0.02, 'height');
  near(
    water.reduce((sum, v) => sum + v, 0),
    start,
    1e-12,
    'all the water',
  );
});

test('a low wave grows on a slope with the fourth root of the depth (Green’s law)', () => {
  const p = { deep: 4000, shelf: 300 };
  const floor = sea.ShelfSolver.floorFor(p);
  const water = floor.map((v, i) =>
    Math.max(0, -v + (v < 0 ? hump((i + 0.5) * sea.SHELF.size, sea.SHELF.quake, 26e3, 0.02) : 0)),
  );
  const flow = new Float64Array(water.length);
  let most = 0;
  const at = Math.floor((sea.SHELF.edge + 2e3) / sea.SHELF.size);
  for (let i = 0; i < 2700; i++) {
    sea.moveSea({ water, flow }, floor, sea.SHELF.size, 1.25);
    most = Math.max(most, (water[at] ?? 0) + (floor[at] ?? 0));
  }
  near(most / 0.01, (p.deep / p.shelf) ** 0.25, 0.05, 'how much it grew');
});

test('the wave off Japan is as high and as fast as the one of March 2011', () => {
  const solver = new sea.CaptainSolver();
  solver.reset({ leave: 60, speed: 8 }, 1);
  // A buoy about 20 km off Kamaishi, where the sea is 204 m deep, rose by 6.7 m.
  const floor = sea.coast();
  const buoy = floor.findIndex((v) => v > -204);
  let [most, time] = [0, 0];
  for (let i = 0; i < 2000; i++) {
    solver.step();
    const s = solver.read({} as sea.CaptainState);
    most = Math.max(most, (s.water[buoy] ?? 0) + (floor[buoy] ?? 0));
    if (!time && s.harbour > 6) time = s.time / 60;
  }
  near(most, 6.7, 0.12, 'height at the buoy');
  assert.ok(time > 24 && time < 36, `at the harbour after ${time} minutes`);
});
