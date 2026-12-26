import assert from 'node:assert/strict';
import test from 'node:test';
import { LoopSolver, type LoopState } from '../src/solvers/loop.ts';

const ride = (height: number, drop = 0, loop = 0.3) => {
  const solver = new LoopSolver(1 / 4000);
  solver.reset({ height, drop, loop }, 1);
  const energy = solver.invariants().energy as number;
  let state = solver.read({} as LoopState);
  let highest = 0;
  for (let i = 0; i < 20_000 && state.stage < 2; i++) {
    solver.step();
    state = solver.read(state);
    if (state.stage === 1) highest = Math.max(highest, state.at[1] ?? 0);
  }
  return { ...state, highest, energy, after: solver.invariants().energy as number };
};

test('it gets round a round loop from two and a half times its radius, and not from less', () => {
  const radius = 0.15;
  // The start is a little way down the hill, so the hill has to be that much higher.
  const lost = 2.5 * radius - ride(2.5 * radius).energy / 9.81;
  assert.equal(ride(2.5 * radius + lost + 0.004).stage, 2);
  assert.equal(ride(2.5 * radius + lost - 0.004).stage, 3);
});

test('the hardest push in a round loop is one weight plus twice the start height over the radius', () => {
  const { most, energy, stage, highest } = ride(0.5);
  assert.equal(stage, 2);
  assert.ok(Math.abs(most - (1 + (2 * energy) / 9.81 / 0.15)) < 0.03, `${most}`);
  assert.ok(Math.abs(highest - 0.3) < 0.002);
});

test('no energy is lost, on the track or in the air', () => {
  for (const height of [0.3, 0.5]) {
    const { energy, after } = ride(height);
    assert.ok(Math.abs(after - energy) < 0.003 * energy, `${height}: ${energy} ${after}`);
  }
});

test('a drop-shaped loop of the same height pushes far less', () => {
  const [round, drop] = [ride(0.45, 0), ride(0.45, 1)];
  assert.equal(drop.stage, 2);
  assert.ok(Math.abs(drop.highest - 0.3) < 0.003);
  assert.ok(drop.most < round.most - 1.5, `${drop.most} ${round.most}`);
});
