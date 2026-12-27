import assert from 'node:assert/strict';
import test from 'node:test';
import { BendSolver, type BendState, CAT_STOUT, CatSolver, type CatState, swingBack } from '../src/solvers/cat.ts';

const settle = (solver: BendSolver, params: Partial<{ bend: number; roll: number }>) => {
  solver.setParams(params);
  for (let i = 0; i < 240 * 6; i++) solver.step();
  return solver.read({} as BendState);
};

/** The spin of the two halves about the line through them, added up from their parts. It has to be zero. */
test('the whole spin is zero at every bend', () => {
  for (const bend of [0.3, 1, 2]) {
    const [cos, sin] = [Math.cos(bend / 2), Math.sin(bend / 2)];
    const swing = -swingBack(bend, 3); // while the halves roll at 1
    const alongAxis = 1 + swing * cos; // each half turns about its own axis this fast
    const across = swing * sin; // and end over end this fast
    const spin = 2 * (alongAxis * cos + 3 * across * sin);
    assert.ok(Math.abs(spin) < 1e-12, `${spin}`);
  }
});

test('a straight body cannot turn over, and a bent one can', () => {
  const solver = new BendSolver(3);
  solver.reset({ bend: 0, roll: 0 }, 1);
  assert.ok(Math.abs(settle(solver, { roll: 6 }).turned) < 1e-9);
  solver.reset({ bend: 0, roll: 0 }, 1);
  settle(solver, { bend: 1.6 });
  settle(solver, { roll: 2 * Math.PI });
  const { turned } = settle(solver, { bend: 0 });
  assert.ok(Math.abs(turned - 2 * Math.PI * (1 - swingBack(1.6, 3))) < 1e-6);
  assert.ok(turned > 2);
});

test('a cat falls as everything falls, and turns over on the way', () => {
  const solver = new CatSolver();
  solver.reset({ height: 1.2, bend: 1.4, speed: 20 }, 1);
  let steps = 0;
  let state = solver.read({} as CatState);
  while (state.stage < 2) {
    solver.step();
    steps++;
    state = solver.read(state);
  }
  assert.ok(Math.abs(steps * solver.dt - Math.sqrt(2.4 / 9.81)) < 1e-3);
  assert.ok(Math.abs(state.turned - Math.PI) < 0.05, `${state.turned}`);
  assert.ok(state.bend < 1e-9, `${state.bend}`);
  assert.ok(swingBack(1.4, CAT_STOUT) < 0.75);
});
