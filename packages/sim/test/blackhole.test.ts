import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as hole from '../src/solvers/blackhole.ts';

const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got - want) <= Math.abs(want) * share, `${what}: ${got} instead of ${want}`);

const fly = (aim: number) => {
  const solver = new hole.RaySolver();
  solver.reset({ aim }, 1);
  const energy = solver.invariants().energy ?? 0;
  for (let i = 0; i < 3000 && !solver.read({} as hole.RayState).end; i++) solver.step();
  assert.ok(Math.abs((solver.invariants().energy ?? 0) - energy) < 1e-6, 'energy');
  return solver.read({} as hole.RayState);
};

test('light comes as close as Einstein’s formula says', () => {
  // At the closest place r, the aim is r·√(r / (r − 1)).
  for (const r of [1.6, 2, 3, 5]) near(fly(r * Math.sqrt(r / (r - 1))).near, r, 1e-3, `closest to ${r}`);
});

test('light is lost exactly when it aims closer than 3√3/2 radii', () => {
  assert.equal(fly(hole.CRITICAL - 1e-4).end, 1);
  assert.equal(fly(hole.CRITICAL + 1e-4).end, 2);
});

test('close to that, light turns by the known formula for sharp bends', () => {
  for (const aim of [2.5985, 2.599, 2.6]) {
    const turn = Math.log((216 * (7 - 4 * Math.sqrt(3))) / (aim / hole.CRITICAL - 1)) - Math.PI;
    near(fly(aim).turned, turn, 0.005, `turn at ${aim}`);
  }
});

test('the table of light rays holds the same rays', () => {
  const table = hole.lookBack();
  const column = Math.round(hole.columnOf(4) * (hole.ACROSS - 1));
  let most = 0;
  for (let row = 0; row < hole.ALONG; row++) most = Math.max(most, table[(row * hole.ACROSS + column) * 2] ?? 0);
  // The aim of that column is close to 4, where light comes as close as 3.35.
  near(1 / most, 3.35, 0.02, 'closest');
});

test('light from circling gas loses energy by the exact amount', () => {
  // Seen from above, only the slower clock and the climb count.
  for (const r of [3, 4, 10]) near(hole.kept(r, 0, 0), Math.sqrt(1 - 1.5 / r), 1e-12, `at ${r}`);
  // The gas that falls in starts from the last circle, so both rules agree there.
  near(hole.kept(hole.LAST - 1e-9, 1.3, 0.4), hole.kept(hole.LAST, 1.3, 0.4), 1e-3, 'at the last circle');
});

test('the ring is as wide as the one that was measured, 42 ± 3 millionths of an arcsecond', () => {
  const [size, half] = [80, 8];
  const looker = { table: hole.lookBack(), tilt: (17 * Math.PI) / 180 };
  const seen = hole.picture(looker, size, half);
  assert.ok(seen.sides > 1.2 && seen.sides < 2.5, `sides ${seen.sides}`);
  const soft = hole.blurred(seen.spots, size, half, hole.FINEST / hole.GIANT.wide);
  // Brightest distance from the middle, on the mean of four directions.
  const at = (i: number, j: number) => soft[j * size + i] ?? 0;
  const ring = Array.from({ length: size / 2 }, (_, k) => {
    const [out, back, middle] = [size / 2 + k, size / 2 - 1 - k, size / 2];
    return at(out, middle) + at(back, middle) + at(middle, out) + at(middle, back);
  });
  const wide = (ring.indexOf(Math.max(...ring)) + 0.5) * 2 * ((2 * half) / size) * hole.GIANT.wide;
  assert.ok(Math.abs(wide - 42) < 3, `ring ${wide}`);
  assert.ok((ring[0] ?? 0) < 0.4 * Math.max(...ring), 'dark middle');
  // From above, both sides look the same.
  near(hole.picture({ ...looker, tilt: 0 }, size, half).sides, 1, 1e-9, 'sides from above');
});
