import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { LabModel } from '@nablara/lab/model';
import { Orb, repaint, sky } from '@nablara/scene/pieces';
import { Sea } from '@nablara/scene/sea';
import { SkySolver, type SkyState } from '@nablara/sim/sky';
import { type BufferAttribute, Color, type DataTexture, type Material, type Mesh } from 'three';
import world from '../src/bluesky/index.ts';
import { lightNow, seen } from '../src/bluesky/light.ts';
import { EYES, PALM, ROUGH, TOWARD, WAVES } from '../src/bluesky/size.ts';
import { sandAt } from '../src/shared/beach.ts';
import { BREAKS, EDGE, EVERY, REACH, runUp, swellAt } from '../src/shared/shore.ts';

const DEGREE = Math.PI / 180;
const look = (high: number, air: number, toward = TOWARD) => {
  const solver = new SkySolver();
  solver.reset({ sun: high * DEGREE, air }, 1);
  const s = solver.read({} as SkyState);
  return { s, ...seen(s, high * DEGREE, toward) };
};

const same = (color: Color, wanted: readonly number[], near: number, what: string) =>
  assert.ok(
    color.toArray().every((v, n) => Math.abs(v - Math.max(0, wanted[n] as number)) < near),
    `${what}: ${color.toArray().map((v) => v.toFixed(3))} instead of ${wanted}`,
  );

test('with a low sun the drawn sky is blue overhead and warm only near the horizon, wherever the sun stands', () => {
  for (const high of [0, 5, 10])
    for (const toward of [TOWARD, 0, 3]) {
      const { heaven } = look(high, 1, toward);
      const top = heaven(1.5, 0);
      assert.ok(top.b > 1.4 * top.r && top.b > top.g, `overhead at ${high}°: ${top.toArray()}`);
      if (high > 5) continue;
      const low = heaven(0, toward);
      assert.ok(low.r > 1.3 * low.b, `beside the sun at ${high}°: ${low.toArray()}`);
    }
});

test('the sky turns with the sun, and its colours stay the same', () => {
  const [one, other] = [look(5, 1), look(5, 1, TOWARD + 2)];
  same(one.sun, other.sun.toArray(), 1e-12, 'sun');
  for (const up of [0, 0.3, 1.2])
    for (const round of [0, 1, 4])
      same(one.heaven(up, round), other.heaven(up, round + 2).toArray(), 1e-9, `sky ${up} ${round}`);
  // The scene has to hear of it, although the solver has nothing to do.
  const settings = { sun: 0.2, air: 1 };
  assert.notEqual(lightNow(one.s, { ...settings, round: 1 }), lightNow(one.s, { ...settings, round: 2 }));
});

test('the palm stands on dry sand, and leaves the place free from where one looks at the sun', () => {
  const [x, z] = PALM;
  assert.ok(sandAt(x, z) > 0.2 && Math.hypot(x, z) > 2);
  const { bounds } = JSON.parse(
    readFileSync(new URL('../../../assets/trees/palm.manifest.json', import.meta.url), 'utf8'),
  );
  // It is turned half round, so what leans toward x in the file leans away from the middle.
  assert.ok(x - bounds.min[0] < 0 && bounds.max[0] > 2, `${x} ${bounds.min[0]}`);
  // Its colours are counted in the order of the script.
  const source = (path: string) => readFileSync(new URL(path, import.meta.url), 'utf8');
  const listed = [
    ...(/PIECES = \[(.*)\]/.exec(source('../../../assets/trees/build_palm.py'))?.[1] ?? '').matchAll(/"(\w+)"/g),
  ];
  const looks = /LOOKS = \{([^}]*)\}/.exec(source('../src/bluesky/palm.ts'))?.[1] ?? '';
  assert.deepEqual(
    [...looks.matchAll(/(\w+):/g)].map(([, name]) => name),
    listed.map(([, name]) => name),
  );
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

test('waves get slower and higher toward the shore, break where the water is too shallow for them, and end at its edge', () => {
  for (const { at, up } of EDGE.filter((_, i) => i % 12 === 0)) {
    const out = (far: number) => swellAt(at[0] - far * up[0], at[1] - far * up[1]);
    let [before, broken] = [out(0.1), false];
    for (let far = 0.2; far < 3.5; far += 0.1) {
      const here = out(far);
      const depth = -sandAt(at[0] - far * up[0], at[1] - far * up[1]);
      assert.ok(here.high <= BREAKS * depth + 1e-9, `${here.high} m high in ${depth} m`);
      broken ||= here.breaks > 0.9 && far < 1;
      before = here;
    }
    assert.ok(broken && before.breaks < 0.5, 'breaks near the shore, and not far out');
    // On the side that the swell comes from, a crest is out there first.
    if (up[1] > 0.5) assert.ok(out(3).early > out(1).early && out(1).early > out(0.2).early);
  }
  // Nobody sees where the map ends.
  for (let q = -1; q <= 1; q += 0.1)
    for (const [x, z] of [
      [q, 1],
      [q, -1],
      [1, q],
      [-1, q],
    ] as const)
      assert.equal(swellAt(x * REACH[0], z * REACH[1]).high, 0);
});

test('every wave runs up the beach and back before the next one, without a jump, and never as far as the palm', () => {
  let farthest = 0;
  for (let i = 0; i < EDGE.length; i += 5) {
    const { at, up } = EDGE[i] as (typeof EDGE)[number];
    for (let time = 0, last = runUp(i, 0); time < 6 * EVERY; time += 0.02) {
      const far = runUp(i, time);
      // Just after a wave has come, the water is fastest.
      assert.ok(far >= 0 && Math.abs(far - last) < 0.16, `${far - last} m in 0.02 s`);
      farthest = Math.max(farthest, far);
      last = far;
      assert.ok(Math.hypot(at[0] + far * up[0] - PALM[0], at[1] + far * up[1] - PALM[1]) > 0.4);
    }
  }
  assert.ok(farthest > 0.7 && farthest < 1.8, `${farthest} m`);
});

test('the sun and its glow are drawn before all solid things, so whatever stands before them hides them', () => {
  const parts: Mesh[] = [];
  new Orb().traverse((part) => {
    if ((part as Mesh).material) parts.push(part as Mesh);
  });
  assert.equal(parts.length, 2);
  for (const { material, renderOrder } of parts) {
    assert.equal((material as Material).transparent, false);
    assert.ok(renderOrder < -5 && renderOrder > -9.4);
  }
});

test('at first, the sun stands in the open sky, over the water and under the words', () => {
  const { sun = 0 } = world.world.start;
  assert.ok(sun > 8 * DEGREE && sun < 16 * DEGREE);
});
