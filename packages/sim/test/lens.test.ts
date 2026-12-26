import assert from 'node:assert/strict';
import test from 'node:test';
import { mirrored, refract, unit } from '../src/optics.ts';
import {
  EYE,
  EYE_LENGTH,
  EYE_STRENGTH,
  GLASS,
  GLASSES_GAP,
  GlassesSolver,
  type GlassesState,
  LENS_RADIUS,
  LensSolver,
  type LensState,
  throughLens,
} from '../src/solvers/lens.ts';

const lens = (strength: number, screen: number, lamp = 0) => {
  const solver = new LensSolver();
  solver.reset({ strength, screen, lamp }, 1);
  return solver.read({} as LensState);
};
const eye = (longer: number, glasses: number, distance = 1e4, reserve = 0) => {
  const solver = new GlassesSolver();
  solver.reset({ longer, glasses, distance, reserve }, 1);
  return solver.read({} as GlassesState);
};

test('light bends by Snell’s law, and none gets out of glass at a flat angle', () => {
  const normal = [0, 1, 0] as const;
  for (const degrees of [10, 40, 75]) {
    const angle = (degrees * Math.PI) / 180;
    const out = refract([Math.sin(angle), -Math.cos(angle), 0], normal, 1.5);
    assert.ok(out && Math.abs((out[0] * 1.5) / Math.sin(angle) - 1) < 1e-12);
  }
  assert.equal(refract(unit([1, -0.8, 0]), normal, 1 / 1.5), null);
  assert.ok(Math.abs(mirrored(1, 1.5)[0] - 0.04) < 1e-12, 'glass throws back 4% of light that meets it straight on');
});

test('light from far away meets where the lens maker’s rule says: at one metre over the strength', () => {
  for (const strength of [3, 5, 8, -4]) {
    // A ray near the middle. Those near the edge meet a little earlier, as in every lens with round sides.
    const ray = (y: number) => throughLens([-0.3, y, 0], [1, 0, 0], strength, LENS_RADIUS);
    const { hits, way } = ray(0.002);
    const [x = 0, y = 0] = hits[1] ?? [];
    const meets = x - (y * way[0]) / way[1];
    const [front, back] = ray(1e-6).hits.map(([x]) => x) as [number, number];
    const thick = back - front;
    const round = (2 * (GLASS - 1)) / strength; // radius of both sides
    const exact = 1 / ((GLASS - 1) * (2 / round - ((GLASS - 1) * thick) / (GLASS * round ** 2)));
    const from = back - (exact * (GLASS - 1) * thick) / (GLASS * round); // a thick lens counts from here
    assert.ok(Math.abs((meets - from) / exact - 1) < 0.001, `${strength}: ${meets - from} instead of ${exact}`);
  }
});

test('a lamp close by needs a stronger lens: 1/lamp + 1/screen', () => {
  assert.ok(lens(7.5, 0.2, 0.4).spot < 0.004);
  assert.ok(lens(5, 0.2, 0.4).spot > 0.02);
});

test('a normal eye sees far things sharply, and a longer one needs glasses of one certain strength', () => {
  assert.ok(eye(0, 0).blur < 1e-6);
  const longer = 1e-3;
  const tooMuch = EYE_STRENGTH - EYE / (EYE_LENGTH + longer); // dioptres
  const exact = -tooMuch / (1 - GLASSES_GAP * tooMuch); // the glasses stand a little in front of the eye
  const best = Array.from({ length: 81 }, (_, i) => -i / 20).sort(
    (a, b) => eye(longer, a).blur - eye(longer, b).blur,
  )[0];
  assert.ok(Math.abs((best as number) - exact) < 0.2, `${best} instead of ${exact}`);
  assert.ok(eye(longer, 0).blur > 0.01);
  assert.ok(Math.abs(eye(longer, 0).focus - EYE_LENGTH) < 1e-6);
});

test('the lens inside the eye adds what a near thing needs, as long as it can', () => {
  assert.ok(Math.abs(eye(0, 0, 0.35, 8).effort - 1 / (0.35 + GLASSES_GAP)) < 0.25);
  assert.ok(eye(0, 0, 0.35, 8).blur < 4e-4);
  assert.ok(eye(0, 0, 0.35, 1).blur > 0.004);
});
