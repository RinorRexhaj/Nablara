import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ATOMS,
  type CloudParams,
  CloudSolver,
  type CloudState,
  FALLS,
  LampSolver,
  type LampState,
  LOOKS,
  meanDistance,
  radial,
  wavelength,
} from '../src/solvers/atoms.ts';
import {
  AFTER,
  ChainSolver,
  type ChainState,
  escapes,
  RodSolver,
  type RodState,
  rodsGive,
  SHARE,
} from '../src/solvers/chain.ts';

test('the electron is found as often as quantum mechanics says, and as far away', () => {
  for (const [level, shape] of [
    [1, 0],
    [2, 0],
    [2, 1],
    [3, 0],
    [3, 1],
    [3, 2],
  ] as const) {
    // The exact curve holds the electron exactly once, and gives the known mean.
    let [all, mean] = [0, 0];
    for (let r = 0.005; r < 60; r += 0.01) {
      const much = radial(level, shape, r) * r * r * 0.01;
      all += much;
      mean += r * much;
    }
    const p: CloudParams = { level, shape, slice: 0 };
    assert.ok(Math.abs(all - 1) < 1e-4, `${level} ${shape}: ${all}`);
    assert.ok(Math.abs(mean - meanDistance(p)) < 1e-3, `${level} ${shape}: ${mean}`);
    const solver = new CloudSolver();
    solver.reset(p, 3);
    while (solver.read({} as CloudState).found < LOOKS) solver.step();
    const { at } = solver.read({} as CloudState);
    let sum = 0;
    for (let i = 0; i < LOOKS; i++) sum += Math.hypot(at[i * 3] ?? 0, at[i * 3 + 1] ?? 0, at[i * 3 + 2] ?? 0) / LOOKS;
    assert.ok(Math.abs(sum / mean - 1) < 0.03, `${level} ${shape}: ${sum} instead of ${mean}`);
  }
});

test('hydrogen shines in its own colours, and only when the hits are hard enough', () => {
  for (const [from, nm] of [
    [3, 656.3],
    [4, 486.1],
    [5, 434.0],
  ] as const)
    assert.ok(Math.abs(wavelength(from, 2) - nm) < 0.4, `${wavelength(from, 2)}`);
  const run = (hit: number) => {
    const solver = new LampSolver();
    solver.reset({ hit }, 1);
    for (let i = 0; i < 12_000; i++) solver.step();
    assert.ok(Math.abs(solver.invariants().energy ?? 1) < 1e-6);
    return solver.read({} as LampState).count;
  };
  assert.equal(
    run(10.1).reduce((a, b) => a + b),
    0,
  );
  const [low, all] = [run(11), run(13.2)];
  assert.ok((low[0] ?? 0) > ATOMS && low.slice(1).every((n) => n === 0));
  // From level 3, falls to level 2 and to level 1 come in the known proportion.
  const [down, half] = [all[1] ?? 0, all[2] ?? 0];
  const share = 4.41 / (4.41 + 5.575);
  const spread = Math.sqrt((share * (1 - share)) / (down + half));
  assert.ok(Math.abs(half / (down + half) - share) < 4 * spread, `${half} of ${down + half}`);
  assert.equal(all.length, FALLS.length);
});

test('a ball loses as many neutrons as the exact formula says, and a large one makes more than it loses', () => {
  let out = 0;
  const tries = 60_000;
  let seed = 7;
  const next = () => {
    seed = (seed * 48271) % 2147483647;
    return seed / 2147483647;
  };
  for (let i = 0; i < tries; i++) {
    const r = 2 * Math.cbrt(next());
    const cos = 2 * next() - 1;
    const way = -r * cos + Math.sqrt(4 - r * r * (1 - cos * cos));
    if (-Math.log(next()) > way) out++;
  }
  assert.ok(Math.abs(out / tries - escapes(2)) < 0.008, `${out / tries} instead of ${escapes(2)}`);
  const run = (size: number, share: number) => {
    let runs = 0;
    for (let seed = 1; seed <= 10; seed++) {
      const solver = new ChainSolver();
      solver.reset({ size, catch: share, shoot: 0 }, seed);
      const s = {} as ChainState;
      for (let i = 0; i < 1500 && solver.read(s).now > 0 && !s.away; i++) solver.step();
      runs += s.away;
      assert.equal(s.born - s.gone, s.now);
    }
    return runs;
  };
  assert.equal(run(1, 0), 0);
  assert.ok(run(4, 0) >= 9);
  assert.equal(run(4, 0.6), 0);
});

test('a reactor: steady when the rods balance the heat, and as slow as the late neutrons', () => {
  const start = (out: number) => {
    const solver = new RodSolver();
    solver.reset({ out }, 1);
    return solver;
  };
  const s = {} as RodState;
  const steady = start(0.8);
  const before = steady.read(s).power;
  for (let i = 0; i < 20_000; i++) steady.step();
  assert.ok(Math.abs(steady.read(s).power / before - 1) < 1e-6, `${before} MW`);
  // All rods in: at once down to a small share, and then slowly, with the slowest neutrons: e times less in 80 s.
  steady.setParams({ out: 0 });
  for (let i = 0; i < 300; i++) steady.step();
  const drop = steady.read(s).power / before;
  assert.ok(drop < (SHARE / (SHARE - rodsGive(0))) * 1.05 && drop > 0.03, `${drop}`);
  for (let i = 0; i < 60_000; i++) steady.step();
  const late = steady.read(s).power;
  for (let i = 0; i < 1000; i++) steady.step();
  const rate = -Math.log(steady.read(s).power / late) / 10;
  assert.ok(Math.abs(rate - 0.0124) < 0.0004, `${rate}`);
  // Heat that is left, against the values of the standard ANS-5.1 for uranium-235 after a long run.
  const off = start(0.8);
  const power = off.read(s).power;
  off.setParams({ out: 0 });
  let time = 0;
  for (const [at, known] of [
    [10, 0.0475],
    [100, 0.031],
    [1000, 0.019],
  ] as const) {
    while (time < at) {
      off.step();
      time += 0.01;
    }
    const share = (off.read(s).heat - off.read(s).power) / power;
    assert.ok(Math.abs(share / known - 1) < 0.15, `${share} instead of ${known} after ${at} s`);
  }
  assert.ok(AFTER > 0.06 && AFTER < 0.07);
});
