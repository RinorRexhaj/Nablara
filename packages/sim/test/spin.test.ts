import assert from 'node:assert/strict';
import test from 'node:test';
import { SpinSolver, type SpinState } from '../src/solvers/spin.ts';

test('half as hard to turn means twice as fast, and the energy comes from the arms', () => {
  const solver = new SpinSolver({ core: 1, near: [0, 0], far: [1, 1], time: 0.5 }); // points, so the sums are easy
  solver.reset({ reach: 1, mass: 2, spin: 3 }, 1);
  assert.equal(solver.inertia(1), 5);
  const before = solver.invariants().turning as number;
  solver.setParams({ reach: 0 });
  for (let i = 0; i < 300; i++) solver.step();
  const { spin, work } = solver.read({} as SpinState);
  assert.ok(Math.abs(spin - 15) < 1e-9);
  assert.ok(Math.abs((solver.invariants().turning as number) / before - 1) < 1e-12);
  const gained = (1 * 15 ** 2 - 5 * 3 ** 2) / 2;
  assert.ok(Math.abs(work / gained - 1) < 0.002, `${work} instead of ${gained}`);
});
