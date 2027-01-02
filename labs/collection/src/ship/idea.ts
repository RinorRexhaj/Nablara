import type { SceneMaker } from '@nablara/lab/kit';
import { BLOCK, type BlockParams, type BlockState, TANK } from '@nablara/sim/float';
import { BoxGeometry, type BufferGeometry, DoubleSide, Mesh, MeshLambertMaterial, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import { MIDDLE } from './size.ts';

/** One scene unit is 20 cm. The surface of the water is at 0. */
const UNIT = 0.2;
const HIGH = BLOCK.high / UNIT;
const DEEP = TANK / UNIT;
const [WIDE, BACK] = [2.35, 1.6];
/** Steel, kg/m³. */
const DENSE = 7850;

/** An open box made of 8 kg of steel. The wider it is, the thinner are its walls. */
function hull(wide: number): BufferGeometry {
  const steel = BLOCK.steel / DENSE;
  if (wide < 0.105) return new BoxGeometry(wide / UNIT, HIGH, wide / UNIT).translate(0, HIGH / 2, 0);
  // The wall whose floor and four sides add up to the steel, found by halving.
  let [low, high] = [0, wide / 2];
  for (let i = 0; i < 40; i++) {
    const t = (low + high) / 2;
    const used = wide * wide * BLOCK.high - (wide - 2 * t) ** 2 * Math.max(0, BLOCK.high - t);
    if (used > steel) high = t;
    else low = t;
  }
  const [w, t] = [wide / UNIT, Math.max(low / UNIT, 0.012)];
  const sides = [-1, 1].flatMap((side) => [
    new BoxGeometry(t, HIGH, w).translate((side * (w - t)) / 2, HIGH / 2, 0),
    new BoxGeometry(w - 2 * t, HIGH, t).translate(0, HIGH / 2, (side * (w - t)) / 2),
  ]);
  return mergeGeometries([new BoxGeometry(w, t, w).translate(0, t / 2, 0), ...sides]);
}

const idea: SceneMaker<BlockParams, BlockState> = (kit) => {
  kit.light([-2, 5, 4]);
  const water = new Mesh(
    new BoxGeometry(2 * WIDE, DEEP, 2 * BACK).translate(0, -DEEP / 2, 0),
    new MeshLambertMaterial({
      color: kit.color('field'),
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      side: DoubleSide,
    }),
  );
  water.renderOrder = 2;
  kit.add(water);
  const [x, z] = [WIDE, BACK];
  const rim = 0.35;
  const posts = [
    [-x, -z],
    [x, -z],
    [x, z],
    [-x, z],
  ] as const;
  kit.lines(
    posts.flatMap(([a, b], i) => {
      const [c, d] = posts[(i + 1) % 4] ?? [0, 0];
      return [
        [a, -DEEP, b],
        [a, rim, b],
        [a, -DEEP, b],
        [c, -DEEP, d],
        [a, rim, b],
        [c, rim, d],
        [a, 0, b],
        [c, 0, d],
      ] as const;
    }),
    'soft',
  );
  const box = kit.mold('soft');
  const inside = new Mesh(
    new BoxGeometry(1, 1, 1),
    new MeshLambertMaterial({ color: kit.color('field'), transparent: true, opacity: 0.45 }),
  );
  kit.add(inside);
  const load = kit.solid({ land: [new BoxGeometry(1, 1, 1)] });
  const push = kit.arrow('push', 0.12);
  const weight = kit.arrow('push', 0.12);
  const [pushes, weighs] = [kit.label('Push', [0, 0, 0], true), kit.label('Weight', [0, 0, 0], true)];
  const [right, look] = [new Vector3(), new Vector3(0, MIDDLE, 0)];
  return {
    begin: (_, p) => box.take(hull(p.wide)),
    draw(s, p) {
      const bottom = -s.deep / UNIT;
      box.position.y = bottom;
      const side = p.wide / UNIT;
      inside.visible = s.full > 0.01;
      inside.scale.set(side * 0.94, HIGH * 0.9 * s.full, side * 0.94);
      inside.position.y = bottom + 0.04 + (HIGH * 0.9 * s.full) / 2;
      load.visible = p.load > 0;
      const heavy = Math.cbrt(p.load / 2600) / UNIT;
      load.scale.setScalar(Math.min(heavy, side * 0.8));
      load.position.y = bottom + 0.05 + load.scale.y / 2 + (p.wide < 0.12 ? HIGH : 0);
      const middle = bottom + HIGH / 2;
      // Who comes close gets to the box, wherever it is.
      const { camera } = kit;
      const away = camera.position.distanceTo(look);
      const close = camera.type === 'OrthographicCamera' ? 0 : 1 - Math.min(1, Math.max(0, (away - 3.3) / 2.2));
      look.y = MIDDLE + (middle - MIDDLE) * close;
      kit.follow(0, look.y - MIDDLE, 0);
      // The arrows stand beside the box, as it looks from here. So it never hides them.
      right.setFromMatrixColumn(camera.matrixWorld, 0).setY(0).normalize();
      const out = (side / 2) * (Math.abs(right.x) + Math.abs(right.z)) + Math.max(0.25, 36 * kit.pixel);
      const at = (far: number) => [right.x * far, middle, right.z * far] as const;
      push.set(...at(out), 0, s.push, 0, 0.0058);
      weight.set(...at(out + 0.26), 0, -s.weight, 0, 0.0058);
      const [px, , pz] = at(out);
      pushes.set(px, middle + 0.0058 * s.push + 0.14, pz);
      const [wx, , wz] = at(out + 0.26);
      weighs.set(wx, middle - 0.0058 * s.weight - 0.14, wz);
    },
  };
};
export default idea;
