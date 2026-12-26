import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as artery from '../src/solvers/artery.ts';
import * as ear from '../src/solvers/inner-ear.ts';

const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got - want) <= Math.abs(want) * share, `${what}: ${got} instead of ${want}`);

test('liquid in a pipe settles to the flow of Hagen and Poiseuille: 16 times less at half the width', () => {
  const settled = (radius: number) => {
    const u = new Float64Array(artery.LAYERS);
    for (let i = 0; i < 4000; i++) artery.drag(u, radius, 400, 1e-3);
    return artery.flowOf(u, radius);
  };
  near(settled(1.5e-3), artery.steady(1.5e-3, 400), 5e-3, 'flow');
  near(settled(1.5e-3) / settled(0.75e-3), 16, 1e-6, 'half the width');
});

test('it speeds up as the exact answer says', () => {
  const [radius, drop] = [1.5e-3, 400];
  const u = new Float64Array(96);
  const fastest = (drop * radius ** 2) / (4 * artery.STICKY);
  const dt = 2e-4;
  for (let i = 1; i <= 500; i++) {
    artery.drag(u, radius, drop, dt);
    if (i % 100) continue;
    // Szymanski's series, with the first zeros of the Bessel function J0 and the values of J1 there.
    const t = (artery.STICKY / artery.DENSITY) * ((i * dt) / radius ** 2);
    const terms = [
      [2.404826, 0.519147],
      [5.520078, -0.340265],
      [8.653728, 0.271452],
      [11.791534, -0.232461],
    ] as const;
    const series = terms.reduce(
      (sum, [zero, value]) => sum + (8 / (zero ** 3 * value)) * Math.exp(-zero * zero * t),
      0,
    );
    near((u[0] ?? 0) / fastest, 1 - series, 0.01, `after ${i * dt} s`);
  }
});

test('a narrow artery is enough at rest long after it has become too little on the stairs', () => {
  near(artery.most(1), artery.RESERVE, 0.01, 'healthy');
  // As measured: half the width still allows almost everything, and rest suffers only beyond about 70 to 80%.
  assert.ok(artery.most(0.5) > artery.STAIRS && artery.most(0.35) < artery.STAIRS);
  assert.ok(artery.most(0.3) > 1 && artery.most(0.18) < 1);
  for (const [narrow, stairs, enough] of [
    [0.7, 0, true],
    [0.7, 1, false],
    [0.3, 1, true],
    [0.85, 0, false],
  ] as const) {
    const solver = new artery.HeartSolver();
    solver.reset({ narrow, stairs, stent: 0 }, 1);
    for (let i = 0; i < 30 * 120; i++) solver.step();
    const s = solver.read({} as artery.HeartState);
    assert.equal(s.flow > 0.93 * s.need, enough, `${narrow} ${stairs}: ${s.flow} of ${s.need}`);
  }
});

test('the flap in the inner ear answers a sudden turn as the exact solution says', () => {
  const speed = 1.5;
  let [lag, rate] = [0, -speed]; // the ring starts at once, and the liquid stays behind
  const [b, k] = [1 / ear.SHORT, 1 / (ear.SHORT * ear.FLAP)];
  const root = Math.sqrt(b * b - 4 * k);
  const dt = 1 / 240;
  for (let i = 1; i <= 240 * 12; i++) {
    [lag, rate] = ear.sway(lag, rate, 0, ear.FLAP, dt);
    const t = i * dt;
    const exact = (-speed / root) * (Math.exp(((-b + root) / 2) * t) - Math.exp(((-b - root) / 2) * t));
    near(lag, exact, 1e-9, `after ${t} s`);
  }
  near(ear.reported(lag), speed * Math.exp(-12 / ear.FLAP), 0.01, 'after twelve seconds');
});

test('a pilot does not feel a slow roll, and feels the way back as a lean to the other side', () => {
  const solver = new ear.PilotSolver();
  const degree = Math.PI / 180;
  solver.reset({ lean: 1, roll: 1.5 * degree }, 1);
  for (let i = 0; i < 25 * 240; i++) solver.step();
  let s = solver.read({} as ear.PilotState);
  near(s.bank / degree, 30, 0.02, 'lean');
  assert.equal(s.felt, 0);
  solver.setParams({ lean: 0, roll: 10 * degree });
  for (let i = 0; i < 5 * 240; i++) solver.step();
  s = solver.read({} as ear.PilotState);
  assert.ok(Math.abs(s.bank) < degree && s.felt < -15 * degree, `${s.bank} ${s.felt}`);
});
