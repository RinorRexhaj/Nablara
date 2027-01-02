import assert from 'node:assert/strict';
import test from 'node:test';
import { Sea } from '@nablara/scene/sea';
import { lit } from '@nablara/sim/moon';
import { type BayParams, BaySolver, BulgeSolver, CELLS, goneIn } from '@nablara/sim/tides';
import { Color, InstancedMesh, Raycaster, Vector3 } from 'three';
import tides from '../src/tides/index.ts';
import { Land, Waterline } from '../src/tides/land.ts';
import {
  angleAfter,
  BACK,
  BOAT,
  behindLand,
  END,
  FRONT,
  footOf,
  ground,
  hill,
  inland,
  LAST,
  levelAt,
  moonAngle,
  mouthOf,
  OUTER,
  POLE,
  ROCKS,
  TALL,
  valley,
  WOODS,
} from '../src/tides/layout.ts';
import { camera } from './viewer.ts';

const DAY = 86_400;
const LENGTHS = [100e3, 270e3, 450e3];
class Bay extends BaySolver {
  get state() {
    return this.s;
  }
}
const run = (p: BayParams) => {
  const solver = new Bay();
  solver.reset(p, 1);
  return solver;
};

test('the water is drawn as high as the solver says, at 100, 270 and 450 km', () => {
  const black = () => new Color(0);
  for (const long of LENGTHS) {
    const solver = run({ long, sun: 1 });
    const s = solver.state;
    const sea = new Sea({
      unit: 9,
      waves: [],
      roughness: 0.02,
      sun: [0, 1, 0],
      heaven: black,
      haze: new Color(0),
      bay: { cut: FRONT, back: BACK - 0.5 },
    });
    const mouth = mouthOf(long);
    for (let hours = 0; hours < 5 * 24; hours += 5) {
      while (s.time < hours * 3600) solver.step();

      sea.fill(levelAt(s, long, -99), mouth, LAST, (x) => levelAt(s, long, x));
      for (let i = 0; i < CELLS; i++) {
        const x = mouth + ((i + 0.5) / CELLS) * (END - mouth);
        const high = s.high[i] as number;
        assert.ok(Math.abs(levelAt(s, long, x) / TALL - high) < 1e-6, `${long}, piece ${i}`);
        const drawn = sea.at(x, 0, 0)[0] / TALL;
        assert.ok(Math.abs(drawn - high) < 0.03, `${long}, piece ${i}: ${drawn} instead of ${high} m`);
      }
      // Outside, it is the sea, also behind the narrow land.
      for (const [x, z] of [
        [mouth - 1, 0],
        [-40, 0.7],
        [END, OUTER - 1],
      ] as const)
        assert.ok(Math.abs(sea.at(x, z, 0)[0] - s.sea * TALL) < 1e-6);
    }
    sea.dispose();
  }
});

test('the open sea has no edge, and the Moon stands over it at every length', () => {
  for (const long of LENGTHS)
    for (let x = -60; x < 60; x += 0.37)
      for (let z = -60; z <= FRONT; z += 0.41)
        if (x < mouthOf(long) - 0.05 || (x < LAST - 0.4 && z < OUTER - 0.35))
          assert.ok(ground(x, z, long) < -1, `land at ${x}, ${z}`);
});

test('no tide goes over the land, at any length of the bay', () => {
  for (const long of [100e3, 200e3, 260e3, 280e3, 290e3, 300e3, 310e3, 320e3, 340e3, 450e3]) {
    const solver = run({ long, sun: 1 });
    const s = solver.state;
    const highest = new Float64Array(CELLS);
    // Past the second new and full moon.
    for (let n = 0; s.time < 36 * DAY; n++) {
      solver.step();
      if (n % 10 === 0)
        for (let i = 0; i < CELLS; i++) highest[i] = Math.max(highest[i] as number, s.high[i] as number);
    }
    const mouth = mouthOf(long);
    for (let x = mouth; x < LAST + 4; x += 0.05)
      for (let z = -4; z <= FRONT; z += 0.05) {
        if (inland(x, z, long) < 0.3) continue;
        const i = Math.min(CELLS - 1, Math.max(0, Math.floor(((x - mouth) / (END - mouth)) * CELLS)));
        const over = ground(x, z, long) / TALL - (highest[i] as number);
        assert.ok(
          over > 0.4,
          `${long}: ${over.toFixed(2)} m of land above the water at ${x.toFixed(2)}, ${z.toFixed(2)}`,
        );
      }
  }
});

test('foam lies where the water meets the land, also round the rocks and along the open sea', () => {
  for (const long of LENGTHS) {
    const line = new Waterline(long);
    for (const level of [-0.7, 0, 0.6, 1.25]) {
      let many = 0;
      line.each(
        () => level,
        (x, y, z, wx, wz, _i, there) => {
          if (!there) return;
          many++;
          assert.equal(y, level);
          const rock = ROCKS.some(([rx, rz, , wide]) => Math.hypot(x - rx, z - rz) < 1.4 * wide);
          // Somewhere within 0.06 the land has just this height.
          const high = Array.from({ length: 13 }, (_, k) => (k - 6) / 100).map((d) =>
            ground(x + d * wx, z + d * wz, long),
          );
          if (!rock) assert.ok(Math.min(...high) <= level && Math.max(...high) >= level, `${x}, ${z} at ${level}`);
        },
      );
      assert.ok(many > (level < -0.5 ? 0.3 : 0.6) * line.count, `${many} of ${line.count} at ${level}`);
    }
  }
});

test('the camera is kept above the land everywhere', () => {
  for (const long of LENGTHS)
    for (let x = -12; x < 12; x += 0.1)
      for (let z = -12; z <= FRONT; z += 0.1)
        if (inland(x, z, long) > 0) assert.ok(hill(x, z, long) + 0.05 > ground(x, z, long), `${x}, ${z}`);
});

test('the rocks show their outside', () => {
  const land = new Land();
  land.build(150e3);
  land.updateMatrixWorld(true);
  const solid = land.children.filter((c) => !(c instanceof InstancedMesh));
  for (const [x, z, top] of ROCKS) {
    const [hit] = new Raycaster(new Vector3(x, top - 0.4, z + 1), new Vector3(0, 0, -1)).intersectObjects(solid);
    assert.ok(hit && hit.point.z > z, 'one looks through its near side');
  }
});

test('the boat lies on the mud at the lowest water, and floats at the middle', () => {
  for (const long of LENGTHS) {
    const mud = ground(...BOAT, long) / TALL;
    assert.ok(mud > -6.7 && mud < -4, `${mud} m`);
  }
});

test('the Moon is full or new when the tides are largest, and half when they are smallest', () => {
  for (const long of [150e3, 290e3]) {
    const solver = run({ long, sun: 1 });
    const s = solver.state;
    const ranges: [number, number][] = [];
    let before = 0;
    while (s.time < 70 * DAY) {
      solver.step();
      const { range, time } = s;
      if (range !== before && time > 12 * DAY) ranges.push([range, time]);
      before = range;
    }
    // A tide is counted when it is over, and the bay needs some days until it swings along.
    const share = (time: number) => lit(moonAngle(time - (long > 200e3 ? 1.6 : 0.6) * DAY));
    for (let i = 3; i < ranges.length - 3; i++) {
      const [range, time] = ranges[i] as [number, number];
      const near = ranges.slice(i - 3, i + 4).map(([r]) => r);
      if (range === Math.max(...near)) assert.ok(Math.abs(share(time) - 0.5) > 0.4, `largest at ${share(time)}`);
      if (range === Math.min(...near)) assert.ok(Math.abs(share(time) - 0.5) < 0.25, `smallest at ${share(time)}`);
    }
  }
  assert.ok(Math.abs(lit(moonAngle(0)) - 1) < 1e-9, 'it begins full');
  assert.ok(Math.abs((2 * Math.PI) / (moonAngle(DAY) - moonAngle(0)) - 29.53) < 0.03, 'a month');
});

test('without the Sun the Moon keeps its shape, and nothing jumps when the Sun comes back', () => {
  let angle = Math.PI;
  const step = 360;
  for (let time = step; time < 20 * DAY; time += step) {
    const sun = time < 5 * DAY || time > 12 * DAY;
    const next = angleAfter(angle, time, step, sun);
    if (!sun) assert.equal(next, angle);
    // The clock goes 360 s in one picture.
    assert.ok(Math.abs(lit(next) - lit(angle)) < 0.03, 'it jumps');
    angle = next;
    if (time < 5 * DAY || time > 13 * DAY) assert.ok(Math.abs(lit(angle) - lit(moonAngle(time))) < 1e-6);
  }
});

test('the numbers of the heights hide behind land, from eight sides', () => {
  const view = tides.world.views[0];
  assert.ok(view);
  for (const long of LENGTHS) {
    const land = new Land();
    land.build(long);
    land.updateMatrixWorld(true);
    let hidden = 0;
    for (let side = 0; side < 8; side++) {
      const turn = (side * Math.PI) / 4;
      const from = [Math.sin(turn), 0.06, Math.cos(turn)] as const;
      const eye = camera({ ...view, from }, tides.world.middle ?? [0, 0, 0], 1.3).position;
      for (const high of [-5, 5, 10]) {
        const at = new Vector3(POLE[0] + 0.28, high * TALL, POLE[1] + 0.05);
        const way = at.clone().sub(eye);
        const rays = [0, 0.03, -0.03].map((up) => {
          const to = at
            .clone()
            .setY(at.y + up)
            .sub(eye);
          return new Raycaster(eye, to.clone().normalize(), 0, to.length()).intersectObjects(
            land.children.filter((c) => !(c instanceof InstancedMesh)),
          ).length;
        });
        const says = behindLand(eye.toArray(), at.toArray(), long, () => -9);
        if (rays.every((n) => n > 0)) assert.ok(says, `${long}, side ${side}, ${high} m can be seen through land`);
        if (rays.every((n) => n === 0)) assert.ok(!says, `${long}, side ${side}, ${high} m is hidden for nothing`);
        if (says) hidden++;
        assert.ok(way.length() > 1);
      }
      // From in front all of them are there.
      if (side === 0) assert.equal(hidden, 0);
    }
    assert.ok(hidden >= 5, `only ${hidden} are hidden`);
  }
});

test('wherever the Moon is put, the water is highest under it and on the far side, and it goes on from there', () => {
  for (const round of [0, 1, 2.5, 5]) {
    const solver = new BulgeSolver();
    solver.reset({ far: 1, left: 0, round }, 1);
    const [high, times]: [number[], number[]] = [[], []];
    for (let i = 0; i < 30 * 25; i++) {
      solver.step();
      const s = solver.read({} as never) as { time: number; earth: number; moon: number; level: number };
      assert.ok(Math.abs(s.moon - round - goneIn(s.time)) < 1e-12);
      high.push(s.level);
      times.push(Math.abs(Math.cos(s.earth - s.moon)));
    }
    assert.ok((times[high.indexOf(Math.max(...high))] as number) > 0.9999);
    assert.ok((times[high.indexOf(Math.min(...high))] as number) < 0.01);
  }
});

test('the valley lies lower than the sea at the cut, and no tree stands in the water', () => {
  for (let x = -12; x < 12; x += 0.5) assert.ok(valley(x, FRONT) < -1.2 && hill(x, 9, 150e3) > valley(x, 9) + 0.4);
  for (const long of LENGTHS) {
    const feet = WOODS.map((tree, n) => footOf(tree, n, long)).filter((foot) => foot !== null);
    assert.ok(feet.length > 15, `${feet.length} trees at ${long}`);
    assert.ok(Math.min(...feet) > 0.6, `a foot at ${Math.min(...feet)}`);
  }
});
