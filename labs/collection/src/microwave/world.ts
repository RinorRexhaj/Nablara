import type { SceneMaker } from '@nablara/lab/kit';
import { HeightField, Sheet } from '@nablara/scene/pieces';
import { cellAt, type OvenParams, type OvenState, ovenWaves, PLATE } from '@nablara/sim/radio';
import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial, TorusGeometry } from 'three';

/** One scene unit is 8 cm. */
const UNIT = 0.08;
const [HALF, HIGH] = [0.165 / UNIT, 0.22 / UNIT];
const FOOD = 0.42;

const world: SceneMaker<OvenParams, OvenState> = (kit) => {
  kit.outdoors(-0.35, 5.5, { share: 0.26, light: [2, 5, 5] });
  // The oven, without its door and its top.
  const wall = 0.09;
  kit.solid(
    {
      line: [
        new BoxGeometry(2 * HALF + 2 * wall, 0.1, 2 * HALF + wall).translate(0, -0.05, -wall / 2),
        new BoxGeometry(2 * HALF + 2 * wall, HIGH, wall).translate(0, HIGH / 2, -HALF - wall / 2),
        new BoxGeometry(wall, HIGH, 2 * HALF).translate(-HALF - wall / 2, HIGH / 2, 0),
        new BoxGeometry(wall, HIGH, 2 * HALF).translate(HALF + wall / 2, HIGH / 2, 0),
      ],
    },
    { edge: 'field', edgeOpacity: 0.6 },
  );
  const table = kit.add(new Group());
  table.add(
    kit.solid(
      {
        soft: [
          new CylinderGeometry(PLATE.half / UNIT + 0.06, PLATE.half / UNIT + 0.02, 0.06, 64).translate(0, 0.17, 0),
          new TorusGeometry(PLATE.half / UNIT + 0.05, 0.035, 10, 64).rotateX(Math.PI / 2).translate(0, 0.2, 0),
        ],
      },
      { edge: null },
    ),
  );
  kit.solid({ shade: [new CylinderGeometry(0.25, 0.3, 0.14, 24).translate(0, 0.07, 0)] }, { edge: null });
  const cake = new Mesh(
    new CylinderGeometry(PLATE.food / UNIT, PLATE.food / UNIT, FOOD - 0.2, 64),
    new MeshLambertMaterial({ color: kit.color('land') }),
  );
  cake.position.y = (FOOD + 0.2) / 2 - 0.005;
  table.add(cake);
  const top = new Sheet(PLATE.cells, PLATE.cells, (2 * PLATE.half) / UNIT, (2 * PLATE.half) / UNIT);
  // Lying down, its rows go from the front to the back, so the picture is written from the back.
  top.rotation.x = -Math.PI / 2;
  top.position.y = FOOD + 0.004;
  table.add(top);
  // Cold food looks like cold food, and hot food glows red.
  const heat = kit.range('soft', 'hot');
  // The waves stand still in the oven, whatever the plate does.
  const n = 70;
  const hills = new HeightField(n, n, 2 * HALF, 2 * HALF, kit.color('field'), 0.34);
  hills.position.y = 1.0;
  hills.material.depthWrite = false;
  kit.add(hills);
  const at = (i: number) => (i / (n - 1) - 0.5) * 0.33;
  hills.shape((i, j) => 0.2 * ovenWaves(at(i), at(j)));
  const [low, high] = [kit.color('shade'), kit.color('ink')];
  hills.color((i, j) => low.clone().lerp(high, Math.min(1, ovenWaves(at(i), at(j)) / 2.6)));
  const alive = kit.color('field');
  let shown = -1;
  return {
    draw(s, p) {
      // A spot at (x, z) of the plate lies at x cos − z sin, x sin + z cos in the oven.
      table.rotation.y = -s.turn;
      hills.material.opacity = p.power ? 0.18 + 0.2 * (p.power / 1000) : 0.08;
      hills.material.emissive.copy(alive).multiplyScalar(p.power ? 0.25 : 0);
      if (shown === s.time) return;
      shown = s.time;
      const cells = PLATE.cells;
      top.show((i, j) => {
        const row = cells - 1 - j;
        const inside = Math.hypot(cellAt(i), cellAt(row)) < PLATE.food;
        return [heat(((s.heat[row * cells + i] ?? 20) - 20) / 80), inside ? 1 : 0];
      });
    },
  };
};
export default world;
