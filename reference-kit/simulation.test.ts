import test from 'node:test'; import assert from 'node:assert/strict'; import { FixedStepRunner, type Solver } from './simulation.ts';
type P = { B: number }; type S = { x: number[]; v: number[] };
/** Charged particle in uniform B along z, Boris rotation, q/m = 1. */
class Boris implements Solver<P, S> {
  dt = 1 / 240; private s = new Float64Array(7);
  reset(p: P) { this.s.set([0, 0, 0, 1, 0, 0.1, p.B]); }
  setParams(p: Partial<P>) { if (p.B !== undefined) this.s[6] = p.B; }
  step() { const s = this.s, t = s[6] * this.dt / 2, q = 2 * t / (1 + t * t);
    const px = s[3] + s[4] * t, py = s[4] - s[3] * t; s[3] += py * q; s[4] -= px * q;
    for (let i = 0; i < 3; i++) s[i] += s[3 + i] * this.dt; }
  read(o: S) { o.x = [...this.s.slice(0, 3)]; o.v = [...this.s.slice(3, 6)]; return o; }
  snapshot() { return new Uint8Array(this.s.slice().buffer); }
  restore(b: Uint8Array) { this.s.set(new Float64Array(b.slice().buffer)); }
  invariants() { const s = this.s; return { speed2: s[3] ** 2 + s[4] ** 2 + s[5] ** 2 }; }
}
const make = () => { const s = new Boris(); return { s, r: new FixedStepRunner<P, S>(s, { B: 2 }, 1, () => ({ x: [], v: [] })) }; };
const hex = (s: Boris) => Buffer.from(s.snapshot()).toString('hex');
const until = (r: FixedStepRunner<P, S>, tick: number, frame: () => number) => { while (r.tick < tick) { const left = (tick - r.tick) / 240; r.advance(Math.min(frame(), left)); } };

test('state at a tick does not depend on frame rate', () => {
  const a = make(), b = make(); let k = 1;
  until(a.r, 5000, () => 1 / 60); until(b.r, 5000, () => { k = (k * 16807) % 2147483647; return 0.004 + 0.02 * k / 2147483647; });
  assert.equal(a.r.tick, b.r.tick); assert.equal(hex(a.s), hex(b.s));
});
test('seek back and forward reproduces the run, including a parameter change', () => {
  const { s, r } = make(); for (let i = 0; i < 700; i++) r.stepOnce(); r.setParams({ B: 5 }); for (let i = 0; i < 1300; i++) r.stepOnce();
  const end = hex(s); r.seek(333); r.seek(2000); assert.equal(hex(s), end); r.seek(700); r.seek(2000); assert.equal(hex(s), end);
});
test('changing a parameter in the past discards the old future', () => {
  const { s, r } = make(); for (let i = 0; i < 1000; i++) r.stepOnce(); r.seek(500); r.setParams({ B: 9 }); for (let i = 0; i < 500; i++) r.stepOnce();
  const end = hex(s); r.seek(0); r.seek(1000); assert.equal(hex(s), end);
});
test('Boris keeps speed constant', () => {
  const { s, r } = make(); const e = s.invariants().speed2; for (let i = 0; i < 100000; i++) r.stepOnce(); assert.ok(Math.abs(s.invariants().speed2 / e - 1) < 1e-10);
});
test('scrub back, then play forward: logged parameter changes still apply', () => {
  const { s, r } = make(); for (let i = 0; i < 700; i++) r.stepOnce(); r.setParams({ B: 5 }); for (let i = 0; i < 1300; i++) r.stepOnce();
  const end = hex(s); r.seek(333); while (r.tick < 2000) r.stepOnce(); assert.equal(hex(s), end); r.seek(1999); r.seek(2000); assert.equal(hex(s), end);
});
test('after a seek, both view states match the solver', () => {
  const { s, r } = make(); for (let i = 0; i < 1000; i++) r.stepOnce();
  for (const t of [240, 0, 333]) { r.seek(t); const now = s.read({ x: [], v: [] }); assert.deepEqual(r.prev, now); assert.deepEqual(r.curr, now); }
});
test('keeps real time at 24 FPS, and at 4x speed', () => {
  for (const scale of [1, 4]) { const { r } = make(); r.timeScale = scale; for (let i = 0; i < 240; i++) r.advance(1 / 24); assert.ok(Math.abs(r.tick - 2400 * scale) <= 1, `tick ${r.tick}`); }
});
test('a long stall drops time instead of spiralling', () => { const { r } = make(); const a = r.advance(30); assert.ok(r.tick <= 25 && a < 1); });
