import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as hole from '../src/solvers/blackhole.ts';
import * as torn from '../src/solvers/tornstar.ts';

const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got - want) <= Math.abs(want) * share, `${what}: ${got} instead of ${want}`);
const far = (g: ArrayLike<number>, i = 0) => Math.hypot(g[i] ?? 0, g[i + 1] ?? 0, g[i + 2] ?? 0);
const H = 1 / 17.8;

test('a grain that starts at rest falls for as long as Einstein says', () => {
  // From rest at R, by its own clock: r = R/2 (1 + cos n), time = √(R³)/2 (n + sin n). The clock far away is checked with the energy.
  const R = 10;
  const g = Float64Array.of(R, 0, 0, 0, 0, 0);
  const energy = Math.sqrt(1 - 1 / R);
  near(torn.energyOf(g, 0), energy, 1e-12, 'energy');
  let own = 0;
  while (far(g) > 3) {
    const before = 1 - 1 / far(g);
    torn.fall(g, 0, 0.01);
    own += (0.01 * (before + 1 - 1 / far(g))) / 2 / energy;
  }
  const n = Math.acos((2 * far(g)) / R - 1);
  near(own, (Math.sqrt(R ** 3) / 2) * (n + Math.sin(n)), 1e-4, 'time');
  near(torn.energyOf(g, 0), energy, 1e-6, 'energy at the end');
});

test('a grain with the right turn circles the hole, and comes round when Kepler says', () => {
  const r = 6;
  // On a circle, L² = r² / (2r − 3).
  const g = Float64Array.of(r, 0, 0, 0, r / Math.sqrt(2 * r - 3) / r, 0);
  const lap = 2 * Math.PI * Math.sqrt(2 * r ** 3);
  for (let i = 0; i < 4000; i++) torn.fall(g, 0, lap / 4000);
  near(g[0] ?? 0, r, 1e-4, 'back at the start');
  assert.ok(Math.abs(g[1] ?? 0) < 0.01, `beside it by ${g[1]}`);
});

test('every grain keeps its energy while the star falls in', () => {
  const s = torn.noStar();
  torn.letIn(s);
  while (s.star === 1) torn.moveStar(s, H);
  assert.ok(far(s.grains) < torn.TORN && far(s.grains) > torn.TORN - 0.1, 'torn where its own pull gives in');
  const before = Array.from({ length: s.grains.length / torn.EACH }, (_, n) => torn.energyOf(s.grains, n * torn.EACH));
  for (let n = 0; n < 24 * 18; n++) torn.moveStar(s, H);
  let seen = 0;
  for (const [n, energy] of before.entries()) {
    if (far(s.grains, n * torn.EACH) < 1.3) continue;
    seen++;
    near(torn.energyOf(s.grains, n * torn.EACH), energy, 1e-4, `grain ${n}`);
  }
  assert.ok(seen > 1000, `${seen} grains are still out`);
});

test('what falls straight in from far away gets faster as 1/√r, and is squeezed as r', () => {
  const drop = (side: number) => {
    const speed = Math.sqrt(1 / 20);
    return Float64Array.of(
      20 * Math.cos(side),
      20 * Math.sin(side),
      0,
      -speed * Math.cos(side),
      -speed * Math.sin(side),
      0,
    );
  };
  const [one, two] = [drop(0), drop(0.001)];
  for (const g of [one, two]) while (far(g) > 2) torn.fall(g, 0, 0.002);
  near(Math.hypot((one[0] ?? 0) - (two[0] ?? 0), (one[1] ?? 0) - (two[1] ?? 0)), 0.001 * far(one), 1e-3, 'width');
  // Things that pass a place one after the other lie as much farther apart as they are faster there.
  near(Math.abs(one[3] ?? 0), Math.sqrt(1 / far(one)), 1e-5, 'speed');
});

test('the star is drawn out several times over, more and more', () => {
  const solver = new hole.HoleSolver();
  solver.reset({ tilt: 1, eyes: 0, stars: 0 }, 1);
  for (let i = 0; i < 48; i++) solver.step();
  assert.equal(solver.read({} as hole.HoleState).star, 0, 'none comes by itself');
  solver.setParams({ stars: 1 });
  let [last, lost, days] = [1, 0, 0];
  let s = solver.read({} as hole.HoleState);
  assert.equal(s.star, 1);
  while (s.star && days < 150) {
    solver.step();
    s = solver.read(s);
    days += solver.dt;
    if (s.star) assert.ok(s.long >= last, 'it never gets shorter');
    if (s.star) [last, lost] = [s.long, s.lost];
  }
  assert.ok(last > 20, `${last} times as long`);
  assert.ok(lost > 0.6 && lost < 0.9, `${lost} of it falls in, and the rest gets away`);
  assert.equal(s.star, 0, 'at last it is gone');
  near(torn.LARGER, 70, 0.05, 'the page says how many times too large it is drawn');
});

test('a thing near the hole is seen where its bent light arrives', () => {
  const table = hole.lookBack(true);
  const fly = (aim: number) => {
    const solver = new hole.RaySolver();
    solver.reset({ aim }, 1);
    for (let i = 0; i < 3000 && !solver.read({} as hole.RayState).end; i++) solver.step();
    return solver.read({} as hole.RayState);
  };
  // Where light comes closest, it has gone a quarter turn and half of its bend. There it moves neither in nor out.
  for (const r of [1.8, 2, 3, 5, 8]) {
    const aim = r * Math.sqrt(r / (r - 1));
    const bend = r < 6 ? fly(aim).turned : 2 / aim + (15 * Math.PI) / 16 / aim ** 2;
    const [seen, out] = hole.seenAt(table, r, Math.PI / 2 + bend / 2);
    near(seen, aim, 0.01, `aim for a thing at ${r}`);
    assert.ok(Math.abs(out) < 0.06, `${r}: ${out}`);
  }
  // In front of the hole, light comes nearly straight.
  near(hole.seenAt(table, 10, 0.3)[0], 10 * Math.sin(0.3), 0.06, 'in front');
});

test('the light of a grain that circles loses as much energy as that of the gas on the same circle', () => {
  const r = 5;
  const speed = 1 / Math.sqrt(2 * r - 3);
  // A circle in the plane of y and z, with the eye at z. So the light and the grain turn about the same axis.
  for (const [way, aim] of [
    [1, 4],
    [-1, 4],
  ] as const) {
    const g = Float64Array.of(0, r, 0, 0, 0, way * speed);
    near(torn.keptFrom(g, 0, aim, 0.3), hole.kept(r, way * aim, 0.3), 1e-9, `turning ${way}`);
  }
});
