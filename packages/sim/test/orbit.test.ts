import assert from 'node:assert/strict';
import test from 'node:test';
import { EARTH_GM, EARTH_RADIUS, OrbitSolver, type OrbitState, wayAhead } from '../src/solvers/orbit.ts';

const start = { height: 420e3, speed: 0, faster: 0, slower: 0 };
const state = () => ({}) as OrbitState;
const circle = (height: number) => Math.sqrt(EARTH_GM / (EARTH_RADIUS + height));

test('at the speed of a circle it comes round in Kepler’s time, at the same height', () => {
  const solver = new OrbitSolver({ floor: 0, push: 0 });
  solver.reset({ ...start, speed: circle(420e3) }, 1);
  const period = 2 * Math.PI * Math.sqrt((EARTH_RADIUS + 420e3) ** 3 / EARTH_GM);
  for (let t = 0; t < period; t += solver.dt) solver.step();
  const { turned, at } = solver.read(state());
  assert.ok(Math.abs(turned - 2 * Math.PI) < 0.006, `${turned}`);
  assert.ok(Math.abs(Math.hypot(...at) - EARTH_RADIUS - 420e3) < 200);
});

test('fired level, it lands where the ellipse of the exact answer meets the ground', () => {
  for (const speed of [2000, 5000, 7000]) {
    const solver = new OrbitSolver({ floor: 0, push: 0 });
    solver.reset({ ...start, speed }, 1);
    while (!solver.read(state()).down) solver.step();
    const top = EARTH_RADIUS + 420e3;
    const width = (top * speed) ** 2 / EARTH_GM;
    const stretch = 1 - width / top; // it starts at the highest point
    const angle = Math.acos((1 - width / EARTH_RADIUS) / stretch); // from the start to the ground
    assert.ok(
      Math.abs(solver.read(state()).turned - angle) < 0.006,
      `${speed}: ${solver.read(state()).turned} ${angle}`,
    );
  }
});

test('energy and spin hold for a hundred turns of a long ellipse', () => {
  const solver = new OrbitSolver({ floor: 0, push: 0 });
  solver.reset({ ...start, speed: 9500 }, 1);
  const before = solver.invariants();
  for (let i = 0; i < 300_000; i++) solver.step();
  const after = solver.invariants();
  for (const name of ['energy', 'spin'])
    assert.ok(Math.abs((after[name] as number) / (before[name] as number) - 1) < 1e-4, name);
});

test('it says how high the other side is, and that it never comes back above escape speed', () => {
  const solver = new OrbitSolver({ floor: 100e3, push: 40 });
  solver.reset({ ...start, speed: circle(420e3) }, 1);
  solver.setParams({ faster: 3 });
  const { high, low } = solver.read(state());
  let highest = 0;
  for (let i = 0; i < 1300; i++) {
    solver.step();
    highest = Math.max(highest, Math.hypot(...solver.read(state()).at) - EARTH_RADIUS);
  }
  assert.ok(Math.abs(high - highest) < 1000, `${high} ${highest}`);
  assert.ok(Math.abs(low - 420e3) < 1);
  solver.reset({ ...start, speed: Math.SQRT2 * circle(420e3) + 1 }, 1);
  assert.equal(solver.read(state()).high, -1);
});

test('the way ahead is the way that it then flies, whatever the engine did before', () => {
  for (const [faster, slower, wait] of [
    [0, 0, 0],
    [1, 0, 0],
    [4, 0, 300],
    [0, 2, 700],
    [0, 8, 200],
    [170, 0, 100],
  ] as const) {
    const words = `${faster} pushes and ${slower} brakes after ${wait} steps`;
    const solver = new OrbitSolver({ floor: 100e3, push: 20 });
    solver.reset({ ...start, speed: circle(420e3) }, 1);
    solver.setParams({ faster: 1 });
    for (let i = 0; i < wait; i++) solver.step();
    solver.setParams({ faster: 1 + faster, slower });
    const now = structuredClone(solver.read(state()));
    const way = wayAhead(now, 100e3, 2000);
    const { points } = way;
    assert.ok(Math.hypot((points[0] ?? 0) - (now.at[0] ?? 0), (points[1] ?? 0) - (now.at[1] ?? 0)) < 1, words);
    // Fly it, and look how far each place is from the nearest point of the way.
    let [i, furthest, lowest] = [0, 0, Number.POSITIVE_INFINITY];
    for (let step = 0; step < 1000 && !solver.read(state()).down; step++) {
      solver.step();
      const { at } = solver.read(state());
      const off = (k: number) =>
        Math.hypot((points[2 * k] ?? 1e12) - (at[0] ?? 0), (points[2 * k + 1] ?? 1e12) - (at[1] ?? 0));
      while (off(i + 1) < off(i)) i++;
      furthest = Math.max(furthest, off(i));
      lowest = Math.min(lowest, Math.hypot(...at) - EARTH_RADIUS);
    }
    const spacing = Math.hypot((points[2] ?? 0) - (points[0] ?? 0), (points[3] ?? 0) - (points[1] ?? 0));
    if (faster < 100) assert.ok(furthest < spacing + 4000, `${words}: ${furthest} m off`);
    assert.equal(way.lands, solver.read(state()).down === 1, words);
    assert.equal(way.round, !way.lands && faster < 100, words);
    if (way.lands) assert.equal(way.lowest, null, words);
    else if (way.round) assert.ok(Math.abs(Math.hypot(...(way.lowest ?? [])) - EARTH_RADIUS - now.low) < 1, words);
    if (faster > 100) assert.equal(way.highest, null, words);
    else if (way.highest) assert.ok(Math.abs(Math.hypot(...way.highest) - EARTH_RADIUS - now.high) < 1, words);
  }
});

test('a circle has no lowest point, and one push lifts the other side by 70 km', () => {
  const solver = new OrbitSolver({ floor: 100e3, push: 20 });
  solver.reset({ ...start, speed: circle(420e3) }, 1);
  const still = wayAhead(solver.read(state()), 100e3);
  assert.deepEqual([still.lowest, still.highest, still.round], [null, null, true]);
  solver.setParams({ faster: 1 });
  const { lowest, highest } = wayAhead(solver.read(state()), 100e3);
  const height = (at: number[] | null) => (Math.hypot(...(at ?? [])) - EARTH_RADIUS) / 1000;
  assert.ok(Math.abs(height(lowest) - 420) < 0.1, `${height(lowest)}`);
  assert.ok(Math.abs(height(highest) - 491) < 1, `${height(highest)}`);
});
