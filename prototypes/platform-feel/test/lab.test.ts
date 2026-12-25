import test from 'node:test'; import assert from 'node:assert/strict';
import { EARTH_R, Q_OVER_M, fieldAt, type Params } from '../../charged-particle/solver.ts';
import { GOALS, Lab1, describe } from '../src/lab/model.ts';
import { Fleet } from '../src/scene/fleet.ts';
const P = { place: 'earth' } as Params, FRAME = 1 / 60;

test('turned paths still obey the law: the push measured from the path matches charge x speed x field', () => {
  const f = new Fleet(6, i => ({ aim: 20 + i * 25, lon: i * 1.1, wait: 0 }), 99);
  for (let k = 0; k < 40; k++) f.advance(FRAME, 4);
  const before = f.flyers.map(x => [...x.vel]), at = f.flyers.map(x => [...x.pos]), dt = 3e-5;
  for (const x of f.flyers) x.runner.stepOnce(); f.advance(0, 1); // one solver step, then read
  f.flyers.forEach((x, i) => {
    const b = fieldAt(P, at[i][0] * EARTH_R, at[i][1] * EARTH_R, at[i][2] * EARTH_R, [0, 0, 0]), v = before[i], a = [v[1] * b[2] - v[2] * b[1], v[2] * b[0] - v[0] * b[2], v[0] * b[1] - v[1] * b[0]].map(c => c * Q_OVER_M);
    const seen = x.vel.map((c, k) => (c - v[k]) / dt), miss = Math.hypot(...seen.map((c, k) => c - a[k])) / Math.hypot(...a); assert.ok(miss < 0.02, `particle ${i} is off by ${miss}`);
  });
});
test('aims near the lines reach the air, on both sides, between 50 and 60 degrees from the equator', () => {
  const lat: number[] = [], f = new Fleet(24, i => i < 24 && lat.length < 24 ? { aim: i % 2 ? 180 - i / 4 : i / 4, lon: i, wait: 0 } : null, 99);
  f.onLand = (_, p) => lat.push(Math.asin(p[1] / Math.hypot(...p)) * 180 / Math.PI); for (let k = 0; k < 360; k++) f.advance(FRAME, 4);
  assert.ok(lat.some(l => l > 50 && l < 60) && lat.some(l => l < -50 && l > -60)); assert.ok(lat.every(l => Math.abs(l) > 50 && Math.abs(l) < 60), lat.map(l => l.toFixed(1)).join(' '));
});
const play = (lab: Lab1, seconds: number) => { for (let t = 0; t < seconds; t += FRAME) lab.advance(FRAME, () => {}); };
test('every goal can be reached with the controls on the page', () => {
  const lab = new Lab1(); lab.set({ aim: 0 }); play(lab, 2); lab.set({ aim: 90 }); play(lab, 2); lab.set({ aim: 60, field: 2e-3, speed: 5e3 }); play(lab, 2); assert.deepEqual([...lab.done].sort(), GOALS.idea.map(g => g.id).sort());
  lab.setPart('world'); play(lab, 10); assert.ok(lab.done.has('bounce')); assert.match(describe(lab), /bounced back/); lab.set({ aim: 5 }); play(lab, 6); assert.ok(lab.done.has('aurora')); assert.match(describe(lab), /glows/); assert.ok(lab.partDone('world'));
});
