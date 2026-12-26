import assert from 'node:assert/strict';
import test from 'node:test';
import type { Vec3 } from '../src/index.ts';
import {
  BITS,
  CableSolver,
  type CableState,
  noiseAt,
  RodSolver,
  type RodState,
  readMessage,
  stays,
} from '../src/solvers/fibre.ts';
import { imageOf, images, mirrorPoint, wayOfLight } from '../src/solvers/mirrors.ts';
import {
  brightness,
  CATCH,
  chance,
  ElectronSolver,
  type ElectronState,
  TINY,
  waveOfElectron,
} from '../src/solvers/slits.ts';

const DEGREE = Math.PI / 180;

test('an image lies as far behind the mirror as the thing in front, and light really takes that way', () => {
  const thing: Vec3 = [0.4, 0.3, 1.1];
  assert.deepEqual(
    mirrorPoint(thing, 0).map((v) => Math.round(v * 1e9) / 1e9),
    [0.4, 0.3, -1.1],
  );
  for (const wedge of [90, 60, 45]) {
    // The mirrors open toward +z, one to each side of it.
    const [first, second] = [(90 - wedge / 2) * DEGREE, (90 + wedge / 2) * DEGREE];
    const all = images(first, second);
    assert.equal(all.length, 360 / wedge - 1);
    // No two images are in the same place.
    const places = all.map((by) =>
      imageOf([0.1, 0, 1.4], by)
        .map((v) => v.toFixed(6))
        .join(),
    );
    assert.equal(new Set(places).size, all.length);
  }
  const way = wayOfLight([0.3, 0, 1.2], [-0.2, 0.1, 1.5], [45 * DEGREE, 135 * DEGREE]);
  assert.ok(way && way.length === 4);
  const long = (way as Vec3[])
    .slice(1)
    .reduce((sum, at, i) => sum + Math.hypot(...at.map((v, k) => v - ((way as Vec3[])[i]?.[k] ?? 0))), 0);
  const image = imageOf([0.3, 0, 1.2], [45 * DEGREE, 135 * DEGREE]);
  assert.ok(Math.abs(long - Math.hypot(image[0] + 0.2, image[1] - 0.1, image[2] - 1.5)) < 1e-9);
});

test('a glass rod keeps all light up to the exact angle, and less of it beyond', () => {
  assert.ok(Math.abs(90 - stays(0) / DEGREE - 41.81) < 0.01);
  const keeps = (tilt: number, around: number) => {
    const solver = new RodSolver();
    solver.reset({ tilt, around }, 1);
    return solver.read({} as RodState).keeps;
  };
  for (const around of [0, 1, 2]) {
    assert.equal(keeps(stays(around) - 0.01, around), 1);
    assert.ok(keeps(stays(around) + 0.03, around) < 0.6);
  }
  // Straight at the wall, glass throws back 4 percent.
  assert.ok(Math.abs(keeps(Math.PI / 2, 0) - 0.04) < 1e-9);
});

test('a message under the sea arrives whole with amplifiers close together, and broken with few', () => {
  const send = (apart: number, seed: number) => {
    const solver = new CableSolver();
    solver.reset({ apart, power: 1 }, seed);
    let state = solver.read({} as CableState);
    for (let i = 0; i < 4000 && state.done < BITS.length; i++) {
      solver.step();
      state = solver.read(state);
    }
    return state;
  };
  const good = send(80, 3);
  assert.equal(readMessage(good.arrived), 'HELLO');
  assert.equal(good.wrong, 0);
  assert.ok(send(200, 3).wrong > 2);
  // More decibels at a time need a far stronger amplifier, and its noise grows with it.
  assert.ok(noiseAt({ apart: 200, power: 1 }) > 100 * noiseAt({ apart: 80, power: 1 }));
});

test('stripes: bright where the ways differ by whole waves, dark halfway between', () => {
  const p = { apart: 100e-6, wave: 600e-9, open: 2 };
  const stripe = p.wave / p.apart;
  assert.ok(brightness(0, p) === 1 && brightness(stripe / 2, p) < 1e-3 && brightness(stripe, p) > 0.9);
  // The measured wavelength of electrons at 50 kV is 5.36 picometres.
  assert.ok(Math.abs(waveOfElectron(50e3) / 5.36e-12 - 1) < 0.002);
});

test('one by one, electrons land where the wave is large', () => {
  const solver = new ElectronSolver();
  const settings = { volts: 600, open: 2, watch: 0, rate: 400 };
  solver.reset(settings, 2);
  for (let i = 0; i < 1200; i++) solver.step();
  const { hits, count, stripes } = solver.read({} as ElectronState);
  assert.equal(count, 3000);
  const dark = Array.from(
    { length: count },
    (_, i) => Math.abs(((((((hits[i * 2] as number) * CATCH) / stripes) % 1) + 1) % 1) - 0.5) < 0.1,
  ).filter(Boolean).length;
  assert.ok(dark / count < 0.05, `${dark / count}`);
  assert.ok(chance(stripes / 2, settings) < 1e-3 && chance(stripes / 2, { ...settings, watch: 1 }) > 0.5);
  assert.ok(stripes > CATCH / 8 && stripes < CATCH / 2, `${stripes / CATCH} ${TINY.slit}`);
});
