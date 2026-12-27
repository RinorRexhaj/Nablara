import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AntennaSolver,
  type AntennaState,
  ENOUGH,
  type HomeParams,
  HomeSolver,
  type HomeState,
  OVEN_LENGTH,
  OvenSolver,
  type OvenState,
  sentTo,
  signalAt,
  swingAt,
  waveAndEcho,
} from '../src/solvers/radio.ts';
import {
  findPlace,
  MASTS,
  MastSolver,
  type MastState,
  meet,
  PHONE,
  RING,
  ROUND,
  SatSolver,
  type SatState,
  satellite,
  YOU,
} from '../src/solvers/satnav.ts';

test('a wave and its whole echo stand still at every half wavelength from the wall', () => {
  const p = { back: 1, wave: OVEN_LENGTH };
  for (let n = 0; n < 5; n++)
    for (const phase of [0, 1, 2.5]) {
      const [there, back] = waveAndEcho((n * OVEN_LENGTH) / 2, p, phase);
      assert.ok(Math.abs(there + back) < 1e-9);
    }
  assert.ok(Math.abs(OVEN_LENGTH / 2 - 0.0612) < 1e-4);
  // The swing is the largest value over a whole turn.
  for (const far of [0.01, 0.033, 0.05]) {
    const half = { back: 0.6, wave: OVEN_LENGTH };
    let most = 0;
    for (let i = 0; i < 2000; i++) {
      const [a, b] = waveAndEcho(far, half, (i * Math.PI) / 1000);
      most = Math.max(most, a + b);
    }
    assert.ok(Math.abs(most - swingAt(far, half)) < 1e-4);
  }
});

test('an oven: all power ends up as heat in the food, and turning it evens the heat out', () => {
  const run = (turning: number, seconds: number, power = 800) => {
    const solver = new OvenSolver();
    solver.reset({ turning, power }, 1);
    for (let i = 0; i < seconds * 4; i++) solver.step();
    return { solver, s: solver.read({} as OvenState) };
  };
  const { solver } = run(0, 20);
  assert.ok(Math.abs(solver.stored() / (800 * 20) - 1) < 1e-9);
  const [still, turned] = [run(0, 150).s, run(1, 150).s];
  assert.ok(still.coldest < 30 && still.hottest > 95, `still: ${still.coldest} to ${still.hottest}`);
  assert.ok(turned.coldest > still.coldest + 12, `turned: ${turned.coldest} to ${turned.hottest}`);
});

test('an antenna sends two thirds of its best strength on average, and four times as much gets to half the distance', () => {
  let sum = 0;
  for (let i = 0; i < 2000; i++) sum += sentTo(-1 + (i + 0.5) / 1000) / 2000;
  assert.ok(Math.abs(sum - 2 / 3) < 1e-6);
  const gets = (lean: number, away: number) => {
    const solver = new AntennaSolver();
    solver.reset({ lean, away }, 1);
    return solver.read({} as AntennaState).gets;
  };
  assert.ok(Math.abs(gets(0.4, 2) / gets(0.4, 4) - 4) < 1e-9);
  assert.ok(gets(Math.PI / 2, 2) < 1e-12);
});

test('Wi-Fi: six decibels less at twice the distance, and each wall on the way takes its share', () => {
  const p: HomeParams = { x: -5, z: 2.5, walls: 2 };
  const [near, far] = [signalAt(-5, 4.4, p), signalAt(-1, 2.5, p)];
  assert.ok(Math.abs(near - far - 20 * Math.log10(Math.hypot(4, 0.6) / Math.hypot(1.9, 0.6))) < 1e-9);
  // Through one wall into the kitchen.
  const through = signalAt(3, 3.5, { ...p, walls: 0 }) - signalAt(3, 3.5, p);
  assert.ok(Math.abs(through - 12) < 1e-9, `${through}`);
  const read = (at: HomeParams) => {
    const solver = new HomeSolver();
    solver.reset(at, 1);
    return solver.read({} as HomeState);
  };
  assert.ok(Math.min(...read({ x: -5.5, z: 4, walls: 2 }).rooms) < 0.7);
  assert.ok(read({ x: -5.5, z: 4, walls: 0 }).weakest > ENOUGH);
});

test('three circles meet where you are, unless the clock is wrong', () => {
  const solver = new MastSolver();
  solver.reset({ masts: 3, clock: 0 }, 1);
  assert.equal(solver.read({} as MastState).places, 1);
  const { far } = solver.read({} as MastState);
  const crossing = meet(MASTS[0], far[0] ?? 0, MASTS[1], far[1] ?? 0);
  assert.ok(crossing.some(([x, y]) => Math.hypot(x - YOU[0], y - YOU[1]) < 1e-9));
  solver.setParams({ clock: 4e-6 });
  assert.ok(solver.read({} as MastState).misses > 0.5);
});

test('satellites go round twice a day, and four of them give both the place and the clock', () => {
  assert.ok(Math.abs(ROUND / 3600 - 11.967) < 0.01, `${ROUND / 3600} h`);
  for (const n of [0, 9, 23]) assert.ok(Math.abs(Math.hypot(...satellite(n, 12345)) - RING) < 1e-6);
  const points = [1, 6, 12, 17].map((n) => satellite(n, 0));
  const far = points.map((at) => Math.hypot(at[0] - PHONE[0], at[1] - PHONE[1], at[2] - PHONE[2]) + 30);
  const { at, clock } = findPlace(points, far, true, [0, 0, 0]);
  assert.ok(Math.hypot(at[0] - PHONE[0], at[1] - PHONE[1], at[2] - PHONE[2]) < 1e-6);
  assert.ok(Math.abs(clock - 30) < 1e-6);
  const run = (use: number, ahead: number) => {
    const solver = new SatSolver();
    solver.reset({ use, clock: ahead }, 1);
    let [most, sum] = [0, 0];
    for (let i = 0; i < 1000; i++) {
      for (let k = 0; k < 20; k++) solver.step();
      const { off } = solver.read({} as SatState);
      most = Math.max(most, off);
      sum += off / 1000;
    }
    return { most: most * 1000, mean: sum * 1000 };
  };
  const [four, eight, wrong, right] = [run(4, 5e-5), run(8, 5e-5), run(3, 5e-5), run(3, 0)];
  console.log(four, eight, wrong, right);
  assert.ok(eight.mean < 12 && eight.mean < four.mean && right.mean < 30);
  assert.ok(wrong.mean > 10_000);
});
