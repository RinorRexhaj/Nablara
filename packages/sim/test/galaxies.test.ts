import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as sky from '../src/solvers/galaxies.ts';

const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got - want) <= Math.abs(want) * share, `${what}: ${got} instead of ${want}`);
const still = {
  way: [500, 0, 0],
  going: [0, 0, 0],
  axes: [
    [0, 0, 1],
    [0, 0, 1],
  ],
  brakes: false,
} as const;
const point = (mass: number): sky.Galaxy => ({ middle: mass, core: 0, halo: 0, wide: 0, disc: 10 });
const dice = { next: () => 0.5, normal: () => 0 } as never;

test('without halos, two galaxies go around each other as two points do', () => {
  const all = 2e11;
  const r = 60;
  const speed = Math.sqrt((sky.G * all) / r);
  const m: sky.Meeting = { ...still, first: point(1e11), second: point(1e11), way: [r, 0, 0], going: [0, speed, 0] };
  const s = sky.meet(m, dice);
  const round = (2 * Math.PI * r) / speed;
  for (let i = 0; i < 2000; i++) sky.moveOn(m, s, round / 2000);
  near((s.cores[6] ?? 0) - (s.cores[0] ?? 0), r, 1e-4, 'back after one round');
  assert.ok(Math.abs((s.cores[7] ?? 0) - (s.cores[1] ?? 0)) < 0.05, 'back after one round');
});

test('two galaxies pass at exactly the chosen distance, and keep their energy', () => {
  for (const spin of [1, -1]) {
    const solver = new sky.PassingSolver();
    solver.reset({ near: 20, mass: 0.6, spin }, 2);
    // They come with no speed to spare, so the sum of both energies is zero.
    const scale = (sky.G * 1e11 * 6e10) / 20;
    for (let i = 0; i < 700; i++) solver.step();
    assert.ok(Math.abs(solver.invariants().energy ?? 1) < 1e-6 * scale, 'energy');
    near(solver.read({} as sky.Pair).near, 20, 1e-3, 'closest');
  }
});

test('a galaxy pulls arms of stars out of a disc that turns with the pass, and hardly any if it turns against it', () => {
  const pulled = (spin: number) => {
    const solver = new sky.PassingSolver();
    solver.reset({ near: 18, mass: 1, spin }, 3);
    for (let i = 0; i < 500; i++) solver.step();
    return solver.read({} as sky.Pair).pulled;
  };
  const [along, against] = [pulled(1), pulled(-1)];
  assert.ok(along > 0.1 && against < 0.03, `${along} and ${against}`);
});

test('stars circle our galaxy at the measured speed, and stay on their circles', () => {
  // About 230 km/s at the Sun's place.
  near(sky.circling(sky.OURS, 8.2) / sky.KM_S, 230, 0.03, 'speed at the Sun');
  const m: sky.Meeting = { ...still, first: sky.OURS, second: { ...point(0), core: 1 } };
  const s = sky.meet(m, dice);
  const off = () => Math.hypot(...[0, 1, 2].map((k) => (s.stars[k] ?? 0) - (s.cores[k] ?? 0)));
  const r = off();
  for (let i = 0; i < 1000; i++) sky.moveOn(m, s, 0.004);
  near(off(), r, 0.01, 'radius after four billion years');
});

test('our galaxy and Andromeda merge in about the time that astronomers found', () => {
  const solver = new sky.NeighboursSolver();
  const run = (side: number, until: number) => {
    solver.reset({ side }, 1);
    let first = 0;
    for (let i = 0; i < until / 0.004; i++) {
      solver.step();
      const s = solver.read({} as sky.Pair);
      if (!first && s.apart > s.near * 1.001) first = s.time;
      if (sky.NeighboursSolver.merged(s)) return { first, merged: s.time };
    }
    return { first, merged: 0 };
  };
  // With 17 km/s sideways, a study from 2012 found the first pass after 3.9 and one galaxy after 5.9 billion years.
  const slow = run(17, 7);
  near(slow.first, 3.9, 0.08, 'first pass');
  assert.ok(slow.merged > 3.9 && slow.merged < 6.5, `merged after ${slow.merged}`);
  // With 100 km/s, they stay apart for ten.
  assert.equal(run(100, 10).merged, 0);
});

test('straight at each other, they swing through each other in smaller and smaller swings, and never stop at once', () => {
  const solver = new sky.NeighboursSolver();
  solver.reset({ side: 0 }, 1);
  let s = solver.read({} as sky.Pair);
  let [last, before] = [s.apart, s.apart];
  let reach = Number.POSITIVE_INFINITY;
  const swings: number[] = [];
  while (s.time < 8) {
    solver.step();
    s = solver.read(s);
    if (last > before && last > s.apart) swings.push(last);
    [before, last] = [last, s.apart];
    // What the camera goes by: brakes only take energy, so it never grows. A step is finite, which allows for a little.
    const now = sky.NeighboursSolver.reach(s);
    if (s.time > 3.8) assert.ok(now < reach * 1.05 + 0.5, `from ${reach} to ${now} after ${s.time}`);
    reach = now;
  }
  assert.ok((swings[0] ?? 0) > 40 && (swings[0] ?? 0) < 100, `the first swing leads to ${swings[0]} kpc`);
  assert.ok((swings[1] ?? 0) > 5, `the second one to ${swings[1]} kpc`);
  for (let i = 1; i < 6; i++) assert.ok((swings[i] ?? 0) < (swings[i - 1] ?? 0), `swing ${i}: ${swings}`);
  assert.ok(s.apart < 4, 'in the end they are one');
});

test('the way ahead is exactly the way that both galaxies then fly', () => {
  for (const side of [0, 20, 57, 150]) {
    const solver = new sky.NeighboursSolver();
    solver.reset({ side }, 1);
    const { ways, every, pass } = sky.NeighboursSolver.ahead({ side }, solver.read({} as sky.Pair), 12.5, 3);
    near(every, 0.012, 1e-9, 'time between two places');
    let closest = [Number.POSITIVE_INFINITY, 0];
    let turned = false;
    for (let i = 1; i < ways[0].length / 3; i++) {
      for (let k = 0; k < 3; k++) solver.step();
      const { cores, apart } = solver.read({} as sky.Pair);
      for (const n of [0, 1])
        for (const k of [0, 1, 2])
          assert.equal(ways[n as 0 | 1][3 * i + k], cores[6 * n + k], `${side} km/s, place ${i}`);
      if (apart > (closest[0] ?? 0)) turned = true;
      if (!turned) closest = [apart, i];
    }
    // Straight at each other, they are one before they come apart again.
    assert.equal(pass, turned ? closest[1] : -1, `first pass with ${side} km/s`);
    // It ends when they are one galaxy, or when the lab does.
    const { time, cores, apart } = solver.read({} as sky.Pair);
    assert.ok(sky.NeighboursSolver.merged({ time, cores, apart }) || time > 12.48, `${side}: ${time}`);
  }
});

test('the stars start in two arms that trail behind, as many on each side', () => {
  const solver = new sky.NeighboursSolver();
  solver.reset({ side: 57 }, 3);
  const s = solver.read({} as sky.Pair);
  for (const [n, galaxy] of [sky.OURS, sky.ANDROMEDA].entries()) {
    const { a, b } = sky.discOf(sky.AXES[n] ?? []);
    let [inside, sum, one] = [0, 0, 0];
    for (let i = 0; i < sky.STARS; i++) {
      const at = (n * sky.STARS + i) * 6;
      const off = [0, 1, 2].map((k) => (s.stars[at + k] ?? 0) - (s.cores[n * 6 + k] ?? 0));
      const along = (way: readonly number[]) => off.reduce((all, v, k) => all + v * (way[k] ?? 0), 0);
      const from = Math.atan2(along(b), along(a)) - sky.armOf(Math.hypot(...off) / galaxy.disc);
      sum += Math.cos(2 * from);
      if (Math.cos(2 * from) > 0) inside++;
      if (Math.cos(from) > 0) one++;
    }
    // Spread evenly, half of them would lie there, and the sum would be zero.
    assert.ok(inside > 0.75 * sky.STARS && sum > 0.5 * sky.STARS, `galaxy ${n}: ${inside} in the arms`);
    assert.ok(Math.abs(one - sky.STARS / 2) < 0.08 * sky.STARS, `galaxy ${n}: ${one} on one side`);
  }
  // The angle grows the way the stars go, and the arm falls behind farther out.
  assert.ok(sky.armOf(1) < sky.armOf(0.5));
});
