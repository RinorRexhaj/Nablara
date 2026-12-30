import assert from 'node:assert/strict';
import test from 'node:test';
import { LabModel } from '@nablara/lab/model';
import { repaint, sky } from '@nablara/scene/pieces';
import { Sea } from '@nablara/scene/sea';
import { rowHeight, SKY, SkySolver, type SkyState } from '@nablara/sim/sky';
import { type BufferAttribute, Color, type DataTexture } from 'three';
import { sandAt } from '../src/bluesky/beach.ts';
import world from '../src/bluesky/index.ts';
import { lightNow, seen } from '../src/bluesky/light.ts';
import { EYES, ROUGH, TOWARD, WAVES } from '../src/bluesky/size.ts';

const DEGREE = Math.PI / 180;
const look = (high: number, air: number) => {
  const solver = new SkySolver();
  solver.reset({ sun: high * DEGREE, air }, 1);
  const s = solver.read({} as SkyState);
  return { s, ...seen(s, high * DEGREE, TOWARD) };
};

/** Places of the solver's grid: row and column. */
const PLACES = [
  [0, 0],
  [2, 0],
  [5, 3],
  [6, 8],
  [13, 0],
  [1, 16],
] as const;
/** The colours that the lab drew before it had a sea: the sun, and the sky at those places. Heights of the sun, and then how much air. */
const BEFORE: readonly (readonly [number, number, readonly number[], readonly (readonly number[])[]])[] = [
  [
    0,
    1,
    [1, 0.223, 0],
    [
      [0.8548, 0.5265, 0],
      [0.691, 0.6088, 0.2644],
      [0.2715, 0.2787, 0.2175],
      [0.1418, 0.1462, 0.1157],
      [0.0725, 0.0784, 0.0712],
      [0.5667, 0.2382, 0],
    ],
  ],
  [
    5,
    1,
    [1, 0.6044, 0.1335],
    [
      [0.9167, 0.8366, 0.3635],
      [0.7255, 0.7836, 0.6269],
      [0.2987, 0.4038, 0.4372],
      [0.1563, 0.2224, 0.2545],
      [0.0801, 0.1199, 0.1532],
      [0.8527, 0.8097, 0.4186],
    ],
  ],
  [
    30,
    1,
    [1, 0.9085, 0.6889],
    [
      [0.9217, 0.9305, 0.8763],
      [0.717, 0.8496, 0.8972],
      [0.3275, 0.502, 0.6999],
      [0.174, 0.2884, 0.4578],
      [0.1048, 0.1822, 0.3245],
      [0.8569, 0.9093, 0.8865],
    ],
  ],
  [
    90,
    1,
    [1, 0.9536, 0.8299],
    [
      [0.8682, 0.8916, 0.8637],
      [0.618, 0.7738, 0.8594],
      [0.3021, 0.4751, 0.698],
      [0.2637, 0.426, 0.6579],
      [0.2172, 0.364, 0.6112],
      [0.7921, 0.8671, 0.8733],
    ],
  ],
  [
    0,
    4,
    [1, 0, 0.0338],
    [
      [0.054, 0, 0.0012],
      [0.563, 0.1672, 0],
      [0.4502, 0.3031, 0.0727],
      [0.2571, 0.1776, 0.0563],
      [0.159, 0.1327, 0.0784],
      [0.0126, 0, 0.0003],
    ],
  ],
  [
    5,
    4,
    [1, 0.1845, 0],
    [
      [0.6031, 0.1557, 0],
      [0.8382, 0.4421, 0],
      [0.6315, 0.4975, 0.144],
      [0.3962, 0.3172, 0.1149],
      [0.2423, 0.2257, 0.1414],
      [0.6427, 0.1775, 0],
    ],
  ],
  [
    30,
    4,
    [1, 0.6731, 0.214],
    [
      [0.9072, 0.7931, 0.383],
      [0.9205, 0.8614, 0.4924],
      [0.7135, 0.7809, 0.6487],
      [0.4652, 0.556, 0.4757],
      [0.3219, 0.4361, 0.4655],
      [0.9132, 0.8087, 0.4017],
    ],
  ],
  [
    90,
    4,
    [1, 0.8219, 0.4706],
    [
      [0.8799, 0.8193, 0.6089],
      [0.8702, 0.8496, 0.6724],
      [0.6862, 0.796, 0.7796],
      [0.6404, 0.7742, 0.7948],
      [0.583, 0.7593, 0.8598],
      [0.8863, 0.833, 0.6295],
    ],
  ],
];
const same = (color: Color, wanted: readonly number[], near: number, what: string) =>
  assert.ok(
    color.toArray().every((v, n) => Math.abs(v - Math.max(0, wanted[n] as number)) < near),
    `${what}: ${color.toArray().map((v) => v.toFixed(3))} instead of ${wanted}`,
  );

test('sun and sky have the same colours as before the sea came, with air and with four times as much', () => {
  for (const [high, air, sun, places] of BEFORE) {
    const now = look(high, air);
    same(now.sun, sun, 0.001, `sun at ${high}°, air ${air}`);
    for (const [i, [row, column]] of PLACES.entries())
      same(
        now.heaven(rowHeight(row), TOWARD + (2 * Math.PI * column) / SKY.columns),
        places[i] as readonly number[],
        0.001,
        `sky at ${high}°, air ${air}, place ${row}, ${column}`,
      );
  }
});

test('without air the sky is black and the sun white, at every height, and beach and sea still get sunlight', () => {
  for (const high of [0, 5, 30, 90]) {
    const { heaven, sun, straight, around, shown } = look(high, 0);
    same(sun, [1, 1, 1], 1e-9, 'sun');
    for (const up of [0, 0.4, 1.5]) for (const round of [0, 2, 5]) same(heaven(up, round), [0, 0, 0], 1e-9, 'sky');
    assert.deepEqual([...around], [0, 0, 0]);
    if (high > 4) assert.ok(shown(straight).r > 0.3);
  }
});

test('the sky that is drawn and the one that the sea mirrors are both the solver’s', () => {
  const black = () => new Color(0);
  const dome = sky(new Color(0), black);
  const sea = new Sea({ unit: 1, waves: WAVES, roughness: ROUGH, sun: [0, 1, 0], heaven: black, haze: new Color(0) });
  const dark = new Color(0);
  for (const air of [1, 0, 4])
    for (const high of [0, 5, 30, 90]) {
      const { heaven } = look(high, air);
      repaint(dome, heaven);
      const { position: at, color: paint } = dome.geometry.attributes as Record<string, BufferAttribute>;
      for (let i = 0; at && paint && i < at.count; i += 7) {
        const [x, y, z] = [at.getX(i), at.getY(i), at.getZ(i)];
        if (y < 0) continue;
        const wanted = heaven(Math.atan2(y, Math.hypot(x, z)), Math.atan2(z, x));
        same(
          new Color(paint.getX(i), paint.getY(i), paint.getZ(i)),
          wanted.toArray(),
          1e-6,
          `sky, ${high}°, air ${air}`,
        );
      }
      sea.shine({ sun: [0, 1, 0], heaven, sunlight: dark, deep: dark, through: dark, foam: 0 });
      // Its picture is round, straight up in the middle, and holds roots.
      const { data, width } = (sea.material.uniforms.sky as { value: DataTexture }).value.image as {
        data: Uint8Array;
        width: number;
      };
      for (let j = 1; j < width; j += 5)
        for (let i = 1; i < width; i += 5) {
          const [x, z] = [((i + 0.5) / width) * 2 - 1, ((j + 0.5) / width) * 2 - 1];
          const far = Math.hypot(x, z);
          if (far > 0.97) continue;
          const k = 4 * (j * width + i);
          const mirrored = new Color(
            ...([0, 1, 2].map((n) => ((data[k + n] as number) / 255) ** 2) as [number, number, number]),
          );
          same(
            mirrored,
            heaven(Math.PI / 2 - 2 * Math.atan(far), Math.atan2(z, x)).toArray(),
            0.006,
            `mirror, ${high}°, air ${air}`,
          );
        }
    }
});

test('after a change, the scene never keeps the mixture of old and new light that a frame can show', () => {
  const model = new LabModel(world.world);
  const light = () => lightNow(model.now, model.getStatus().params);
  for (let i = 0; i < 20; i++) model.advance(1 / 240);
  for (const change of [{ air: 0 }, { air: 4 }, { sun: 0.02 }, { air: 0 }, { sun: 1 }]) {
    model.change(change);
    const wanted = light();
    const seenMeanwhile = Array.from({ length: 12 }, () => {
      model.advance(1 / 240);
      return light();
    });
    assert.ok(seenMeanwhile.some((now) => now !== wanted) || change.sun === 1, JSON.stringify(change));
    assert.equal(seenMeanwhile.at(-1), wanted);
  }
});

test('the beach is dry in the middle, ends under water on every side, and the camera stays over both', () => {
  let highest = 0;
  for (let x = -12; x <= 12; x += 0.2) for (let z = -9; z <= 9; z += 0.2) highest = Math.max(highest, sandAt(x, z));
  const crest = WAVES.reduce((sum, { size }) => sum + size, 0);
  const { middle, views } = world.world;
  assert.ok(sandAt(0, 0) > (2 * crest) / 3, `${sandAt(0, 0)} m, waves of ${crest} m`);
  assert.equal(middle?.[1], EYES);
  assert.ok(EYES > highest + 0.5 && EYES > crest + 0.5);
  for (let turn = 0; turn < 6.3; turn += 0.1)
    assert.ok(sandAt(1.6 * 6.4 * Math.cos(turn), 1.6 * 4.6 * Math.sin(turn)) < -0.35);
  assert.deepEqual(
    views.map(({ name }) => name),
    ['On the beach', 'Look at the sun'],
  );
});
