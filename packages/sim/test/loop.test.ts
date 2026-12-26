import assert from 'node:assert/strict';
import test from 'node:test';
import { LoopSolver, type LoopState, layTrack, onTrack } from '../src/solvers/loop.ts';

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

/** Both rides at the ends of their sliders. */
const RIDES = [
  [0.2, 0, 0.3],
  [0.45, 0, 0.3],
  [0.7, 0, 0.3],
  [25, 0, 26],
  [36, 1, 26],
  [60, 0, 26],
  [60, 1, 26],
] as const;

test('the track is closed and has no kink, however high the hill is', () => {
  for (const [height, drop, loop] of RIDES) {
    const track = layTrack({ height, drop, loop });
    const n = track.x.length - 1;
    const what = `${height} ${drop}`;
    for (const list of [track.x, track.y, track.z])
      assert.ok(Math.abs((list[n] as number) - (list[0] as number)) < 1e-9, what);
    assert.ok(Math.abs((track.slope[n] as number) - 2 * Math.PI) < 0.01, `${what}: ${track.slope[n]}`);
    assert.ok(Math.abs((track.heading[n] as number) + 2 * Math.PI) < 0.01, `${what}: ${track.heading[n]}`);
    // From one point to the next it is one step, except that the loop also leans to the side.
    for (let i = 1; i <= n; i++) {
      const long = Math.hypot(
        ...[track.x, track.y, track.z].map((list) => (list[i] as number) - (list[i - 1] as number)),
      );
      assert.ok(Math.abs(long / track.gap - 1) < 0.06, `${what}: ${long / track.gap} at ${(i * track.gap) / loop}`);
    }
    assert.ok(track.lift - track.braked > loop, `${what}: there is room for a station`);
    assert.ok(Math.abs((track.y[Math.round(track.crest / track.gap)] as number) - height) < 0.01 * loop, what);
  }
});

/** One round and a little more. */
const round = (height: number, drop: number, loop: number) => {
  const solver = new LoopSolver(loop > 1 ? 1 / 500 : 1 / 4000);
  solver.reset({ height, drop, loop }, 1);
  const states: LoopState[] = [];
  const energy = solver.invariants().energy as number;
  let off = 0;
  for (let i = 0; i < 90_000 && (states.at(-1)?.lap ?? 0) < 2; i++) {
    solver.step();
    states.push(solver.read({} as LoopState));
    off = Math.max(off, Math.abs((solver.invariants().energy as number) - energy) / (9.81 * height));
  }
  return { solver, states, off };
};

test('the second round is just like the first, and the brakes turn into heat what the chain puts in', () => {
  for (const [height, drop, loop] of [
    [0.5, 0, 0.3],
    [40, 1, 26],
    [60, 0, 26],
  ] as const) {
    const { states, off, solver } = round(height, drop, loop);
    const next = states.findIndex((s) => s.lap === 1);
    const end = states.at(-1) as LoopState;
    assert.equal(end.lap, 2, `${height}`);
    for (const i of [500, 1500, 2500]) {
      const [a, b] = [states[i] as LoopState, states[next + 1 + i] as LoopState];
      assert.ok(Math.abs(b.along - a.along - solver.track.long) < 1e-6 * solver.track.long, `${i}`);
      assert.ok(Math.abs(b.speed - a.speed) < 1e-6 * a.speed, `${i}`);
    }
    assert.ok(Math.abs(end.chain / end.heat - 1) < 0.003, `${end.chain} ${end.heat}`);
    assert.ok(off < 0.003, `${off}`);
  }
});

test('in a level curve the rails lean so that people are pressed straight into their seats', () => {
  const { states, solver } = round(40, 1, 26);
  const { track } = solver;
  let seen = 0;
  for (const s of states) {
    const { turn, slope } = onTrack(track, s.along);
    if (Math.abs(turn) < 1e-3 || Math.abs(slope % (2 * Math.PI)) > 1e-3) continue;
    // At its slow speed: weight down, and v²/r to the side. The two together are square to each other.
    const side = (track.slow ** 2 * turn) / 9.81;
    if (Math.abs(s.speed - track.slow) < 1e-9)
      assert.ok(Math.abs(s.feel - Math.hypot(1, side)) < 1e-3, `${s.feel} ${side}`);
    seen++;
  }
  assert.ok(seen > 500);
});
