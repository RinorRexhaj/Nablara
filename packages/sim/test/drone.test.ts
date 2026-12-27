import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DRONE,
  DRONE_DRAG,
  DroneSolver,
  type DroneState,
  HANGS,
  StandSolver,
  type StandState,
} from '../src/solvers/drone.ts';

const stand = (fl: number, fr: number, bl: number, br: number) => {
  const solver = new StandSolver();
  solver.reset({ fl, fr, bl, br }, 1);
  for (let i = 0; i < 500 * 12; i++) solver.step();
  return solver.read({} as StandState);
};

test('on the stand it leans until its weight pulls back as hard as the propellers push', () => {
  const { forward, right, turning } = stand(2.5, 2.5, 3, 3);
  const exact = Math.asin((1 * DRONE.arm) / (DRONE.mass * 9.81 * HANGS));
  assert.ok(Math.abs(forward - exact) < 1e-3, `${forward} instead of ${exact}`);
  assert.ok(Math.abs(right) < 1e-9 && Math.abs(turning) < 1e-9);
});

test('more push on one diagonal turns it round and keeps it level', () => {
  const { forward, right, turning } = stand(3.5, 2.5, 2.5, 3.5);
  assert.ok(Math.abs(forward) < 1e-9 && Math.abs(right) < 1e-9);
  assert.ok(Math.abs(turning - (0.016 * 2) / 0.02) < 1e-3);
});

test('to hang still in the wind, it leans and pushes harder by exactly what the drag asks for', () => {
  const wind = 9;
  const drag = DRONE_DRAG * wind ** 2;
  const weight = DRONE.mass * 9.81;
  const solver = new DroneSolver(10);
  solver.reset({ power: Math.hypot(drag, weight) / weight, lean: Math.atan2(drag, weight), wind }, 1);
  for (let i = 0; i < 500 * 60; i++) solver.step();
  const { speed, rise } = solver.read({} as DroneState);
  assert.ok(Math.abs(speed) < 1e-3 && Math.abs(rise) < 1e-3, `${speed} ${rise}`);
});
