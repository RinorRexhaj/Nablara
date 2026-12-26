import assert from 'node:assert/strict';
import { test } from 'node:test';
import * as ct from '../src/solvers/ct.ts';
import * as mri from '../src/solvers/mri.ts';

const near = (got: number, want: number, share: number, what: string) =>
  assert.ok(Math.abs(got - want) <= Math.abs(want) * share, `${what}: ${got} instead of ${want}`);

test('protons tip over as Rabi’s formula says, on the right frequency and beside it', () => {
  const [field, dt] = [1.5, 2e-10];
  for (const beside of [0, 1.5e6, 4e6, 10e6]) {
    const radio = field * mri.PER_TESLA + beside;
    const m = [0, 1, 0];
    let turn = 0;
    for (let i = 0; i < 500; i++) {
      const middle = turn + Math.PI * radio * dt;
      mri.spin(m, 0, mri.WAVE * Math.cos(middle), field, mri.WAVE * Math.sin(middle), dt);
      turn += 2 * Math.PI * radio * dt;
    }
    const nutation = mri.PER_TESLA * mri.WAVE;
    const whole = Math.hypot(nutation, beside);
    const up = 1 - 2 * (nutation / whole) ** 2 * Math.sin(Math.PI * whole * 1e-7) ** 2;
    assert.ok(Math.abs((m[1] ?? 0) - up) < 0.02, `${beside}: ${m[1]} instead of ${up}`);
    near(Math.hypot(...m), 1, 1e-10, 'length');
  }
});

test('in an uneven magnet, the radio wave picks out one proton', () => {
  const solver = new mri.ProtonSolver();
  solver.reset({ radio: mri.fieldAt(6, 1) * mri.PER_TESLA, uneven: 1, pulse: 0 }, 1);
  solver.setParams({ pulse: 1 });
  for (let i = 0; i < 500; i++) solver.step();
  const { m } = solver.read({} as mri.ProtonState);
  const tips = Array.from({ length: mri.PROTONS }, (_, i) => (mri.tipOf(m, i) * 180) / Math.PI);
  assert.ok((tips[6] ?? 0) > 70 && tips.slice(0, 6).every((tip) => tip < 20), tips.join(' '));
});

test('all echoes together give back the slice exactly', () => {
  const truth = mri.perfect(4, 0.1);
  const empty = () => new Float64Array(mri.SIDE ** 2);
  const [real, imaginary, echo] = [empty(), empty(), empty()];
  for (let n = 0; n < mri.SIDE; n++) mri.addLine(truth, mri.lineAt(n), real, imaginary, echo, null);
  const worst = truth.reduce((most, v, k) => Math.max(most, Math.hypot(v - (real[k] ?? 0), imaginary[k] ?? 0)), 0);
  assert.ok(worst < 1e-10, `${worst}`);
});

test('the two waiting times decide what is bright', () => {
  const bright = (tissue: 'white' | 'grey' | 'fluid' | 'swelling', pause: number, wait: number) =>
    mri.brightness(tissue, pause, wait);
  // Short times: white, grey, fluid. Long times: the other way round. The swelling hides in the first.
  assert.ok(
    bright('white', 0.6, 0.015) > bright('grey', 0.6, 0.015) &&
      bright('grey', 0.6, 0.015) > 1.5 * bright('fluid', 0.6, 0.015),
  );
  assert.ok(bright('fluid', 4, 0.1) > bright('grey', 4, 0.1) && bright('grey', 4, 0.1) > bright('white', 4, 0.1));
  near(bright('swelling', 0.6, 0.015) / bright('white', 0.6, 0.015), 1, 0.1, 'swelling, short');
  assert.ok(bright('swelling', 4, 0.1) > 2 * bright('white', 4, 0.1));
});

test('the shadow of an ellipse is as long as the way through it', () => {
  const things = [{ x: 0.1, y: -0.2, a: 0.5, b: 0.3, lean: 0.4, more: 2 }];
  for (const [angle, off] of [
    [0.3, 0.05],
    [1.2, -0.3],
    [2.5, 0.1],
  ] as const) {
    let sum = 0;
    const n = 20000;
    for (let i = 0; i < n; i++) {
      const along = ((i + 0.5) / n) * 4 - 2;
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      sum += (ct.thickness(things, off * c - along * s, off * s + along * c) * 4) / n;
    }
    assert.ok(Math.abs(sum - ct.shadow(things, angle, off)) < 1e-3, `${sum} ${ct.shadow(things, angle, off)}`);
  }
});

test('sharpened shadows give back how dense a disc is', () => {
  const disc = [{ x: 0.1, y: 0.05, a: 0.5, b: 0.5, more: 0.7 }];
  const picture = new Float64Array(ct.SIDE ** 2);
  const out = new Float64Array(ct.EYES);
  const n = 180;
  for (let k = 0; k < n; k++) {
    const angle = (Math.PI * k) / n;
    const line = Array.from({ length: ct.EYES }, (_, i) =>
      ct.shadow(disc, angle, (i - (ct.EYES - 1) / 2) * (2 / ct.SIDE)),
    );
    ct.sharpen(line, out);
    ct.smear(picture, out, angle, Math.PI / n);
  }
  const mean = (from: number, to: number) => {
    let [sum, count] = [0, 0];
    for (let j = 0; j < ct.SIDE; j++)
      for (let i = 0; i < ct.SIDE; i++) {
        const r = Math.hypot(((i + 0.5) / ct.SIDE) * 2 - 1.1, ((j + 0.5) / ct.SIDE) * 2 - 1.05);
        if (r < from || r > to) continue;
        sum += picture[j * ct.SIDE + i] ?? 0;
        count++;
      }
    return sum / count;
  };
  near(mean(0, 0.45), 0.7, 0.01, 'inside');
  assert.ok(Math.abs(mean(0.56, 0.7)) < 0.02, `outside ${mean(0.56, 0.7)}`);
});

test('four times the radiation halves the grain', () => {
  const grain = (dose: number) => {
    const run = (seed: number) => {
      const solver = new ct.ChestSolver();
      solver.reset({ directions: 120, dose }, seed);
      for (let i = 0; i < ct.HALF + 5; i++) solver.step();
      return solver.read({} as ct.ChestState).picture;
    };
    const [a, b] = [run(1), run(2)];
    return Math.sqrt(a.reduce((sum, v, k) => sum + (v - (b[k] ?? 0)) ** 2, 0) / 2 / a.length);
  };
  near(grain(24) / grain(96), 2, 0.05, 'grain');
  // At ordinary doses so little gets through the spine that the grain there is worse than this law says, but not by much.
  const ordinary = grain(1.5) / grain(6);
  assert.ok(ordinary > 2 && ordinary < 2.4, `${ordinary}`);
});
