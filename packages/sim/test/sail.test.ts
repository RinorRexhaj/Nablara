import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DINGHY,
  GUST,
  GUSTS_AGAIN,
  gustAt,
  leanOf,
  SailSolver,
  type SailState,
  turning,
  WATER,
} from '../src/solvers/sail.ts';

const DEGREE = Math.PI / 180;
const sail = (heading: number, out: number, keel = 1, wind = 6, seconds = 120, gusts = 0) => {
  const solver = new SailSolver(null, 1);
  solver.reset({ heading: heading * DEGREE, sail: out * DEGREE, keel, wind, gusts }, 1);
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

test('without gusts it goes exactly as it did before there were any', () => {
  // Taken from the solver before gusts were added, after a minute.
  const { x, y, ahead, aside, drive, shove } = sail(50, 15, 1, 6, 60);
  assert.deepEqual(
    [x, y, ahead, aside, drive, shove],
    [
      79.01380433305853, 39.87402726010446, 1.6058170290918452, 0.3398303252192716, 46.41602831615194,
      173.22697596143473,
    ],
  );
});

test('gusts change the wind by a quarter at most, and not at all on the whole', () => {
  const many = 176;
  let [sum, most, least] = [0, 0, 0];
  for (let i = 0; i < many; i++)
    for (let j = 0; j < many; j++) {
      const g = gustAt((i * GUSTS_AGAIN) / many, (j * GUSTS_AGAIN) / many);
      sum += g;
      most = Math.max(most, g);
      least = Math.min(least, g);
    }
  assert.ok(Math.abs(sum / many ** 2) < 1e-12, `${sum}`);
  assert.ok(most > 0.95 && most <= 1 && least < -0.95 && least >= -1, `${least} to ${most}`);
  assert.equal(GUST, 0.25);
  assert.ok(Math.abs(gustAt(33, 71) - gustAt(33 + GUSTS_AGAIN, 71 - GUSTS_AGAIN)) < 1e-9);
});

test('the wind carries a gust along unchanged: a boat that stands still feels what lay upwind', () => {
  const solver = new SailSolver(null, 1);
  // The sail is let go into a wind from straight ahead, so the boat only drifts a little.
  solver.reset({ heading: 0, sail: 0, keel: 1, wind: 6, gusts: 1 }, 1);
  for (let i = 0; i < 3000; i++) solver.step();
  const { x, y, wind, carried } = solver.read({} as SailState);
  assert.ok(Math.abs(carried - 180) < 1e-9);
  assert.ok(Math.abs(wind - 6 * (1 + GUST * gustAt(x, y + 180))) < 1e-3, `${wind}`);
});

test('it leans just so far that its weight holds the push of the wind', () => {
  for (const shove of [-400, 0, 50, 400]) {
    const [over, back] = turning(shove, leanOf(shove));
    assert.ok(Math.abs(over - back) < 1e-9);
  }
  assert.ok(leanOf(400) > 0.1 && leanOf(400) < 0.45);
});
