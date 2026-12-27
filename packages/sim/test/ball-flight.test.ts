import assert from 'node:assert/strict';
import test from 'node:test';
import {
  BALL,
  BallFlightSolver,
  BOUNCE,
  DUMMY,
  type FlightParams,
  type FlightState,
  GIVES,
  GOAL,
  lift,
  NET,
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

/** A pitch with nothing in the way: the goal is 24 m off. */
const EMPTY: Pitch = { goal: 24, wall: [] };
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

test('the net holds the ball, and gives way as far as the exact answer: v / 9e', () => {
  let deepest = 0;
  let speed = 0;
  // High enough that it is deepest before it falls on the grass, which would slow it down as well.
  const state = play(EMPTY, { speed: 25, up: 0.25, air: 0 }, ({ at, going, touched }) => {
    if (!touched) speed = going[0] ?? 0;
    deepest = Math.max(deepest, (at[0] ?? 0) + BALL.radius - EMPTY.goal - GOAL.depth);
    return false;
  });
  assert.equal(state.end, 2);
  assert.equal(state.touched, 5);
  assert.ok(Math.abs(deepest / (speed / (NET * Math.E)) - 1) < 0.05, `${deepest}`);
  assert.ok((state.at[0] ?? 0) < EMPTY.goal + GOAL.depth, 'it stays in front of the net');
});

test('a dummy that is hit takes what the ball loses: together they turn about its foot as before', () => {
  let before = 0;
  const wall: Pitch = { ...EMPTY, wall: [[9.15, 0]] };
  const hit = play(wall, { up: 0.12, air: 0 }, ({ at, going, touched }) => {
    if (!touched) before = (going[0] ?? 0) * BALL.mass * (at[1] ?? 0);
    return touched === 2;
  });
  const [heavy, high] = [(DUMMY.mass * DUMMY.height ** 2) / 3, hit.at[1] ?? 0];
  const [ball, dummy] = [hit.going[0] ?? 0, (hit.rocks[0] ?? 0) * high];
  assert.ok(high > 0.5 && high < DUMMY.shoulders - DUMMY.thick, `hit at ${high}`);
  assert.ok(Math.abs((ball * BALL.mass * high + (dummy * heavy) / high) / before - 1) < 0.01);
  // They leave each other with this share of the speed that they met with.
  assert.ok(Math.abs((dummy - ball) / (before / BALL.mass / high) / GIVES.dummy - 1) < 0.01, `${dummy} ${ball}`);
});

test('a dummy rocks as the exact answer says, and then stands again', () => {
  const lean: number[] = [];
  const { still } = play({ ...EMPTY, wall: [[9.15, 0]] }, { up: 0.12, air: 0 }, (s) => {
    if (s.touched === 2) lean.push(s.lean[0] ?? 0);
    return false;
  });
  assert.equal(still, 1);
  assert.equal(lean.at(-1), 0);
  // The first two times that it leans furthest back are one full swing apart, and the second is weaker.
  const tops = lean.flatMap((x, i) => (x > 0 && x > (lean[i - 1] ?? 0) && x >= (lean[i + 1] ?? 0) ? [i] : []));
  const [first = 0, second = 0] = tops;
  const swing = 1 / (DUMMY.rocks * Math.sqrt(1 - DUMMY.tires ** 2));
  assert.ok(Math.abs((second - first) / 500 / swing - 1) < 0.02, `${(second - first) / 500} instead of ${swing}`);
  const weaker = Math.exp(-2 * Math.PI * DUMMY.rocks * DUMMY.tires * swing);
  assert.ok(Math.abs((lean[second] ?? 0) / (lean[first] ?? 1) / weaker - 1) < 0.03);
});

test('it says whether the ball went beside the wall or over it, and what it hit', () => {
  const pitch: Pitch = { goal: 24, wall: [[9.15, 0]], guard: [23.6, 0] };
  const kicked = (params: Partial<FlightParams>) => play(pitch, params, () => false);
  assert.deepEqual([kicked({ aside: 0.1, up: 0.2 })].map(({ passed, end }) => [passed, end])[0], [1, 2]);
  const over = kicked({ up: 0.32, speed: 22.5 });
  assert.deepEqual([over.passed, over.end, over.touched], [2, 4, 3], 'over the wall, and into the dummy');
  const two: Pitch = { goal: 24, wall: [-0.275, 0.275].map((z) => [9.15, z] as const) };
  const seen: number[] = [];
  const between = play(two, { up: 0.26, speed: 23, air: 0 }, ({ at }) => {
    if (Math.abs((at[0] ?? 0) - 9.15) < 0.03) seen.push(at[1] ?? 0);
    return false;
  });
  assert.ok(Math.min(...seen) > DUMMY.shoulders && Math.max(...seen) < DUMMY.height, `${seen}`);
  assert.deepEqual([between.passed, between.touched === 2], [2, false], 'between two heads there is only air');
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

test('after a run-up the ball flies exactly as it does without one, and until then it lies still', () => {
  const pitch = { goal: 24, wall: [[9.15, 0]], guard: [23.6, 0] } as const;
  const runUp = 1.1;
  for (const [speed, up, aside, spin] of [
    [28, 0.24, -0.26, -9],
    [22, 0.37, -0.12, 0],
    [36, 0.09, 0, 10],
  ] as const) {
    const params = { speed, up, aside, spin, air: 1 };
    const [plain, waits] = [new BallFlightSolver(pitch), new BallFlightSolver({ ...pitch, runUp })];
    for (const solver of [plain, waits]) solver.reset(params, 1);
    const [a, b] = [plain.read({} as FlightState), waits.read({} as FlightState)];
    for (let i = 0; i < Math.round(runUp / waits.dt); i++) {
      waits.read(b);
      assert.deepEqual([b.at, b.going, b.spin, b.end, b.lies, b.still], [a.at, [0, 0, 0], 0, 0, 0, 0]);
      waits.step();
    }
    for (let i = 0; i < 3000; i++) {
      const [{ time: _, ...flies }, { time: __, ...late }] = [plain.read(a), waits.read(b)];
      assert.deepEqual(late, flies);
      plain.step();
      waits.step();
    }
  }
});
