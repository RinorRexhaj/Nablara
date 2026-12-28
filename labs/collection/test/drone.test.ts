import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import type { View } from '@nablara/scene/viewpoint';
import { DRONE, type DroneState, StandSolver, type StandState } from '@nablara/sim/drone';
import { Matrix4, OrthographicCamera, PerspectiveCamera, Vector3 } from 'three';
import { ARM, FLOOR, JOINT, PUSH, UNIT } from '../src/drone/idea.ts';
import drone, { DRAWN, flight, LOST, PAST, ROOF } from '../src/drone/index.ts';
import { AXLE, CORNERS } from '../src/drone/model.ts';
import { SPOT, stands, WAY } from '../src/drone/place.ts';

const calm: DroneState = {
  along: 0,
  height: 7,
  speed: 0,
  rise: 0,
  lean: 0,
  rate: 0,
  front: 3,
  back: 3,
  still: 0,
  on: 0,
  broken: 0,
};

test('whatever the drone does, its sentence is short, says who does what, and names the wind only when it blows', () => {
  const all = new Set<string>();
  for (const speed of [-3, 0, 3])
    for (const rise of [-2, 0, 2])
      for (const lean of [-0.3, 0, 0.3])
        for (const wind of [0, 8])
          for (const [on, height] of [
            [0, 7],
            [1, 0],
            [1, ROOF.high],
          ] as const)
            for (const broken of [0, 1])
              for (const along of [0, LOST - 1, PAST + 1]) {
                const words = flight({ ...calm, speed, rise, on, height, broken, along }, { power: 1, lean, wind });
                all.add(words);
                assert.ok(words.length <= 122, words);
                assert.match(words, /^(It|The wind) .*\.$/);
                assert.doesNotMatch(words, /wind[^.]*height/, 'the wind keeps no height');
                if (!wind) assert.doesNotMatch(words, /wind/, words);
                if (lean < 0) assert.doesNotMatch(words, /wind carrie[sd]/, 'it flies back by itself');
              }
  assert.ok(all.size >= 16, [...all].join('\n'));
});

test('the page says how many times too big the drone is drawn', () => {
  const words = ['none', 'one', 'two', 'three', 'four', 'five', 'six'][DRAWN];
  assert.ok(drone.world.simplified.some((line) => line.includes(`drawn ${words} times too big`)));
});

/** The camera of a named view, as in viewpoint.ts. */
function camera({ from, fit, at, aside = 0, flat }: View, middle: readonly number[], aspect: number) {
  const half = Math.max(fit[1], fit[0] / aspect);
  const far = flat ? 10 : fit[1] / Math.tan((17 * Math.PI) / 180);
  const eye = flat
    ? new OrthographicCamera(-half * aspect, half * aspect, half, -half, 0.05, 100)
    : new PerspectiveCamera((2 * Math.atan(half / far) * 180) / Math.PI, aspect, 0.05, 100);
  eye.setViewOffset(aspect, 1, aside / (2 * half), 0, aspect, 1);
  const target = new Vector3(...(at ?? middle));
  eye.position.copy(target).addScaledVector(new Vector3(...from).normalize(), far);
  eye.lookAt(target);
  eye.updateMatrixWorld();
  return eye;
}

test('on its joint, every propeller and arrow stays in the picture, however it leans and turns', () => {
  const { views, middle = [0, 0, 0] } = drone.idea;
  const point = new Vector3();
  const turn = new Matrix4();
  const lean = new Matrix4();
  const furthest: Record<string, [aside: number, up: number, down: number, upAtRest: number]> = {};
  for (const view of views)
    for (const aspect of [800 / 606, 856 / 596]) {
      const eye = camera(view, middle, aspect);
      const most: [number, number, number, number] = [0, 0, 0, 0];
      const pushes = [2, 3, 4];
      for (const fl of pushes)
        for (const fr of pushes)
          for (const bl of pushes)
            for (const br of pushes) {
              const solver = new StandSolver();
              solver.reset({ fl, fr, bl, br }, 1);
              const s = {} as StandState;
              // Until it has swung as far as it goes, and at rest.
              for (let i = 0; i < 4; i++) {
                for (let k = 0; k < (i < 3 ? 100 : 1700); k++) solver.step();
                solver.read(s);
                for (let around = 0; around < 360; around += 20) {
                  turn.makeRotationY((around * Math.PI) / 180);
                  lean.makeRotationZ(-s.forward).premultiply(turn);
                  lean.multiply(new Matrix4().makeRotationX(s.right));
                  for (const [n, [x, z]] of CORNERS.entries()) {
                    const push = [fl, fr, bl, br][n] ?? 0;
                    const tips: [number, number, number][] = [[x * ARM, PUSH.from + PUSH.long * push, z * ARM]];
                    for (let k = 0; k < 8; k++) {
                      const a = (k * Math.PI) / 4;
                      const r = DRONE.blade / UNIT;
                      tips.push([x * ARM + r * Math.cos(a), AXLE / UNIT, z * ARM + r * Math.sin(a)]);
                    }
                    for (const [a, b, c] of tips) {
                      point.set(a, b - JOINT, c).applyMatrix4(lean);
                      point.y += JOINT;
                      assert.ok(point.y > FLOOR, 'above the floor');
                      point.project(eye);
                      most[0] = Math.max(most[0], Math.abs(point.x));
                      most[1] = Math.max(most[1], point.y);
                      most[2] = Math.max(most[2], -point.y);
                      if (i === 3) most[3] = Math.max(most[3], point.y);
                    }
                  }
                }
              }
            }
      furthest[`${view.name}, ${aspect.toFixed(2)}`] = most;
    }
  // The words over the scene take the upper 44 of its 600 pixels. While it still swings, an arrow may pass behind them.
  for (const [where, [aside, up, down, atRest]] of Object.entries(furthest))
    assert.ok(aside < 1 && up < 1 && down < 1 && atRest < 0.86, `${where}\n${JSON.stringify(furthest)}`);
});

test('the page and the script agree on the size of the drone', () => {
  const script = readFileSync(new URL('../../../assets/drone/build_drone.py', import.meta.url), 'utf8');
  const [arm, blade, feet, axle] = [DRONE.arm, DRONE.blade, DRONE.feet, AXLE].map((m) => (m * 100).toFixed(1));
  assert.ok(script.includes(`ARM, BLADE, FEET = ${arm}, ${blade}, ${feet}\n`));
  assert.ok(script.includes(`AXLE = ${axle} `));
});

test('no tree of the valley stands where the drone can fly, and the lake is behind it', () => {
  const { trees, lakes } = JSON.parse(
    readFileSync(new URL('../../../assets/land/valley.json', import.meta.url), 'utf8'),
  );
  const [x0, z0] = SPOT;
  assert.ok(WAY.from < LOST && WAY.to > PAST);
  // The widest crown reaches out by 0.98 of the height.
  for (let k = 0; k < trees.length; k += 3) {
    const [x, z, tall] = [trees[k] / 10 - x0, trees[k + 1] / 10 - z0, trees[k + 2] / 10];
    if (!stands(x, z)) continue;
    const aside = Math.max(0, LOST - x, x - PAST, Math.abs(z));
    assert.ok(aside > 0.98 * tall + 1, `a tree at ${x}, ${z}`);
  }
  assert.ok(lakes[0][2] / 10 + lakes[0][4] / 10 < z0 - 10);
});

test('with the wind that the page starts with, one can land on the roof as the page asks', () => {
  const solver = drone.world.solver();
  const s = {} as DroneState;
  solver.reset({ wind: 6, lean: (14 * Math.PI) / 180, power: 1.03 }, 1);
  for (let i = 0; i < 500 * 10; i++) solver.step();
  solver.setParams({ lean: (8 * Math.PI) / 180, power: 0.97 });
  for (let i = 0; i < 500 * 6; i++) solver.step();
  solver.read(s);
  assert.deepEqual([s.on, s.broken, s.height], [1, 0, ROOF.high]);
  assert.match(flight(s, { wind: 6, lean: 0, power: 0.97 }), /stands on the roof/);
});
