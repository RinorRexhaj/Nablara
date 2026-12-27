import assert from 'node:assert/strict';
import test from 'node:test';
import { DINGHY, SailSolver, type SailState, WATER } from '../src/solvers/sail.ts';

const DEGREE = Math.PI / 180;
const sail = (heading: number, out: number, keel = 1, wind = 6, seconds = 120) => {
  const solver = new SailSolver(null, 1);
  solver.reset({ heading: heading * DEGREE, sail: out * DEGREE, keel, wind }, 1);
  for (let i = 0; i < seconds * 100; i++) solver.step();
  return solver.read({} as SailState);
};

test('straight before the wind it reaches the exact speed, a little less than the wind', () => {
  const { ahead } = sail(180, 90);
  const catches = 0.5 * 1.2 * DINGHY.sail * 1.6;
  assert.ok(Math.abs(ahead - 6 / (1 + Math.sqrt(WATER.along / catches))) < 1e-3, `${ahead}`);
});

test('with the keel down it gains way against the wind, and without it doesn’t', () => {
  assert.ok(sail(45, 15).y > 60);
  assert.ok(sail(45, 15, 0).y < 0);
});

test('straight into the wind the sail only flaps', () => {
  const { ahead, drive, shove } = sail(0, 20);
  assert.ok(Math.abs(drive) < 1 && Math.abs(shove) < 1 && ahead <= 0);
});

test('on the other side of the wind everything is mirrored', () => {
  const [left, right] = [sail(-60, 25), sail(60, 25)];
  assert.ok(Math.abs(left.x + right.x) < 1e-6 && Math.abs(left.y - right.y) < 1e-6);
});
