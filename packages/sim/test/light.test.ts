import assert from 'node:assert/strict';
import test from 'node:test';
import { eye, pure, sunSeen } from '../src/colour.ts';
import type { Vec3 } from '../src/index.ts';
import {
  ELECTRONS,
  FLIES,
  SHELL,
  ShellSolver,
  type ShellState,
  STORM,
  StormSolver,
  type StormState,
} from '../src/solvers/lightning.ts';
import { onCard, wordLooks } from '../src/solvers/mirrors.ts';
import { bowAngle, bowLight, throughDrop, waterSlows } from '../src/solvers/rainbow.ts';
import { airlinerSkin, fieldAround, type Patch, skinCharges } from '../src/solvers/skin.ts';
import {
  airOnWay,
  airTakes,
  SKY,
  SkySolver,
  type SkyState,
  straight,
  TankSolver,
  type TankState,
} from '../src/solvers/sky.ts';

const DEGREE = Math.PI / 180;

test('colours: single wavelengths look as they should, and untouched sunlight is white', () => {
  const strongest = (nm: number) => {
    const rgb = pure(nm);
    return rgb.indexOf(Math.max(...rgb));
  };
  assert.deepEqual([650, 530, 450].map(strongest), [0, 1, 2]);
  const [r, g] = pure(580);
  assert.ok(r > 0.8 && g > 0.3, `yellow is red and green: ${r} ${g}`);
  for (const v of sunSeen(() => 1)) assert.ok(Math.abs(v - 1) < 1e-9);
  // The eye is most sensitive at 555 nm.
  assert.ok(Math.abs(eye(555)[1] - 1) < 0.02 && eye(555)[1] > eye(520)[1] && eye(555)[1] > eye(600)[1]);
});

test('a metal shell keeps the field out: the electrons move until nothing pushes inside', () => {
  const solver = new ShellSolver();
  const settings = { charge: 1e-6, away: 0.22, metal: 0 };
  solver.reset(settings, 1);
  solver.step();
  const plastic = solver.read({} as ShellState);
  assert.ok(Math.abs(plastic.inside / plastic.without - 1) < 0.02);
  solver.setParams({ metal: 1 });
  for (let i = 0; i < 400; i++) solver.step();
  const { inside, without, at } = solver.read({} as ShellState);
  // With only 520 electrons in place of billions, a little of the field is left.
  assert.ok(inside < 0.07 * without, `${inside / without}`);
  for (const place of [
    [0.4, 0.2, 0],
    [-0.5, 0, 0.3],
  ] as Vec3[])
    assert.ok(Math.hypot(...solver.field(place)) < 0.12 * without);
  // The exact answer: a neutral ball next to a charge q becomes a dipole. Its mean x is q R² / d² over the free charge.
  let mean = 0;
  for (let i = 0; i < ELECTRONS; i++) mean += (at[i * 3] as number) / ELECTRONS;
  const exact = (settings.charge * (SHELL / settings.away) ** 2) / 6e-6;
  assert.ok(Math.abs(mean / exact - 1) < 0.07, `${mean} ${exact}`);
});

test('a metal plane has no field in its cabin, and lightning never goes through it', () => {
  for (const seed of [1, 2, 3]) {
    const solver = new StormSolver();
    solver.reset({ across: 48, up: 34, metal: 1, strike: 1 }, seed);
    let state = solver.read({} as StormState);
    for (let i = 0; i < 1500 && state.stage < 2; i++) {
      solver.step();
      state = solver.read(state);
      assert.ok(state.within < 0.02 * state.outside, `${state.within} ${state.outside}`);
    }
    assert.equal(state.stage, 2);
    assert.equal(state.cabin, 0);
  }
});

test('lightning is the same one however many squares it gains in a step, and as much slower than real as the page says', () => {
  const seconds: number[] = [];
  for (const seed of [1, 2, 3, 4, 5, 6, 7, 8, 9]) {
    const solver = new StormSolver();
    solver.reset({ across: 48, up: 32, metal: 1, strike: 0 }, seed);
    solver.setParams({ strike: 1 });
    let state = solver.read({} as StormState);
    let before = 1;
    let steps = 0;
    for (; state.stage < 2; steps++) {
      solver.step();
      state = solver.read(state);
      const more = state.tree.length - before;
      assert.ok(more >= 1 && more <= 2, `${more} squares in one step`);
      // The voltage has followed each square: the newest one belongs to the stroke, or to the ground.
      const newest = state.volts[state.tree.at(-1) as number] as number;
      assert.ok(newest === 0 || (newest === 1 && state.stage === 2), `${newest}`);
      before = state.tree.length;
    }
    assert.ok(Math.abs(before - 1 - steps * (80 / 60)) < 2, `${before} squares in ${steps} steps`);
    seconds.push(steps / 60);
  }
  // Real lightning feels its way down at 200,000 miles an hour (sourced), and here it is 1.5 km to the ground.
  const real = (STORM.high * STORM.cell) / 89_400;
  const slower = seconds.sort((a, b) => a - b).map((s) => s / real);
  assert.ok((slower[0] ?? 0) > 70 && (slower.at(-1) ?? 0) < 800, slower.join(' '));
  assert.ok((slower[4] ?? 0) > 100 && (slower[4] ?? 0) < 400, slower.join(' '));
});

test('the plane flies on in real time, hangs still while lightning grows, and then the field is calm again', () => {
  const solver = new StormSolver();
  solver.reset({ across: 48, up: 32, metal: 1, strike: 0 }, 1);
  for (let i = 0; i < 120; i++) solver.step();
  const calm = solver.read({} as StormState);
  assert.ok(Math.abs(calm.flown - 2 * FLIES) < 1e-6);
  solver.setParams({ strike: 1 });
  let state = solver.read({} as StormState);
  while (state.stage < 3) {
    solver.step();
    state = solver.read(state);
  }
  // It only glides to a stop.
  assert.ok(state.flown - calm.flown < 0.25 * FLIES, `${state.flown - calm.flown}`);
  for (let i = 0; i < 240; i++) solver.step();
  state = solver.read(state);
  assert.ok(state.time > 0.999 && state.tree.length === 0);
  assert.ok(Math.abs(state.outside / calm.outside - 1) < 0.02, `${state.outside} ${calm.outside}`);
});

test('a metal ball in an even field: three times the field at its top, none inside, and a dipole outside', () => {
  const count = 400;
  const ball: Patch[] = Array.from({ length: count }, (_, i) => {
    const y = 1 - (2 * (i + 0.5)) / count;
    const [out, turn] = [Math.sqrt(1 - y * y), i * Math.PI * (3 - Math.sqrt(5))];
    return { at: [out * Math.cos(turn), y, out * Math.sin(turn)], area: (4 * Math.PI) / count };
  });
  const charges = skinCharges(ball);
  assert.ok(Math.abs(charges.reduce((a, b) => a + b, 0)) < 1e-9);
  // Exact: on top of the uniform field comes that of a dipole of strength R³.
  const dipole = charges.reduce((sum, q, i) => sum + q * (ball[i]?.at[1] ?? 0), 0);
  assert.ok(Math.abs(dipole - 1) < 0.02, `${dipole}`);
  // Right outside the skin the field is 4π times the charge on each piece of it.
  const top = (4 * Math.PI * (charges[3] ?? 0)) / (ball[3]?.area ?? 1);
  assert.ok(Math.abs(top / (3 * (ball[3]?.at[1] ?? 0)) - 1) < 0.05, `${top}`);
  for (const place of [
    [0, 0, 0],
    [0.3, 0.5, -0.2],
  ] as Vec3[])
    assert.ok(Math.hypot(...fieldAround(place, ball, charges)) < 0.02);
  const above = fieldAround([0, 2, 0], ball, charges);
  assert.ok(Math.abs(above[1] - 1.25) < 0.005 && Math.hypot(above[0], above[2]) < 0.005, `${above}`);
  const beside = fieldAround([1.5, 0, 0], ball, charges);
  assert.ok(Math.abs(beside[1] - (1 - 1 / 1.5 ** 3)) < 0.01, `${beside}`);
});

test('around the metal airliner the field bends to its skin, and its cabin has none', () => {
  const skin = airlinerSkin();
  const charges = skinCharges(skin);
  assert.ok(Math.abs(charges.reduce((a, b) => a + b, 0)) < 1e-9);
  for (const x of [-0.4, 0, 0.4]) assert.ok(Math.hypot(...fieldAround([x, 0, 0], skin, charges)) < 0.12);
  // It is the strongest at the tip of the fin, and far away it is as if there were no plane.
  assert.ok(fieldAround([-0.8, 0.42, 0], skin, charges)[1] > 1.7);
  assert.ok(Math.abs(fieldAround([0, 4, 0], skin, charges)[1] - 1) < 0.02);
});

test('the rainbow: rays pile up at 42.5° for red and 40.5° for violet, whatever way it is worked out', () => {
  for (const [nm, degrees] of [
    [656, 42.37],
    [405, 40.68],
  ] as const)
    assert.ok(Math.abs(bowAngle(nm) / DEGREE - degrees) < 0.2, `${bowAngle(nm) / DEGREE}`);
  // Following ray after ray finds the same furthest angle as the formula.
  let most = 0;
  for (let b = 0; b < 1; b += 0.0005) most = Math.max(most, throughDrop(b, waterSlows(589)).angle);
  assert.ok(Math.abs(most - bowAngle(589)) < 1e-6);
  // The path that is drawn leaves in the direction that the angles give.
  const { points, way } = throughDrop(0.8, waterSlows(589));
  const [[ax, ay], [bx, by], [cx, cy]] = points as [[number, number], [number, number], [number, number]];
  assert.ok(Math.abs(ay - 0.8) < 1e-9 && Math.abs(Math.hypot(bx, by) - 1) < 1e-9);
  assert.ok(Math.abs(Math.hypot(bx - ax, by - ay) - Math.hypot(cx - bx, cy - by)) < 1e-9);
  assert.ok(way[0] < 0 && way[1] < 0);
});

test('the bow is red outside, violet inside, and dark beyond', () => {
  const light = bowLight();
  const at = (degrees: number) => [0, 1, 2].map((k) => light[Math.round(degrees * 10) * 3 + k] as number);
  const [outer, inner, dark] = [at(42.3), at(40.8), at(46)] as [number[], number[], number[]];
  assert.ok((outer[0] as number) > 2 * (outer[2] as number), `${outer}`);
  assert.ok((inner[2] as number) > (inner[0] as number), `${inner}`);
  assert.ok(Math.max(...dark) < 0.01, `${dark}`);
});

test('milky water: as much of each colour gets through as the exact law says', () => {
  const solver = new TankSolver();
  solver.reset({ milk: 12 }, 4);
  for (let i = 0; i < 5000; i++) solver.step();
  const { endBlue, sideBlue, endRed, sideRed } = solver.read({} as TankState);
  const mean = (from: number, to: number) => {
    let sum = 0;
    for (let nm = from; nm < to; nm++) sum += straight(12, nm) / (to - from);
    return sum;
  };
  // Some scattered light also reaches the end, so a little more arrives than goes straight.
  const [blue, red] = [endBlue / (endBlue + sideBlue), endRed / (endRed + sideRed)];
  assert.ok(blue > mean(400, 490) && blue < mean(400, 490) + 0.1, `${blue} ${mean(400, 490)}`);
  assert.ok(red > mean(600, 700) - 0.01 && red < mean(600, 700) + 0.08, `${red} ${mean(600, 700)}`);
});

test('the sky: air takes the measured share of light, the sky is blue overhead and the low sun is red', () => {
  assert.ok(Math.abs(airTakes(550) - 0.097) < 0.002);
  assert.ok(Math.abs(airOnWay(0, 1, 400) - 1) < 0.01);
  // At the horizon there is about 38 times as much air as overhead (Kasten and Young, 1989).
  assert.ok(Math.abs(airOnWay(0, 0, 400) - 36) < 4, `${airOnWay(0, 0, 400)}`);
  const solver = new SkySolver();
  solver.reset({ sun: 50 * DEGREE, air: 1 }, 1);
  const noon = solver.read({} as SkyState);
  const top = (SKY.rows - 1) * SKY.columns * 3;
  assert.ok((noon.colour[top + 2] as number) > 2 * (noon.colour[top] as number), `${noon.colour.slice(top, top + 3)}`);
  solver.setParams({ sun: 1 * DEGREE });
  const { sun } = solver.read({} as SkyState);
  assert.ok((sun[0] as number) > 2.5 * (sun[1] as number) && (sun[1] as number) > 4 * (sun[2] as number), `${sun}`);
  solver.setParams({ air: 0, sun: 50 * DEGREE });
  assert.ok(Math.max(...solver.read({} as SkyState).colour) === 0);
});

test('a mirror swaps near and far, and a card is swapped only when it was turned sideways', () => {
  assert.deepEqual(wordLooks({ turn: 0, over: 0 }), { swapped: false, upsideDown: false });
  assert.deepEqual(wordLooks({ turn: Math.PI, over: 0 }), { swapped: true, upsideDown: false });
  assert.deepEqual(wordLooks({ turn: 0, over: Math.PI }), { swapped: false, upsideDown: true });
  assert.deepEqual(wordLooks({ turn: Math.PI, over: Math.PI }), { swapped: true, upsideDown: true });
  // Turning keeps the size of things.
  const [x, y, z] = onCard([0.3, -0.4, 1.2], { turn: 0.7, over: 2.1 });
  assert.ok(Math.abs(Math.hypot(x, y, z) - 1.3) < 1e-12);
});
