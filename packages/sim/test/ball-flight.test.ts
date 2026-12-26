import assert from 'node:assert/strict';
import test from 'node:test';
import { BALL, BallFlightSolver, type FlightState, lift } from '../src/solvers/ball-flight.ts';

const kick = { speed: 25, spin: 0, up: 0.3, aside: 0, air: 1 };

test('without air it flies the parabola of the exact answer, spin or not', () => {
  const solver = new BallFlightSolver();
  solver.reset({ ...kick, air: 0, spin: 9 }, 1);
  let state = solver.read({} as FlightState);
  while (!state.end) {
    solver.step();
    state = solver.read(state);
  }
  const range = (25 ** 2 * Math.sin(0.6)) / 9.81;
  assert.ok(Math.abs((state.at[0] ?? 0) - range) < 0.05, `${state.at[0]} instead of ${range}`);
  assert.equal(state.bent, 0);
});

test('with no drag, spin bends a level flight into a circle of the right size', () => {
  const solver = new BallFlightSolver(null, 0);
  solver.reset({ ...kick, up: 0.03, spin: 8 }, 1); // just enough to stay off the ground for a tenth of a second
  for (let i = 0; i < 50; i++) solver.step();
  const state = solver.read({} as FlightState);
  assert.equal(state.end, 0);
  const radius = (2 * BALL.mass) / (1.2 * Math.PI * BALL.radius ** 2 * lift(2 * Math.PI * 8 * BALL.radius, 25));
  const [x = 0, , z = 0] = state.at;
  assert.ok(Math.abs(-z / (radius - Math.sqrt(radius ** 2 - x ** 2)) - 1) < 0.02, `${z} ${radius}`);
});

test('drag takes the speed that the exact answer takes: v / (1 + kvt)', () => {
  const solver = new BallFlightSolver();
  solver.reset({ ...kick, up: 0.03 }, 1);
  for (let i = 0; i < 25; i++) solver.step();
  const { going } = solver.read({} as FlightState);
  const k = (0.5 * 1.2 * Math.PI * BALL.radius ** 2 * 0.25) / BALL.mass;
  assert.ok(Math.abs((going[0] ?? 0) / (25 / (1 + k * 25 * 0.05)) - 1) < 1e-3, `${going[0]}`); // it also rises a little
});
