import assert from 'node:assert/strict';
import test from 'node:test';
import { BilliardSolver, type BilliardState, POOL_BALL } from '../src/solvers/billiards.ts';

const play = (balls: [number, number][], params: { speed: number; tip: number; aim?: number }, seconds: number) => {
  const solver = new BilliardSolver({ half: null, pockets: [], pocket: 0, balls });
  solver.reset({ aim: 0, ...params }, 1);
  for (let i = 0; i < seconds * 1000; i++) solver.step();
  return solver.read({} as BilliardState);
};

test('a ball hit in the middle slides, and rolls once five sevenths of its speed are left', () => {
  const slideTime = (2 * 2) / (7 * 0.2 * 9.81);
  const { going, at, spin } = play([[0, 0]], { speed: 2, tip: 0 }, slideTime);
  assert.ok(Math.abs((going[0] ?? 0) / ((2 * 5) / 7) - 1) < 0.003, `${going[0]}`);
  assert.ok(Math.abs((at[0] ?? 0) / ((12 * 2 ** 2) / (49 * 0.2 * 9.81)) - 1) < 0.01, `${at[0]}`);
  assert.ok(Math.abs(-(spin[2] ?? 0) * POOL_BALL - (going[0] ?? 0)) < 0.01);
});

test('hit two fifths above the middle, it rolls from the start', () => {
  const { going } = play([[0, 0]], { speed: 2, tip: 0.4 }, 0.2);
  assert.ok(Math.abs((going[0] ?? 0) - (2 - 0.01 * 9.81 * 0.2)) < 1e-3, `${going[0]}`);
});

test('after a cut, a ball that slides and the ball it hits part at a right angle', () => {
  const offset = POOL_BALL; // half a ball to the side
  const solver = new BilliardSolver({
    half: null,
    pockets: [],
    pocket: 0,
    balls: [
      [0, 0],
      [0.1, offset],
    ],
  });
  solver.reset({ speed: 3, tip: 0, aim: 0 }, 1);
  let state = solver.read({} as BilliardState);
  while (!state.hit[2]) {
    solver.step();
    state = solver.read(state);
  }
  const [x1 = 0, z1 = 0, x2 = 0, z2 = 0] = state.going;
  const cos = (x1 * x2 + z1 * z2) / Math.hypot(x1, z1) / Math.hypot(x2, z2);
  assert.ok(Math.abs(cos) < 0.05, `${cos}`); // 0.04 is the energy that the click takes
});

test('draw comes back, stun stops, follow goes on', () => {
  const after = (tip: number) => {
    const { at, hit } = play(
      [
        [0, 0],
        [0.4, 0],
      ],
      { speed: 2.5, tip },
      4,
    );
    return (at[0] ?? 0) - (hit[0] ?? 0);
  };
  assert.ok(after(-0.5) < -0.3, `${after(-0.5)}`);
  assert.ok(after(0.4) > 0.3, `${after(0.4)}`);
});
