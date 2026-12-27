import type { SceneMaker } from '@nablara/lab/kit';
import { BLOCK, type BlockParams, type BlockState, TANK } from '@nablara/sim/float';
import { BoxGeometry, type BufferGeometry, DoubleSide, Mesh, MeshLambertMaterial } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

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
      const out = side / 2 + 0.3;
      const middle = bottom + HIGH / 2;
      push.set(out, middle, 0.1, 0, s.push, 0, 0.0058);
      weight.set(out + 0.22, middle, 0.1, 0, -s.weight, 0, 0.0058);
    },
  };
};
export default idea;
