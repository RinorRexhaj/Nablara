import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BALL, BallFlightSolver, type FlightParams, type FlightState, GOAL } from '@nablara/sim/ball-flight';
import { PITCH } from '../src/freekick/index.ts';
import { Netting, STEP } from '../src/freekick/netting.ts';
import { Strings } from '../src/freekick/strings.ts';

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
/** The points of each side of the net as they lie now, or as they hung before, each as [x, y, z]. */
const points = ({ sides, strings }: Netting, at = strings.at) =>
  sides.map(({ points }) => Array.from(points, (i) => [...at.slice(3 * i, 3 * i + 3)]));

test('a hanging string swings as often as the exact answer says', () => {
  // The slowest swing of a chain that hangs from its upper end: 2.405 / 2 · √(g / length), as Bernoulli found.
  const [count, long, zero] = [21, 2.5, 2.40483];
  const up = (i: number) => (i / (count - 1)) * long;
  const rest = new Float32Array(Array.from({ length: count }, (_, i) => [0, up(i), 0]).flat());
  const held = new Uint8Array(count);
  held[count - 1] = 1;
  const links = Array.from({ length: count - 1 }, (_, i) => [i, i + 1, long / (count - 1)] as const);
  const chain = new Strings(rest, held, links);
  /** The shape of that swing. */
  const bessel = (x: number) => {
    let [sum, term] = [1, 1];
    for (let k = 1; k < 20; k++) sum += term *= -((x / 2) ** 2) / k ** 2;
    return sum;
  };
  for (let i = 0; i < count; i++) chain.at[3 * i] = chain.was[3 * i] = 0.03 * bessel(zero * Math.sqrt(up(i) / long));
  const crossed: number[] = [];
  let before = chain.at[0] as number;
  for (let n = 1; crossed.length < 3 && n < 2000; n++) {
    chain.fall(STEP, 0, 0, 0);
    for (let k = 0; k < 8; k++) chain.pull(k % 2 === 0);
    const now = chain.at[0] as number;
    if (before * now < 0) crossed.push((n - now / (now - before)) * STEP);
    before = now;
  }
  const exact = (2 * Math.PI) / ((zero / 2) * Math.sqrt(9.81 / long));
  const round = (crossed[2] ?? 0) - (crossed[0] ?? 0);
  assert.ok(Math.abs(round / exact - 1) < 0.03, `${round} instead of ${exact}`);
});

test('a string holds when it is pulled and never pushes, which is what tells it from rubber', () => {
  const ends = (apart: number) => new Float32Array([0, 0, 0, apart, 0, 0]);
  const loose = new Strings(ends(0.5), new Uint8Array([1, 0]), [[0, 1, 1]]);
  loose.pull(true);
  assert.deepEqual([...loose.at], [...ends(0.5)]);
  const tight = new Strings(ends(1.5), new Uint8Array([1, 0]), [[0, 1, 1]]);
  tight.pull(true);
  assert.deepEqual([...tight.at], [...ends(1)]);
});

const DEGREE = Math.PI / 180;
for (const [name, params] of Object.entries({
  'high and hard': { aside: 5 * DEGREE, up: 16 * DEGREE, speed: 27.8 },
  'round the wall, as the first goal says': { aside: -15 * DEGREE, up: 14 * DEGREE, speed: 27.8, spin: -9 },
  'over the wall, as the second goal says': { aside: -7 * DEGREE, up: 21 * DEGREE, speed: 22.2 },
  'low and hard': { aside: -2 * DEGREE, up: 13 * DEGREE, speed: 27.8 },
  'into a corner': { aside: -8 * DEGREE, up: 16 * DEGREE, speed: 25 },
}))
  test(`the net gives way like string, stays behind the ball, and hangs still at the end: ${name}`, () => {
    let [deepest, drawn, tight, steps] = [0, 0, 0, 0];
    const { state, net } = kick(params, ({ at }, net) => {
      if (!net.swings) return;
      steps++;
      if (net.strings.stretched() > 0.06) tight++;
      const [back = []] = points(net);
      const [hung = []] = points(net, net.strings.rest);
      // Sideways, where one sees it from the kicker's place.
      drawn = Math.max(
        drawn,
        ...back.map((p, i) => Math.hypot(...[1, 2].map((c) => (p[c] ?? 0) - (hung[i]?.[c] ?? 0)))),
      );
      // What is tied to the frame stays there, and nothing sinks into the grass.
      for (const [i, held] of net.strings.held.entries())
        if (held) for (const c of [0, 1, 2]) assert.equal(net.strings.at[3 * i + c], net.strings.rest[3 * i + c]);
      assert.ok(back.every(([, y = 0]) => y > 0));

      // The point of the back that is nearest to the ball, seen from the kicker, is out there with it.
      const past = (at[0] ?? 0) + DRAWN - 26;
      if (past <= 0) return;
      const apart = (p: number[]) => Math.hypot((p[1] ?? 0) - (at[1] ?? 0), (p[2] ?? 0) - (at[2] ?? 0));
      const near = back.reduce((a, b) => (apart(a) < apart(b) ? a : b));
      if (apart(near) < 0.2)
        assert.ok((near[0] ?? 0) - 26 > past - 0.05, `${(near[0] ?? 0) - 26} and the ball ${past}`);
      deepest = Math.max(deepest, past);
    });
    assert.equal(state.end, 2);
    assert.ok(deepest > 0.3, `${deepest}`);
    assert.ok(drawn > 0.2, `it is drawn in by ${drawn}`);
    // Only while the ball flies into it is any string more than a little too long.
    assert.ok(tight < 0.12 * steps, `${tight} of ${steps}`);
    const { at, was } = net.strings;
    assert.ok(most(at.map((v, i) => (v - (was[i] as number)) / STEP)) < 0.25, 'it hardly moves when the scene stops');
  });

test('left alone, the net stays where it hangs', () => {
  const net = new Netting();
  net.swings = true;
  for (let i = 0; i < 250; i++) net.step([0, 0, 0], DRAWN, false);
  assert.ok(most(net.strings.at.map((v, i) => v - (net.strings.rest[i] as number))) < 0.03);
});

test('a ball that comes from above pushes the roof down, and a wide one leaves the net alone', () => {
  const net = new Netting();
  net.step([PITCH.goal + 1, GOAL.height, 0], BALL.radius, false);
  const down = (which: number) =>
    Math.min(
      ...(points(net)[which] ?? []).map(([, y = 0], i) => y - (points(net, net.strings.rest)[which]?.[i]?.[1] ?? 0)),
    );
  assert.ok(down(1) < -0.01 && down(0) > -0.01, `${down(1)} ${down(0)}`);
  net.calm();
  assert.equal(down(1), 0);
  net.step([PITCH.goal + 1, 1, GOAL.width / 2 + 1], BALL.radius, false);
  assert.deepEqual([...net.strings.at], [...net.strings.rest]);
  assert.equal(net.swings, false);
});
