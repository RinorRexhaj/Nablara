import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BALL,
  BallFlightSolver,
  BOUNCE,
  type FlightParams,
  type FlightState,
  GOAL,
  KEEPER,
  lift,
  type Pitch,
} from '../src/solvers/ball-flight.ts';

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

/** A pitch with nobody in the way: the goal is 24 m off, and the keeper far to the side. */
const EMPTY: Pitch = { goal: 24, wall: [], keeper: [23.6, 90] };
function play(pitch: Pitch, params: Partial<FlightParams>, watch: (s: FlightState) => unknown, drag?: number) {
  const solver = new BallFlightSolver(pitch, drag);
  solver.reset({ ...kick, ...params }, 1);
  let state = solver.read({} as FlightState);
  for (let i = 0; i < 12_000 && !state.still && !watch(state); i++) {
    solver.step();
    state = solver.read(state);
  }
  return state;
}

test('after a bounce on the grass it rises to e² of its height, as the exact answer says', () => {
  const tops: number[] = [];
  let before = 0;
  play(EMPTY, { speed: 10, up: Math.PI / 2, air: 0 }, ({ at, going }) => {
    const rise = going[1] ?? 0;
    if (before > 0 && rise <= 0) tops.push((at[1] ?? 0) - BALL.radius);
    before = rise;
    return tops.length > 1;
  });
  const [first = 0, second = 0] = tops;
  assert.ok(Math.abs(first / (10 ** 2 / (2 * 9.81)) - 1) < 0.01, `${first}`);
  assert.ok(Math.abs(second / (BOUNCE ** 2 * first) - 1) < 0.02, `${second}`);
});

test('a ball that slides over the grass ends up rolling with 3/5 of its speed, the exact answer for a hollow ball', () => {
  const state = play(
    EMPTY,
    { speed: 8, up: 0, air: 0 },
    ({ going, roll }) => Math.abs((going[0] ?? 0) - (roll[0] ?? 0)) < 1e-6,
  );
  assert.ok(Math.abs((state.going[0] ?? 0) / (0.6 * 8) - 1) < 0.01, `${state.going[0]}`);
});

test('the net holds the ball, and gives way as far as the exact answer: v / 22e', () => {
  let deepest = 0;
  let speed = 0;
  const state = play(EMPTY, { speed: 25, up: 0.22, air: 0 }, ({ at, going, touched }) => {
    if (!touched) speed = going[0] ?? 0;
    deepest = Math.max(deepest, (at[0] ?? 0) + BALL.radius - EMPTY.goal - GOAL.depth);
    return false;
  });
  assert.equal(state.end, 2);
  assert.equal(state.touched, 5);
  assert.ok(Math.abs(deepest / (speed / (22 * Math.E)) - 1) < 0.05, `${deepest}`);
  assert.ok((state.at[0] ?? 0) < EMPTY.goal + GOAL.depth, 'it stays in front of the net');
});

test('the keeper needs about a second to get from the middle to a ball beside the post, as measured for the best', () => {
  // Without air, and in sight from the start. The ball comes 1.2 m high, and 3.3 m from the middle.
  const saved = (time: number) => {
    const speed = 24 / time;
    const up = Math.atan((1.1 + (9.81 * time ** 2) / 2) / 24);
    const params = { speed: speed / Math.cos(up), up, aside: Math.atan(3.3 / 23.6), air: 0 };
    return play({ goal: 24, wall: [], keeper: [23.6, 0] }, params, () => false).end === 4;
  };
  const least = Array.from({ length: 60 }, (_, i) => 0.6 + i / 50).find(saved) ?? 0;
  const moves = least - KEEPER.waits;
  assert.ok(moves > 0.85 && moves < 1.15, `${moves} s`);
});

test('it comes back from the wall, from a post and from the boards, and always comes to rest', () => {
  const wall: Pitch = { ...EMPTY, wall: [[9.15, 0]] };
  assert.equal(play(wall, { up: 0.1 }, () => false).end, 3);
  assert.ok((play(wall, { up: 0.1 }, () => false).at[0] ?? 9) < 9);
  const post = Math.atan2(GOAL.width / 2 + GOAL.post, 24);
  const state = play(EMPTY, { up: 0.22, aside: post, air: 0 }, () => false);
  assert.equal(state.touched, 4);
  for (const aside of [-0.3, -0.1, 0, 0.2])
    for (const up of [0.1, 0.2, 0.3, 0.5])
      for (const speed of [17, 25, 36]) {
        const { still, end } = play(wall, { aside, up, speed, spin: 7 }, () => false);
        assert.equal(still, 1, `${aside} ${up} ${speed}`);
        assert.ok(end > 0);
      }
});
