import type { SceneMaker } from '@nablara/lab/kit';
import { scatter } from '@nablara/scene/pieces';
import type { RodParams, RodState } from '@nablara/sim/chain';
import { BoxGeometry, Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, MeshLambertMaterial } from 'three';

const [WIDE, HIGH, DEEP] = [4.2, 3.5, 2.6];
const FLOOR = -1.7;
/** The core: boxes in rows. A rod hangs over each of the four places between them. */
const CORE = { high: 0.95, cell: 0.21, n: 5 };
const WARM = 90;
const BLUE = '#4aa3ff';

const world: SceneMaker<RodParams, RodState> = (kit) => {
  kit.outdoors(FLOOR - 0.12, 6, { share: 0.24, light: [2, 6, 4] });
  // The pool, open in front so that you can look in.
  const wall = 0.12;
  kit.solid(
    {
      line: [
        new BoxGeometry(WIDE + 2 * wall, 0.1, DEEP + wall).translate(0, FLOOR - 0.05, -wall / 2),
        new BoxGeometry(WIDE + 2 * wall, HIGH, wall).translate(0, FLOOR + HIGH / 2, -DEEP / 2 - wall / 2),
        ...[-1, 1].map((side) =>
          new BoxGeometry(wall, HIGH, DEEP).translate(side * (WIDE / 2 + wall / 2), FLOOR + HIGH / 2, 0),
        ),
      ],
    },
    { edge: 'field', edgeOpacity: 0.5 },
  );
  const water = new Mesh(
    new BoxGeometry(WIDE - 0.02, HIGH - 0.4, DEEP - 0.02),
    new MeshLambertMaterial({ color: kit.color('field'), transparent: true, opacity: 0.16, depthWrite: false }),
  );
  water.position.y = FLOOR + (HIGH - 0.4) / 2;
  kit.add(water);
  const base = FLOOR + 0.42;
  const spots = Array.from({ length: CORE.n ** 2 }, (_, i) => [(i % CORE.n) - 2, Math.floor(i / CORE.n) - 2] as const);
  kit.solid({
    shade: [
      new BoxGeometry(1.35, 0.1, 1.35).translate(0, base - 0.05, 0),
      new BoxGeometry(0.5, 0.36, 0.5).translate(0, FLOOR + 0.18, 0),
    ],
  });
  // Fuel glows in the water: brighter with more power.
  const fuel = new Group();
  const lit = new MeshBasicMaterial({ color: BLUE });
  for (const [i, j] of spots) {
    const box = new Mesh(new BoxGeometry(CORE.cell * 0.72, CORE.high, CORE.cell * 0.72), lit);
    box.position.set(i * CORE.cell, base + CORE.high / 2, j * CORE.cell);
    fuel.add(box);
  }
  kit.add(fuel);
  const [near, far] = [kit.shine(2.6, new Color(BLUE), 0), kit.shine(5.2, new Color(BLUE), 0)];
  for (const light of [near, far]) {
    light.position.set(0, base + CORE.high / 2, 0);
    light.material.depthTest = false;
  }
  // Rods, held by a bridge over the pool.
  const top = FLOOR + HIGH + 0.25;
  kit.solid({ soft: [new BoxGeometry(WIDE + 0.5, 0.12, 0.5).translate(0, top, 0)] });
  const rods = new Group();
  rods.add(
    kit.solid(
      {
        soft: [-1, 1].flatMap((i) =>
          [-1, 1].map((j) =>
            new CylinderGeometry(0.05, 0.05, CORE.high, 16).translate(
              i * CORE.cell * 1.5,
              CORE.high / 2,
              j * CORE.cell * 1.5,
            ),
          ),
        ),
        shade: [-1, 1].flatMap((i) =>
          [-1, 1].map((j) =>
            new CylinderGeometry(0.018, 0.018, 3, 8).translate(
              i * CORE.cell * 1.5,
              CORE.high + 1.5,
              j * CORE.cell * 1.5,
            ),
          ),
        ),
      },
      { edge: null },
    ),
  );
  kit.add(rods);
  const warm = kit.dots(WARM, 0.06, 'hot', { opacity: 0.8 });
  const [cold, hot] = [kit.color('field'), kit.color('hot')];
  const dark = kit.color('body');
  const blue = new Color(BLUE).lerp(new Color(1, 1, 1), 0.35);
  return {
    draw(s, _, time) {
      rods.position.y = base + s.out * (CORE.high + 0.1);
      // An eye sees twice the power as only a little brighter.
      const bright = Math.min(1, (s.power / 20) ** 0.55 + 0.12 * (s.heat / 5) ** 0.5);
      lit.color.copy(dark).lerp(blue, Math.min(1, bright * 1.15));
      near.material.opacity = 0.85 * bright;
      far.material.opacity = 0.55 * bright;
      // Warm water rises from the core and cools on its way.
      const speed = 0.035 + 0.05 * Math.sqrt(s.heat);
      const many = Math.round(WARM * Math.min(1, s.heat / 12));
      for (let i = 0; i < many; i++) {
        const way = (time * speed + scatter(i, 1)) % 1;
        const [x, z] = [(scatter(i, 2) - 0.5) * 1.05, (scatter(i, 3) - 0.5) * 1.05];
        warm.put(i, x * (1 + 1.4 * way), base + CORE.high * 0.8 + way * 1.7, z * (1 + way));
        warm.color(i, hot.clone().lerp(cold, way));
      }
      warm.show(many);
    },
  };
};
export default world;
