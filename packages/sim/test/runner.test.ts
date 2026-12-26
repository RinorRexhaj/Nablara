import assert from 'node:assert/strict';
import test from 'node:test';
import { FixedStepRunner } from '../src/index.ts';
import {
  ChargedParticleSolver,
  makeParticleState,
  type ParticleParams,
  type ParticleState,
} from '../src/solvers/charged-particle.ts';

// Around the field and never out of the chamber, so every step does real work.
const START: ParticleParams = { field: 1e-3, speed: 1e4, aim: 90, sign: 1 };
type Runner = FixedStepRunner<ParticleParams, ParticleState>;

function make() {
  const solver = new ChargedParticleSolver('chamber');
  const runner: Runner = new FixedStepRunner(solver, START, 1, makeParticleState);
  runner.timeScale = solver.dt * 240; // 240 steps per second
  return { solver, runner };
}
const hash = (solver: ChargedParticleSolver) => Buffer.from(solver.snapshot()).toString('hex');
const steps = (runner: Runner, count: number) => {
  for (let i = 0; i < count; i++) runner.stepOnce();
};
/** Runs to an exact tick, with frames of any length. */
function runTo(runner: Runner, tick: number, frame: () => number) {
  while (runner.tick < tick) runner.advance(Math.min(frame(), (tick - runner.tick) / 240));
}

test('the state at a tick does not depend on the frame rate', () => {
  const steady = make();
  const jittery = make();
  let k = 1;
  runTo(steady.runner, 5000, () => 1 / 60);
  runTo(jittery.runner, 5000, () => {
    k = (k * 16807) % 2147483647;
    return 0.004 + (0.02 * k) / 2147483647;
  });
  assert.equal(steady.runner.tick, jittery.runner.tick);
  assert.equal(hash(steady.solver), hash(jittery.solver));
});

test('a long run keeps a limited number of snapshots, and can still go back to any tick', () => {
  const { solver, runner } = make();
  steps(runner, 777);
  const early = hash(solver);
  steps(runner, 400_000);
  const late = hash(solver);
  const { keyframes } = runner as unknown as { keyframes: Map<number, Uint8Array> };
  assert.ok(keyframes.size > 200 && keyframes.size <= 512, `${keyframes.size} snapshots`);
  runner.seek(777);
  assert.equal(hash(solver), early);
  runner.seek(400_777);
  assert.equal(hash(solver), late);
});

test('seeking back and forward repeats the run, including a change of params', () => {
  const { solver, runner } = make();
  steps(runner, 700);
  runner.setParams({ field: 2e-3 });
  steps(runner, 1300);
  const end = hash(solver);
  for (const path of [
    [333, 2000],
    [700, 2000],
    [1999, 2000],
  ]) {
    for (const tick of path) runner.seek(tick);
    assert.equal(hash(solver), end, `after seeking ${path}`);
  }
  runner.seek(333);
  steps(runner, 1667);
  assert.equal(hash(solver), end, 'after playing forward from 333');
});

test('changing the past discards the old future', () => {
  const { solver, runner } = make();
  steps(runner, 1000);
  const old = hash(solver);
  runner.seek(500);
  runner.setParams({ field: 5e-4 });
  steps(runner, 500);
  const end = hash(solver);
  assert.notEqual(end, old);
  runner.seek(0);
  runner.seek(1000);
  assert.equal(hash(solver), end);
});

test('after a seek, both states match the solver', () => {
  const { solver, runner } = make();
  steps(runner, 1000);
  for (const tick of [240, 0, 333]) {
    runner.seek(tick);
    const now = solver.read(makeParticleState());
    assert.deepEqual(runner.prev, now);
    assert.deepEqual(runner.curr, now);
  }
});

test('it keeps real time at 24 frames a second, and at 4 times the speed', () => {
  for (const faster of [1, 4]) {
    const { runner } = make();
    runner.timeScale *= faster;
    for (let i = 0; i < 240; i++) runner.advance(1 / 24);
    assert.ok(Math.abs(runner.tick - 2400 * faster) <= 1, `tick ${runner.tick}`);
  }
});

test('a long stall drops time instead of falling behind', () => {
  const { runner } = make();
  const blend = runner.advance(30);
  assert.ok(runner.tick <= 25 && blend < 1);
});

test('pausing stops time, and one step still works', () => {
  const { runner } = make();
  runner.playing = false;
  runner.advance(0.1);
  assert.equal(runner.tick, 0);
  runner.stepOnce();
  assert.equal(runner.tick, 1);
});

test('reset repeats the same run, and can take new starting params', () => {
  const { solver, runner } = make();
  steps(runner, 500);
  const first = hash(solver);
  runner.setParams({ field: 2e-3 });
  runner.reset();
  steps(runner, 500);
  assert.equal(hash(solver), first);
  runner.reset({ ...START, sign: -1 });
  steps(runner, 500);
  assert.notEqual(hash(solver), first);
});

test('onStep sees every step once, in order, at any frame rate', () => {
  const paths = [1 / 60, 0.09].map((frame) => {
    const { runner } = make();
    const path: number[] = [];
    runner.onStep = (state) => path.push(state.position[1]);
    runTo(runner, 600, () => frame);
    runner.seek(300);
    return path;
  });
  assert.equal(paths[0]?.length, 600);
  assert.deepEqual(paths[0], paths[1]);
});

test('time stands still until a value settles, and then goes on as if nothing had happened', () => {
  const { solver, runner } = make();
  for (let i = 0; i < 20; i++) {
    runner.waitUntilSettled(); // someone still drags
    runner.advance(0.1);
  }
  runner.waitUntilSettled();
  runner.advance(2); // the page got stuck, which says nothing about the value
  runner.advance(1 / 60);
  assert.equal(runner.tick, 0);
  while (!runner.tick) runner.advance(1 / 60);
  runTo(runner, 500, () => 1 / 60);
  const straight = make();
  runTo(straight.runner, 500, () => 1 / 60);
  assert.equal(hash(solver), hash(straight.solver));

  runner.waitUntilSettled();
  runner.settled(); // let go
  runner.advance(1 / 60);
  assert.ok(runner.tick > 500);
  runner.waitUntilSettled();
  runner.reset();
  runner.advance(1 / 60);
  assert.ok(runner.tick > 0, 'a new start does not wait');
});
