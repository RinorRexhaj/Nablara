import assert from 'node:assert/strict';
import test from 'node:test';
import * as sling from '../src/solvers/slingshot.ts';
import * as three from '../src/solvers/three-bodies.ts';
import * as transit from '../src/solvers/transit.ts';

const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got - want) <= Math.abs(want) * share, `${what}: ${got} instead of ${want}`);
const { radius } = sling.JUPITER;

type Three = [number, number, number];

function pass(aim: number, planet: number) {
  const solver = new sling.PassSolver();
  solver.reset({ aim: aim * radius, planet, ride: 0 }, 1);
  const first = solver.read({} as sling.PassState);
  const energy = solver.invariants().energy ?? 0;
  for (let i = 0; i < 1000 && !solver.read({} as sling.PassState).past; i++) solver.step();
  near(solver.invariants().energy ?? 0, energy, 1e-4, 'energy');
  const last = solver.read({} as sling.PassState);
  assert.equal(last.past, 1);
  return [first, last] as const;
}

test('a planet at rest only bends the way, by the exact angle, and a moving one changes the speed', () => {
  const [a, b] = pass(9, 0);
  near(b.speed, a.speed, 5e-3, 'speed');
  const far = (s: sling.PassState) => sling.leave([...s.at, 0] as Three, [...s.going, 0] as Three);
  const [free, after] = [far(a), far(b)];
  near(Math.acos(free[1] / 1e4), sling.bend(1e4, sling.closest(1e4, 9 * radius)), 1e-9, 'bend');
  // The run ends on the way that was worked out at its start.
  assert.ok(Math.hypot(after[0] - free[0], after[1] - free[1]) < 10, `end of the run: ${after}, not ${free}`);
  const [, behind] = pass(10, 13_000);
  const [, front] = pass(-20, 13_000);
  assert.ok(behind.speed > 1.8 * behind.first, `behind: ${behind.speed} after ${behind.first}`);
  assert.ok(front.speed < 0.7 * front.first, `in front: ${front.speed} after ${front.first}`);
  // From the planet, it leaves as fast as it came.
  near(behind.close, pass(10, 13_000)[0].close, 0.01, 'as seen from the planet');
});

test('the real aim sends the probe over the poles of the Sun', () => {
  const solver = new sling.PolesSolver();
  solver.reset({ north: 7.7 * radius, ahead: 9.95 * radius }, 1);
  for (let i = 0; i < 1000 && !solver.read({} as sling.PolesState).past; i++) solver.step();
  const s = solver.read({} as sling.PolesState);
  assert.equal(s.past, 1);
  // In truth: 451,000 km from Jupiter's middle, a lean of 80 degrees, and 1.34 times Earth's distance from the Sun.
  near(s.near, 4.51e8, 0.02, 'closest');
  near((s.lean * 180) / Math.PI, 80, 0.02, 'lean');
  near(s.sun / 1.495979e11, 1.34, 0.08, 'nearest to the Sun');
  near(sling.PolesSolver.way(s.at, s.going).lean, s.lean, 1e-3, 'lean at the end of the run');
});

test('a way around the Sun follows from one place and one speed', () => {
  const far = 1.5e11;
  const round = sling.wayAround([far, 0, 0], [0, Math.sqrt(sling.SUN_GM / far), 1e-6]);
  near(round.near, far, 1e-6, 'round');
  const fast = sling.wayAround([far, 0, 0], [0, 0, Math.sqrt((1.5 * sling.SUN_GM) / far)]);
  near(fast.lean, Math.PI / 2, 1e-9, 'lean');
  near(fast.stretch, 0.5, 1e-9, 'stretch');
  near(fast.far, 3 * far, 1e-9, 'farthest');
});

test('three bodies follow the eight for ever', () => {
  const w = three.waysBetween(three.STARTS[0]?.bodies ?? []);
  const first = w.slice();
  // One round takes 6.32591398.
  for (let i = 0; i < 100; i++) three.move(w, [1, 1, 1], 6.32591398 / 100);
  for (let i = 0; i < 12; i++)
    assert.ok(Math.abs((w[i] ?? 0) - (first[i] ?? 0)) < 1e-6, `number ${i}: ${w[i]}, not ${first[i]}`);
});

test('the famous start with sides 3, 4 and 5 ends as it should: the lightest body is thrown out', () => {
  const run = (part: number) => {
    const w = three.waysBetween(three.STARTS[2]?.bodies ?? []);
    const energy = three.energyOf(w, [3, 4, 5]);
    near(energy, -(12 / 5 + 15 / 4 + 20 / 3), 1e-12, 'energy at the start');
    for (let i = 0; i < 70 * 120; i++) three.move(w, [3, 4, 5], 1 / 120, part);
    // Two of them pass within 0.0004 of each other on the way.
    near(three.energyOf(w, [3, 4, 5]), energy, 1e-9, 'energy');
    const at = new Float64Array(6);
    three.places(w, [3, 4, 5], at);
    return at;
  };
  const [rough, fine] = [run(0.15), run(0.1)];
  assert.ok((fine[0] ?? 0) > 1 && (fine[1] ?? 0) > 5, `body 1 at ${fine[0]}, ${fine[1]}`);
  for (let i = 0; i < 6; i++)
    assert.ok(Math.abs((rough[i] ?? 0) - (fine[i] ?? 0)) < 0.05, `${i}: ${rough[i]} and ${fine[i]}`);
});

test('the triangle turns at the exact speed', () => {
  const w = three.waysBetween(three.STARTS[1]?.bodies ?? []);
  const first = w.slice();
  const round = 2 * Math.PI * 3 ** 0.25;
  for (let i = 0; i < 100; i++) three.move(w, [1, 1, 1], round / 100);
  for (let i = 0; i < 12; i++) assert.ok(Math.abs((w[i] ?? 0) - (first[i] ?? 0)) < 1e-9, `number ${i}`);
});

test('Jacobi’s number of an asteroid stays the same, and the groups last only below the limit', () => {
  const solver = new three.TrojanSolver();
  solver.reset({ heavy: 1, still: 0 }, 3);
  const before = [40, 60, 100, 200].map((i) => solver.jacobi(i));
  for (let i = 0; i < 2400; i++) solver.step();
  for (const [n, i] of [40, 60, 100, 200].entries()) near(solver.jacobi(i), before[n] ?? 0, 2e-5, `asteroid ${i}`);
  // Jupiter would have to be 42 times as heavy.
  near(three.LIMIT / (1 - three.LIMIT) / three.SHARE, 41.96, 1e-3, 'limit');
});

test('a planet hides the share of the light that its disc covers', () => {
  const solver = new transit.TransitSolver();
  solver.reset({ size: 6.9911e7, far: 0.05 * transit.AU, lean: 0 }, 1);
  for (let i = 0; i < 6 * 480; i++) solver.step();
  const s = solver.read({} as transit.TransitState);
  near(1 - s.least, (6.9911e7 / 6.957e8) ** 2, 1e-9, 'depth');
  near(transit.yearAt(transit.AU), 365.25, 1e-3, 'a year at Earth’s distance');
  near(transit.farFrom(1.510826), 20.8, 0.01, 'the innermost of the seven');
});

test('the light of the red star dips once in each planet’s round, for as long as it needs to pass', () => {
  const [b] = transit.SEVEN;
  let hidden = 0;
  const n = 40_000;
  for (let i = 0; i < n; i++) hidden += transit.redLight(b.late - 0.05 + (0.1 * i) / n) < 1 ? 1 : 0;
  near((hidden / n) * 0.1, transit.dipOf(b.days, b.size), 0.01, 'days');
  assert.equal(transit.planetAt(1.51), 0);
  assert.equal(transit.planetAt(1.53), -1);
});
