import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALL, BallFlightSolver, type FlightParams, type FlightState, GOAL } from '@nablara/sim/ball-flight';
import { PITCH } from '../src/freekick/index.ts';
import { Netting, RUNS, type Side, STEP, TIRES } from '../src/freekick/netting.ts';

const most = (values: Iterable<number>) => Math.max(...[...values].map(Math.abs));
const edges = ({ across, down }: Side) =>
  [...Array((across + 1) * (down + 1)).keys()].filter((i) => {
    const [j, k] = [Math.floor(i / (across + 1)), i % (across + 1)];
    return !j || !k || j === down || k === across;
  });
/** Plays a kick to its end, with the net beside it as the scene has it. */
function kick(params: Partial<FlightParams>, watch: (s: FlightState, net: Netting) => void) {
  const solver = new BallFlightSolver(PITCH);
  solver.reset({ speed: 25, up: 0.23, aside: 0, spin: 0, air: 1, ...params }, 1);
  const net = new Netting();
  let state = solver.read({} as FlightState);
  for (let i = 1; !state.still && i < 10_000; i++) {
    solver.step();
    state = solver.read(state);
    if (i % (500 * STEP)) continue;
    net.step(state.at, BALL.radius, state.inside > 0.5);
    watch(state, net);
  }
  return { state, net };
}

test('the net swings as often as the exact answer says, and is held at its edges', () => {
  // The slowest swing of a skin that is held on all four sides, seen on the back of the net.
  const net = new Netting();
  const back = net.sides[0] as Side;
  const row = back.across + 1;
  for (let i = 0; i < back.moved.length; i++) {
    const [u, v] = [(i % row) / back.across, Math.floor(i / row) / back.down];
    back.moved[i] = 0.3 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
  }
  net.swings = true;
  const middle = Math.floor(back.down / 2) * row + Math.floor(back.across / 2);
  const crossed: number[] = [];
  let before = back.moved[middle] as number;
  for (let i = 1; crossed.length < 3 && i < 1000; i++) {
    net.step([0, 0, 0], BALL.radius, false);
    const now = back.moved[middle] as number;
    if (before * now < 0) crossed.push((i - now / (now - before)) * STEP);
    before = now;
  }
  const [wide, high] = back.size;
  const free = Math.PI * RUNS * Math.hypot(1 / wide, 1 / high);
  const half = Math.PI / Math.sqrt(free ** 2 - TIRES ** 2);
  const [first = 0, second = 0] = crossed;
  assert.ok(Math.abs((second - first) / half - 1) < 0.03, `${second - first} instead of ${half}`);
  for (const side of net.sides)
    for (const i of edges(side)) assert.ok(Math.abs((side.moved[i] ?? 1) + (side.hangs[i] ?? 1)) < 1e-6);
});

test('the net bulges with the ball, stays behind it, and is quiet before the ball is', () => {
  let deepest = 0;
  let furthest = 0;
  const { state, net } = kick({ aside: 0.087, up: 0.28, speed: 27.8 }, ({ at }, { sides }) => {
    const back = sides[0] as Side;
    const past = (at[0] ?? 0) + BALL.radius - (back.flat[0] ?? 0);
    furthest = Math.max(furthest, past);
    if (past <= 0) return;
    // The point of the net that is nearest to the ball is out there with it, give or take the space between two points.
    let near = 0;
    let apart = 9;
    for (let i = 0; i < back.moved.length; i++) {
      const d = Math.hypot((back.flat[3 * i + 1] ?? 0) - (at[1] ?? 0), (back.flat[3 * i + 2] ?? 0) - (at[2] ?? 0));
      if (d < apart) [apart, near] = [d, i];
    }
    const out = (back.moved[near] ?? 0) + (back.hangs[near] ?? 0);
    assert.ok(out > past * Math.exp(-((apart / 0.9) ** 2)) - 0.01, `the net is ${out} out, and the ball ${past}`);
    deepest = Math.max(deepest, out);
  });
  assert.equal(state.end, 2);
  assert.ok(furthest > 0.35 && deepest < furthest + 0.05, `${furthest} ${deepest}`);
  assert.ok(
    net.sides.every(({ moved }) => most(moved) < 0.03),
    'at the end it hangs as before, or leans on the ball',
  );
});

test('a ball that comes from behind or from above pushes the net in, and a wide one leaves it alone', () => {
  const net = new Netting();
  net.step([PITCH.goal + 1, GOAL.height, 0], BALL.radius, false);
  const [back, roof] = net.sides as [Side, Side];
  assert.ok(Math.min(...roof.moved) < -0.01 && most(back.moved) === 0);
  net.calm();
  assert.equal(most(roof.moved), 0);
  net.step([PITCH.goal + 1, 1, GOAL.width / 2 + 1], BALL.radius, false);
  assert.ok(net.sides.every(({ moved }) => most(moved) === 0));
  assert.equal(net.swings, false);
});
