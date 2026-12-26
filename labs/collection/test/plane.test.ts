import assert from 'node:assert/strict';
import { test } from 'node:test';
import { FLIES, STORM, StormSolver, type StormState } from '@nablara/sim/lightning';
import { airlinerSkin, fieldAround, skinCharges } from '@nablara/sim/skin';
import { along, CELL, calm, inSlice, REACH, rows, STEP, UNIT } from '../src/plane/field.ts';
import { UP } from '../src/plane/index.ts';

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
