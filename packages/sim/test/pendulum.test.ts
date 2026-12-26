import assert from 'node:assert/strict';
import test from 'node:test';
import { EARTH_TURN, PendulumSolver, type PendulumState } from '../src/solvers/pendulum.ts';

type Turn = { turn: number };
const turn = (p: Turn) => p.turn;
const read = (solver: PendulumSolver<Turn>) => solver.read({} as PendulumState);
const HALL = { turn, length: 67, start: 3, pegs: 36, table: false, dt: 0.1 };

test('in a hall the line turns by a day over the sine of the latitude, the other way than Earth', () => {
  for (const latitude of [90, 48.85, 10, -30]) {
    const solver = new PendulumSolver(HALL);
    const rate = EARTH_TURN * Math.sin((latitude * Math.PI) / 180);
    solver.reset({ turn: rate }, 1);
    for (let t = 0; t < 3600 * 6; t += solver.dt) solver.step();
    assert.ok(Math.abs(read(solver).line / (-rate * 3600 * 6) - 1) < 0.002, `${latitude}: ${read(solver).line}`);
  }
});

test('on a turntable, someone outside sees the swing keep its line', () => {
  const solver = new PendulumSolver({ turn, length: 1, start: 0.3, pegs: 0, table: true, dt: 0.005 });
  solver.reset({ turn: 0.8 }, 1);
  for (let t = 0; t < 30; t += solver.dt) {
    solver.step();
    const { line, floor } = read(solver);
    assert.ok(Math.abs(line + floor) < 1e-3, `${line} ${floor}`);
  }
});

test('the energy that belongs to the swing stays the same for an hour', () => {
  const solver = new PendulumSolver(HALL);
  solver.reset({ turn: 1e-3 }, 1);
  const before = solver.invariants().energy as number;
  let worst = 0;
  for (let i = 0; i < 36_000; i++) {
    solver.step();
    worst = Math.max(worst, Math.abs((solver.invariants().energy as number) / before - 1));
  }
  assert.ok(worst < 1e-3, `${worst}`);
});

test('at the pole all pegs fall in half a day, and at the equator only the first two', () => {
  const solver = new PendulumSolver(HALL);
  solver.reset({ turn: EARTH_TURN }, 1);
  for (let t = 0; t < 3600 * 12; t += solver.dt) solver.step();
  assert.ok(read(solver).pegs.every((peg) => peg === 1));
  solver.reset({ turn: 0 }, 1);
  for (let t = 0; t < 3600; t += solver.dt) solver.step();
  assert.equal(
    read(solver).pegs.reduce((sum, peg) => sum + peg),
    2,
  );
});
