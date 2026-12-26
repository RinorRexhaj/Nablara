import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALL, BallFlightSolver, type FlightParams, type FlightState, GOAL } from '@nablara/sim/ball-flight';
import { PITCH } from '../src/freekick/index.ts';
import { Netting, RUNS, STEP, TIRES } from '../src/freekick/netting.ts';

/** As the ball is drawn, half as big again as it is. */
const DRAWN = 1.5 * BALL.radius;
const most = (values: Iterable<number>) => Math.max(...[...values].map(Math.abs));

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
    net.step(state.at, DRAWN, state.inside > 0.5);
    watch(state, net);
  }
  return { state, net };
}
/** The points of a net as they lie now, side by side, each as [x, y, z]. */
function points(net: Netting): number[][][] {
  const at = new Float32Array(net.sides.reduce((sum, { flat }) => sum + flat.length, 0));
  net.place(at);
  let start = 0;
  return net.sides.map(({ flat }) => {
    const side = Array.from({ length: flat.length / 3 }, (_, i) => [...at.slice(start + 3 * i, start + 3 * i + 3)]);
    start += flat.length;
    return side;
  });
}

test('the net swings as often as the exact answer says', () => {
  // The slowest swing of a skin that hangs from its upper edge, seen on the back of the net.
  const net = new Netting();
  const [back] = net.sides;
  const row = back.across + 1;
  for (let i = 0; i < back.moved.length; i++)
    back.moved[i] = Math.cos((Math.PI / 2) * (Math.floor(i / row) / back.down));
  net.swings = true;
  const crossed: number[] = [];
  let before = back.moved[0] as number;
  for (let i = 1; crossed.length < 2 && i < 1000; i++) {
    net.step([0, 0, 0], DRAWN, false);
    const now = back.moved[0] as number;
    if (before * now < 0) crossed.push((i - now / (now - before)) * STEP);
    before = now;
  }
  const free = (Math.PI * RUNS) / (2 * back.size[1]);
  const half = Math.PI / Math.sqrt(free ** 2 - TIRES ** 2);
  const [first = 0, second = 0] = crossed;
  assert.ok(Math.abs((second - first) / half - 1) < 0.03, `${second - first} instead of ${half}`);
});

const gap = (a: number[] = [], b: number[] = [9]) => Math.hypot(...a.map((x, i) => x - (b[i] ?? 9)));
const DEGREE = Math.PI / 180;
for (const [name, params] of Object.entries({
  'high and hard': { aside: 5 * DEGREE, up: 16 * DEGREE, speed: 27.8 },
  'round the wall, as the first goal says': { aside: -15 * DEGREE, up: 14 * DEGREE, speed: 27.8, spin: -9 },
  'over the wall, as the second goal says': { aside: -7 * DEGREE, up: 21 * DEGREE, speed: 22.2 },
  'low and hard': { aside: -2 * DEGREE, up: 13 * DEGREE, speed: 27.8 },
  'into a corner': { aside: -8 * DEGREE, up: 16 * DEGREE, speed: 25 },
}))
  test(`the net stays behind the ball, holds together, and is quiet before the ball is: ${name}`, () => {
    let deepest = 0;
    const { state, net } = kick(params, ({ at }, net) => {
      if (!net.swings) return;
      const [back, roof, left, right] = points(net) as [number[][], number[][], number[][], number[][]];
      const [wide, deep, high] = [net.sides[0].across + 1, net.sides[2].across + 1, net.sides[0].down];
      for (let j = 0; j <= high; j++) {
        // Sewn together at the two corners at the back, and held by the posts in front.
        assert.ok(gap(back[j * wide], left[j * deep + deep - 1]) < 1e-5);
        assert.ok(gap(back[j * wide + wide - 1], right[j * deep + deep - 1]) < 1e-5);
        for (const end of [left, right]) assert.ok(Math.abs((end[j * deep]?.[0] ?? 0) - PITCH.goal) < 1e-6);
      }
      // Held by the bars above.
      for (const [x = 0, y = 0] of back.slice(high * wide))
        assert.ok(Math.hypot(x - 26, y - GOAL.height - 0.06) < 1e-6);
      for (const [, y = 0] of roof.slice(0, wide)) assert.ok(Math.abs(y - GOAL.height - 0.06) < 1e-6);

      // The point of the back that is nearest to the ball, seen from the kicker, is out there with it.
      const past = (at[0] ?? 0) + DRAWN - 26;
      if (past <= 0) return;
      const apart = (p: number[]) => Math.hypot((p[1] ?? 0) - (at[1] ?? 0), (p[2] ?? 0) - (at[2] ?? 0));
      const near = back.reduce((a, b) => (apart(a) < apart(b) ? a : b));
      assert.ok((near[0] ?? 0) - 26 > 0.9 * past - 0.02, `the net is ${(near[0] ?? 0) - 26} out, and the ball ${past}`);
      deepest = Math.max(deepest, past);
    });
    assert.equal(state.end, 2);
    assert.ok(deepest > 0.25, `${deepest}`);
    const drawn = (state.at[0] ?? 0) + DRAWN - 26;
    const rest = Math.max(0.03, drawn + 0.03);
    assert.ok(
      net.sides.every(({ moved }) => most(moved) < rest),
      'it hangs as before, or leans on the ball',
    );
  });

test('a ball that comes from above pushes the net in, and a wide one leaves it alone', () => {
  const net = new Netting();
  net.step([PITCH.goal + 1, GOAL.height, 0], BALL.radius, false);
  const [back, roof] = net.sides;
  assert.ok(Math.min(...roof.moved) < -0.01 && most(back.moved) === 0);
  net.calm();
  assert.equal(most(roof.moved), 0);
  net.step([PITCH.goal + 1, 1, GOAL.width / 2 + 1], BALL.radius, false);
  assert.ok(net.sides.every(({ moved }) => most(moved) === 0));
  assert.equal(net.swings, false);
});
