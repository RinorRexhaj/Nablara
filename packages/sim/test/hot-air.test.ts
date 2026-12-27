import assert from 'node:assert/strict';
import test from 'node:test';
import { airAt, floats, type HotAirPlace, HotAirSolver, type HotAirState } from '../src/solvers/hot-air.ts';

const BALLOON: HotAirPlace = { volume: 2800, own: 350, outside: 288.15, slow: 30, wind: () => [2, -1] };
const fly = (place: HotAirPlace, inside: number, load: number, seconds: number, dt = 0.1) => {
  const solver = new HotAirSolver(place, dt);
  solver.reset({ inside, load }, 1);
  for (let t = 0; t < seconds; t += dt) solver.step();
  return solver.read({} as HotAirState);
};

test('it stays down below the exact temperature, and lifts off above it', () => {
  const needed = floats(BALLOON, 250, 0);
  assert.equal(fly(BALLOON, needed - 0.5, 250, 600).height, 0);
  assert.ok(fly(BALLOON, needed + 0.5, 250, 600).height > 10);
});

test('it comes to rest at the height where the thinner air just carries it', () => {
  const { height, rise, inside } = fly(BALLOON, 365, 250, 4000);
  assert.ok(Math.abs(rise) < 0.01);
  assert.ok(Math.abs(floats(BALLOON, 250, height) - inside) < 0.05, `${height}`);
});

test('it rises steadily at the speed where drag takes up the extra push', () => {
  const hall: HotAirPlace = { volume: 0.5, own: 0.08, outside: 293.15, slow: 0.01 };
  const { rise } = fly(hall, 373, 0, 16, 0.002);
  const air = airAt(0, 293.15);
  const extra = (air * 0.5 * (1 - 293.15 / 373) - 0.08) * 9.81;
  const front = Math.PI * ((3 * 0.5) / (4 * Math.PI)) ** (2 / 3);
  assert.ok(Math.abs(rise / Math.sqrt((2 * extra) / (air * 0.45 * front)) - 1) < 0.01, `${rise}`);
});

test('the wind carries it along', () => {
  const { x, z } = fly(BALLOON, 370, 200, 1000);
  assert.ok(x > 1500 && Math.abs(z / x + 0.5) < 1e-6);
});
