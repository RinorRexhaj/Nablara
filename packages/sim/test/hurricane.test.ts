import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as storm from '../src/solvers/hurricane.ts';

const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got - want) <= Math.abs(want) * share, `${what}: ${got} instead of ${want}`);
const NONE: storm.Low = { deep: 0, wide: 1 };

test('without any pull, wind goes in circles with radius v/f, once in 2π/f', () => {
  const f = storm.turningAt(30);
  // At 30° north, one such circle takes a whole day (as Earth turns against the stars).
  near((2 * Math.PI) / f / 3600, 23.93, 1e-3, 'hours');
  const air = new Float64Array([0, 0, 10, 0]);
  const steps = 4000;
  const dt = (2 * Math.PI) / f / steps;
  let widest = 0;
  for (let i = 0; i < steps; i++) {
    storm.blow(air, 0, NONE, f, 0, dt);
    widest = Math.max(widest, Math.hypot(air[0] ?? 0, air[1] ?? 0));
  }
  near(widest, (2 * 10) / f, 1e-3, 'width of the circle');
  assert.ok(Math.hypot(air[0] ?? 0, air[1] ?? 0) < 1e-3 * widest, 'back at the start');
});

test('air that is drawn into a low keeps its energy and its spin, counted with the turning of the ground', () => {
  const f = storm.turningAt(20);
  const low = { deep: 2000, wide: 80e3 };
  const air = new Float64Array([300e3, 0, 0, 0]);
  const [x, y, u, v] = [0, 1, 2, 3].map((k) => () => air[k] ?? 0) as [
    () => number,
    () => number,
    () => number,
    () => number,
  ];
  const energy = () => (u() ** 2 + v() ** 2) / 2 + storm.energyAt(low, Math.hypot(x(), y()));
  const spin = () => x() * v() - y() * u() + (f * (x() ** 2 + y() ** 2)) / 2;
  const [e, m] = [energy(), spin()];
  let closest = Number.POSITIVE_INFINITY;
  for (let i = 0; i < 3000; i++) {
    storm.blow(air, 0, low, f, 0, 30);
    closest = Math.min(closest, Math.hypot(x(), y()));
    near(energy(), e, 2e-3, 'energy');
    near(spin(), m, 2e-3, 'spin');
  }
  // It can't get to the middle: all its spin would have to fit there.
  assert.ok(closest > 20e3, `${closest}`);
});

test('a circling wind stays on its circle', () => {
  const f = storm.turningAt(25);
  const low = { deep: 5000, wide: 50e3 };
  const air = new Float64Array([90e3, 0, 0, storm.circling(low, 90e3, f)]);
  for (let i = 0; i < 2000; i++) {
    storm.blow(air, 0, low, f, 0, 20);
    near(Math.hypot(air[0] ?? 0, air[1] ?? 0), 90e3, 2e-3, 'radius');
  }
});

test('air over a warm sea holds as much water vapour as the tables say', () => {
  // Grams in a kilogram at the pressure at sea level, over salt water.
  near(storm.vapour(20) * 1000, 14.3, 0.02, '20 °C');
  near(storm.vapour(30) * 1000, 26.5, 0.03, '30 °C');
});

test('a low is filled within a day at the equator, and lasts at 20°', () => {
  const left = (latitude: number, turning = 1) => {
    const solver = new storm.LowSolver();
    solver.reset({ latitude, turning }, 1);
    for (let i = 0; i < 24 * 60; i++) solver.step();
    return solver.read({} as storm.Storm);
  };
  assert.equal(left(0).deep, 0);
  assert.equal(left(20, 0).deep, 0);
  assert.ok(left(20).deep > 0.5 * storm.LowSolver.START);
  near(left(-20).wind, -left(20).wind, 1e-9, 'the south is the mirror image of the north');
});

test('hurricanes grow over a warm sea, but not at the equator and not over cool water', () => {
  const HURRICANE = 119 / 3.6;
  const peak = (latitude: number, sea: number) => {
    const solver = new storm.SeaSolver();
    solver.reset({ latitude, sea, land: 0 }, 1);
    for (let i = 0; i < 6 * 720; i++) solver.step();
    return solver.read({} as storm.Storm).peak;
  };
  assert.ok(peak(15, 28) > HURRICANE);
  assert.ok(peak(2, 28) < HURRICANE * 0.6);
  assert.ok(peak(15, 25) < HURRICANE);
});
