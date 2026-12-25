import test from 'node:test'; import assert from 'node:assert/strict';
import { AIR_TOP, EARTH_R, ParticleSolver, START_L, gyroRadius, type Params, type State } from './solver.ts';
const blank = (): State => ({ x: [0, 0, 0], v: [0, 0, 0], status: 'flying' });
const chamber = (o: Partial<Params> = {}): Params => ({ place: 'chamber', field: 1e-3, speed: 1e4, aim: 90, sign: 1, ...o });
const earth = (aim: number): Params => ({ place: 'earth', field: 0, speed: 5.6e7, aim, sign: 1 });

test('chamber: radius matches theory within 0.1% at the slider corners', () => {
  for (const field of [5e-4, 2e-3]) for (const speed of [5e3, 1.5e4]) for (const sign of [1, -1] as const) {
    const p = chamber({ field, speed, sign }), s = new ParticleSolver('chamber'), o = blank(), r = gyroRadius(p, field); s.reset(p);
    for (let i = 0; i < 4000; i++) { s.step(); s.read(o); assert.ok(Math.abs(Math.hypot(o.x[1], o.x[2]) / r - 1) < 1e-3); }
  }
});
test('aiming along the field gives a straight line', () => {
  const s = new ParticleSolver('chamber'), o = blank(); s.reset(chamber({ aim: 0 }));
  while (s.read(o).status === 'flying') s.step(); assert.ok(Math.hypot(o.x[1], o.x[2]) < 1e-12);
});
const fly = (aim: number, seconds: number, speed = 5.6e7) => {
  const s = new ParticleSolver('earth'), o = blank(); s.reset({ ...earth(aim), speed }); let top = 0, low = 0;
  for (let i = 0; i * s.dt < seconds && s.read(o).status === 'flying'; i++) { s.step(); top = Math.max(top, o.x[1]); low = Math.min(low, o.x[1]); }
  return { s, o, top, low };
};
test('Earth: speed never changes, and a wide aim bounces between both hemispheres', () => {
  const { s, o, top, low } = fly(45, 10); assert.equal(o.status, 'flying');
  assert.ok(Math.abs(s.invariants().speed / 5.6e7 - 1) < 1e-10); assert.ok(Math.abs(top / -low - 1) < 0.05);
});
test('Earth: the escape cone approaches theory as the spiral gets tighter', () => {
  const c2 = AIR_TOP / START_L, edge = Math.asin(Math.sqrt(c2 ** 3 / Math.sqrt(4 - 3 * c2))) * 180 / Math.PI;
  const widest = (speed: number) => { let a = 0; while (fly(a + 0.5, 0.8 * 5.6e7 / speed, speed).o.status === 'air') a += 0.5; return a; };
  const errors = [5.6e7, 2.8e7, 5.6e6].map(v => Math.abs(widest(v) - edge));
  console.log('theory', edge.toFixed(1), 'errors at full, half and a tenth of the speed', errors.map(e => e.toFixed(1)).join(' '));
  assert.ok(errors[1] < errors[0] && errors[2] < errors[1] && errors[2] < 0.6);
});
