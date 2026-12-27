import type { SceneMaker } from '@nablara/lab/kit';
import { scatter } from '@nablara/scene/pieces';
import { CELLS, type FlakeParams, type FlakeState, partOf } from '@nablara/sim/ice';
import { DoubleSide, Group, InstancedMesh, Matrix4, MeshLambertMaterial, Shape, ShapeGeometry, Vector2 } from 'three';

/** One cell in scene units. */
const SMALL = 0.0235;
const DROPS = 320;
/** All cells of the flake, from the middle outward, each with its cell in the part that is worked out. */
const ALL = Array.from(
  { length: (2 * CELLS + 1) ** 2 },
  (_, i) => [(i % (2 * CELLS + 1)) - CELLS, Math.floor(i / (2 * CELLS + 1)) - CELLS] as const,
)
  .filter(([q, r]) => partOf(q, r) >= 0)
  .map(([q, r]) => ({
    x: q + r / 2,
    z: (r * Math.sqrt(3)) / 2,
    part: partOf(q, r),
    ridge: Math.min(Math.abs(q), Math.abs(r), Math.abs(q + r)) < 1.5,
  }));

const world: SceneMaker<FlakeParams, FlakeState> = (kit) => {
  kit.light([-2, 5, 3]);
  const flake = kit.add(new Group());
  // Each cell is one flat hexagon of four triangles: there are thousands of them.
  const corners = Array.from({ length: 6 }, (_, i) => {
    const turn = ((i + 0.5) * Math.PI) / 3;
    return new Vector2(0.59 * SMALL * Math.cos(turn), 0.59 * SMALL * Math.sin(turn));
  });
  const face = new ShapeGeometry(new Shape(corners)).rotateX(-Math.PI / 2);
  const ice = new InstancedMesh(face, new MeshLambertMaterial({ side: DoubleSide }), ALL.length);
  ice.frustumCulled = false;
  flake.add(ice);
  const drops = kit.dots(DROPS, 0.055, 'field');
  const [old, young] = [kit.color('field'), kit.color('ink')];
  const matrix = new Matrix4();
  const seen = { frozen: 0, count: 0, born: new Float64Array(0) };
  return {
    begin() {
      seen.frozen = 0;
    },
    draw(s, p, time) {
      // It rocks a little while it falls.
      flake.rotation.set(0.1 * Math.sin(time / 170), time / 900, 0.12 * Math.sin(time / 130 + 1));
      if (s.frozen !== seen.frozen) {
        if (s.frozen < seen.frozen || seen.born.length !== s.ice.length) {
          seen.born = new Float64Array(s.ice.length).fill(-1);
          seen.count = 0;
        }
        for (let k = 0; k < s.ice.length; k++)
          if ((s.ice[k] ?? 0) > 0.5 && (seen.born[k] ?? 0) < 0) seen.born[k] = s.tip;
        seen.frozen = s.frozen;
        let n = 0;
        for (const { x, z, part, ridge } of ALL) {
          const when = seen.born[part] ?? -1;
          if (when < 0) continue;
          matrix.makeTranslation(x * SMALL, 0, z * SMALL);
          ice.setMatrixAt(n, matrix);
          // Rings of growth: each cell keeps a shade from the time when it froze.
          const shade = 0.5 + 0.35 * Math.sin(when * 0.55) ** 2 + (ridge ? 0.3 : 0);
          ice.setColorAt(n++, old.clone().lerp(young, Math.min(1, shade)));
        }
        ice.count = n;
        ice.instanceMatrix.needsUpdate = true;
        if (ice.instanceColor) ice.instanceColor.needsUpdate = true;
      }
      // Water in the air streams past, upward: the flake falls.
      const many = Math.round(DROPS * p.moist * 1.6);
      for (let i = 0; i < many; i++) {
        const way = (scatter(i, 1) + time / 1400 + scatter(i, 4)) % 1;
        drops.put(i, (scatter(i, 2) - 0.5) * 6.5, (way - 0.5) * 4.4, (scatter(i, 3) - 0.5) * 5);
      }
      drops.show(many);
    },
  };
};
export default world;
