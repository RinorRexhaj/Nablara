import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLIES, STORM, StormSolver, type StormState } from '@nablara/sim/lightning';
import { airlinerSkin, fieldAround, skinCharges } from '@nablara/sim/skin';
import { along, CELL, calm, inSlice, REACH, rows, STEP, UNIT } from '../src/plane/field.ts';
import plane, { UP } from '../src/plane/index.ts';
import { jet, middle, thick } from '../src/plane/jet.ts';

const HEIGHT = UP * CELL;
const row = (flown: number, aside = 0) => {
  const all: [x: number, full: number][] = [];
  along(flown, aside, (x, full) => all.push([x, full]));
  return all;
};

test('the field’s arrows stand still over the land while the plane flies on', () => {
  // Twenty seconds in steps of a sixtieth, which is more than ten times the way from one arrow to the next.
  const each = FLIES / 60 / UNIT;
  for (const aside of [0, STEP / 2]) {
    let before = row(0, aside);
    for (let i = 1; i <= 1200; i++) {
      const now = row(i * each, aside);
      // Over the land means: where it stands for the viewer, plus how far the plane has flown.
      const stayed = before.filter(([x]) => now.some(([n]) => Math.abs(n + each - x) < 1e-9));
      const gone = before.filter((one) => !stayed.includes(one));
      assert.ok(gone.length <= 1 && now.length - stayed.length <= 1, `${gone.length} went at once`);
      // One goes only at the back and one comes only in front, and both are too short to be seen by then.
      for (const [x, full] of gone) assert.ok(x < 0 && full < 0.03, `${x} ${full}`);
      const come = now.filter(([n]) => !before.some(([x]) => Math.abs(n + each - x) < 1e-9));
      for (const [x, full] of come) assert.ok(x > 0 && full < 0.03, `${x} ${full}`);
      before = now;
    }
  }
  assert.ok(row(0).length <= Math.ceil((2 * REACH) / STEP));
});

test('one row of arrows goes through the cabin, where metal leaves no field, and no row beside it stands at that height', () => {
  const lines = rows(HEIGHT);
  const cabin = lines.findIndex(({ y, z }) => z === 0 && Math.abs(y - HEIGHT) < 1e-9);
  assert.ok(cabin >= 0);
  for (const { y, z } of lines) if (z) assert.ok(Math.abs(y - HEIGHT) > 0.3, `${y} ${z}`);
  const around = calm(lines, HEIGHT);
  for (let x = -0.6; x <= 0.6; x += 0.05) assert.ok(Math.hypot(...around(cabin, x)) < 0.12, `${x}`);
  // Far in front and behind, it is as if there were no plane.
  for (const x of [-5, -2.95, 2.95, 5])
    for (const n of lines.keys()) assert.ok(Math.abs(around(n, x)[1] - 1) < 0.02, `${n} ${x}`);
});

test('between the places that were worked out, the calm field is right too', () => {
  const lines = rows(HEIGHT);
  const around = calm(lines, HEIGHT);
  const skin = airlinerSkin();
  const charges = skinCharges(skin);
  for (const [n, { y, z }] of lines.entries()) {
    // In the row through the cabin the arrows are inside the skin, where only their being so short counts.
    if (z === 0 && Math.abs(y - HEIGHT) < 1e-9) continue;
    for (let x = -2.93; x < 2.95; x += 0.07) {
      // Right at the tip of the fin the field jumps from one piece of the skin to the next, and the pieces are 0.13 wide.
      if (z === 0 && Math.hypot(x + 0.75, y - HEIGHT - 0.38) < 0.2) continue;
      const [table, exact] = [around(n, x), fieldAround([x, y - HEIGHT, z], skin, charges)];
      const off = Math.hypot(table[0] - exact[0], table[1] - exact[1], table[2] - exact[2]);
      assert.ok(off < 0.03, `row ${n}, ${x.toFixed(2)}: ${off}`);
    }
  }
});

test('in the slice the arrows show the solver’s own field, between its squares too, and none in the cabin', () => {
  const solver = new StormSolver();
  solver.reset({ across: 48, up: UP, metal: 0, strike: 0 }, 1);
  const even = solver.read({} as StormState);
  // Plastic leaves the field as it is: one everywhere, straight up.
  for (const [x, y] of [
    [0.013, 2.5],
    [-3.7, 0.41],
    [3.74, 4.2],
    [0, HEIGHT],
  ] as const) {
    const [u, v, w] = inSlice(even.volts, x, y);
    assert.ok(Math.abs(u) < 1e-9 && Math.abs(v - 1) < 1e-9 && w === 0, `${u} ${v}`);
  }
  solver.reset({ across: 48, up: UP, metal: 1, strike: 0 }, 1);
  const metal = solver.read({} as StormState);
  const nose = (48 - (STORM.wide - 1) / 2) * CELL;
  for (let x = -0.5; x <= 0.5; x += 0.037)
    assert.ok(Math.hypot(...inSlice(metal.volts, nose + x, HEIGHT)) < 0.02, `${x}`);
});

type Shape = ReturnType<typeof jet>['skin'][number];
const corners = (shape: Shape) => {
  const at = shape.getAttribute('position');
  return Array.from({ length: at.count }, (_, i) => [at.getX(i), at.getY(i), at.getZ(i)] as const);
};
/** How far a place is outside the body. Less than 0 is inside. */
const outside = ([x, y, z]: readonly [number, number, number]) => Math.hypot(y - middle(x), z) - thick(x);
/** The parts of a shape that hold together, each as the places of its corners. */
function pieces(shape: Shape) {
  const all = corners(shape);
  const key = (i: number) => (all[i] ?? []).map((v) => Math.round(v * 1e6)).join();
  const up = new Map<string, string>();
  const top = (k: string): string => {
    const next = up.get(k) ?? k;
    return next === k ? k : top(next);
  };
  const index = shape.index;
  const count = index?.count ?? all.length;
  const corner = (i: number) => key(index ? index.getX(i) : i);
  for (let i = 0; i < count; i += 3) for (const n of [1, 2]) up.set(top(corner(i + n)), top(corner(i)));
  const found = new Set(Array.from({ length: count }, (_, i) => top(corner(i))));
  return found.size;
}

test('every part of the plane is joined: wings with their upright tips, tail, engines and glass', () => {
  const { skin, glass } = jet();
  const [body, ...rest] = skin;
  assert.ok(body);
  // The body is closed at both ends.
  const ends = corners(body).map(([x]) => x);
  for (const x of [Math.min(...ends), Math.max(...ends)])
    for (const [a, y, z] of corners(body)) if (a === x) assert.ok(Math.hypot(y - middle(x), z) < 1e-6, `${x}`);
  for (const [n, shape] of rest.entries()) {
    assert.equal(pieces(shape), 1, `part ${n} is in one piece`);
    assert.ok(corners(shape).every((p) => p.every(Number.isFinite)));
  }
  // Two sides of a wing, a tail, and an engine in four parts. Then the fin.
  const sides = [rest.slice(0, 6), rest.slice(6, 12)];
  for (const [wing, tail, hull, nose, cone, mount] of sides as [Shape, Shape, Shape, Shape, Shape, Shape][]) {
    for (const part of [wing, tail]) {
      // The first row goes all the way round, and lies in the skin of the body.
      for (const p of corners(part).slice(0, 21)) assert.ok(outside(p) < 0 && outside(p) > -0.01, `${outside(p)}`);
    }
    const tips = corners(wing);
    assert.ok(Math.max(...tips.map(([, y]) => y)) > 0.15, 'the upright tip belongs to the wing');
    // The mount starts inside the engine's wall and ends inside the wing.
    const [low, high] = [(at: number[]) => Math.min(...at), (at: number[]) => Math.max(...at)];
    const ups = corners(mount).map(([, y]) => y);
    const z = Math.abs(corners(mount)[0]?.[2] ?? 0);
    const above = tips.filter((p) => Math.abs(Math.abs(p[2]) - z) < 0.06).map(([, y]) => y);
    assert.ok(high(ups) > low(above) && high(ups) < high(above), `${high(ups)} ${low(above)} ${high(above)}`);
    assert.ok(low(ups) < high(corners(hull).map(([, y]) => y)));
    assert.ok(nose && cone);
  }
  for (const p of corners(rest[12] as Shape).slice(0, 21)) assert.ok(outside(p) < 0 && outside(p) > -0.01);
  // The glass lies on the skin: never under it, and never so far out that it floats.
  for (const pane of glass) for (const p of corners(pane)) assert.ok(outside(p) > 0.0004 && outside(p) < 0.0012);
});

test('the drawn plane has the outline that the solver works with', () => {
  const { skin } = jet();
  const all = skin.flatMap(corners);
  const [most, least] = [0, 1, 2].reduce<[number[], number[]]>(
    ([a, b], k) => [
      [...a, Math.max(...all.map((p) => p[k] ?? 0))],
      [...b, Math.min(...all.map((p) => p[k] ?? 0))],
    ],
    [[], []],
  ) as [[number, number, number], [number, number, number]];
  const patches = airlinerSkin();
  for (const { at, area } of patches) {
    const slack = 0.6 * Math.sqrt(area);
    for (const k of [0, 1, 2] as const) assert.ok(at[k] < most[k] + slack && at[k] > least[k] - slack, `${at}`);
    // Every piece of the solver's skin lies on or in the drawn one.
    const near = Math.min(...all.map((p) => Math.hypot(p[0] - at[0], p[1] - at[1], p[2] - at[2])));
    assert.ok(near < 0.2, `${at.map((v) => v.toFixed(2))}: ${near}`);
  }
  const reach = (k: 0 | 2) => Math.max(...patches.map(({ at }) => at[k]));
  assert.ok(Math.abs(reach(2) - most[2]) < 0.1 && Math.abs(reach(0) - most[0]) < 0.1);
});

test('the time label names the slow lightning at every moment of it, and real time before and after', () => {
  const { timeLabel } = plane.world;
  assert.ok(typeof timeLabel === 'function');
  const solver = plane.world.solver();
  solver.reset({ ...plane.world.start, strike: 1 }, 3);
  const seen = new Set<string>();
  for (let i = 0; i < 1500; i++) {
    const state = solver.read({} as StormState);
    const says: string = timeLabel(state, 0);
    assert.equal(says, state.stage === 1 || state.stage === 2 ? '100 to 400 times slower' : 'Real time');
    seen.add(says);
    solver.step();
  }
  assert.equal(seen.size, 2);
});
