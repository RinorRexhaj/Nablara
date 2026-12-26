import assert from 'node:assert/strict';
import test from 'node:test';
import {
  ABOUT_AXLE,
  GyroSolver,
  type GyroState,
  STATION,
  StationSolver,
  type StationState,
  WHEEL,
} from '../src/solvers/gyro.ts';

test('a level wheel goes round at weight × lever over its spin, and stays up', () => {
  for (const [spin, load] of [
    [80, 0],
    [60, 1],
  ] as const) {
    const solver = new GyroSolver();
    solver.reset({ spin, load }, 1);
    for (let i = 0; i < 2000 * 12; i++) solver.step();
    const { round, axle, fell } = solver.read({} as GyroState);
    const rate = ((WHEEL.mass * WHEEL.axle + load * 2 * WHEEL.axle) * 9.81) / (ABOUT_AXLE * spin);
    assert.equal(fell, 0);
    assert.ok(Math.abs(-round / (rate * 12) - 1) < 0.02, `${round} instead of ${rate * 12}`);
    assert.ok((axle[1] ?? 0) > -0.15);
  }
});

test('energy, the wheel’s own spin and the upright spin all hold', () => {
  const solver = new GyroSolver();
  solver.reset({ spin: 30, load: 0.5 }, 1);
  const before = solver.invariants();
  for (let i = 0; i < 2000 * 20; i++) solver.step();
  const after = solver.invariants();
  assert.ok(Math.abs((after.energy as number) / (before.energy as number) - 1) < 1e-5);
  assert.ok(Math.abs((after.own as number) / (before.own as number) - 1) < 1e-9);
  assert.ok(Math.abs(after.upright as number) < 1e-9);
});

test('without spin it falls', () => {
  const solver = new GyroSolver();
  solver.reset({ spin: 0, load: 0 }, 1);
  for (let i = 0; i < 2000; i++) solver.step();
  assert.equal(solver.read({} as GyroState).fell, 1);
});

test('the station turns against its wheels, and stops when they stand up again', () => {
  const solver = new StationSolver();
  solver.reset({ tilt: 0 }, 1);
  solver.setParams({ tilt: 1 });
  for (let i = 0; i < 5000; i++) solver.step();
  const { turning } = solver.read({} as StationState);
  assert.ok(Math.abs(turning - (4 * 4760 * Math.sin(1)) / STATION.inertia) < 1e-12);
  solver.setParams({ tilt: 0 });
  for (let i = 0; i < 2000; i++) solver.step();
  const { turning: after, turned } = solver.read({} as StationState);
  assert.equal(after, 0);
  assert.ok(turned > 0.5);
  assert.ok(Math.abs(solver.invariants().spin as number) < 1e-6);
});
