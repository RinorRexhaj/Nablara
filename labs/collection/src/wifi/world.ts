import type { SceneMaker } from '@nablara/lab/kit';
import { Sheet } from '@nablara/scene/pieces';
import { ENOUGH, FLAT, type HomeParams, type HomeState, MAP, ROOMS, WALLS } from '@nablara/sim/radio';
import { BoxGeometry, type BufferGeometry, CylinderGeometry } from 'three';

/** One scene unit is 1.4 m. The walls are cut off at waist height, so you can look in. */
const UNIT = 1.4;
const HIGH = 0.55;
const m = (v: number) => v / UNIT;

const world: SceneMaker<HomeParams, HomeState> = (kit) => {
  kit.light([-3, 7, 4]);
  kit.stars(300);
  const wall = ([ax, az, bx, bz]: readonly [number, number, number, number], thick = 0.09): BufferGeometry =>
    new BoxGeometry(m(Math.abs(bx - ax)) + thick, HIGH, m(Math.abs(bz - az)) + thick).translate(
      m((ax + bx) / 2),
      HIGH / 2,
      m((az + bz) / 2),
    );
  const { x: X, z: Z } = FLAT;
  kit.solid({ body: [new BoxGeometry(m(2 * X) + 0.3, 0.1, m(2 * Z) + 0.3).translate(0, -0.06, 0)] }, { edge: null });
  const outside = kit.solid(
    {
      line: [
        wall([-X, -Z, X, -Z], 0.13),
        wall([-X, Z, X, Z], 0.13),
        wall([-X, -Z, -X, Z], 0.13),
        wall([X, -Z, X, Z], 0.13),
      ],
    },
    { edge: 'field', edgeOpacity: 0.5 },
  );
  outside.material.transparent = true;
  outside.material.opacity = 0.55;
  // Thin, thicker and thickest, for the three kinds of walls.
  const inside = [0.05, 0.1, 0.16].map((thick) =>
    kit.solid({ soft: WALLS.map((one) => wall(one, thick)) }, { edge: 'ink', edgeOpacity: 0.7 }),
  );
  const map = new Sheet(MAP.columns, MAP.rows, m(2 * X), m(2 * Z));
  map.rotation.x = -Math.PI / 2;
  map.position.y = 0.002;
  kit.add(map);
  const weak = kit.dots(MAP.columns * MAP.rows, 0.11, 'hot');
  // A bed, a bath, a desk, a sofa with a TV, and a table.
  const box = (x: number, z: number, wide: number, high: number, deep: number) =>
    new BoxGeometry(m(wide), m(high), m(deep)).translate(m(x), m(high) / 2, m(z));
  kit.solid(
    {
      land: [
        box(-4.9, -3.1, 2, 0.45, 1.6),
        box(-0.8, -3.9, 1.7, 0.5, 0.75),
        box(4.9, -3.8, 1.6, 0.7, 0.8),
        box(-3.4, 1.4, 2.2, 0.42, 0.9),
        box(3.4, 2.6, 1.5, 0.7, 0.9),
        box(5.5, 1.6, 0.6, 0.75, 1.8),
      ],
      soft: [box(-5.6, -3.1, 0.5, 0.6, 1.5), box(-3.4, 1.05, 2.2, 0.75, 0.25)],
      body: [box(-3.6, 4.2, 1.5, 0.75, 0.12), box(4.9, -4, 0.7, 1, 0.08)],
    },
    { edge: null },
  );
  const router = kit.solid(
    {
      ink: [
        new BoxGeometry(0.24, 0.07, 0.16).translate(0, 0.44, 0),
        ...[-0.09, 0.09].map((x) => new CylinderGeometry(0.012, 0.012, 0.24, 10).translate(x, 0.58, -0.06)),
      ],
      shade: [new CylinderGeometry(0.03, 0.03, 0.42, 12).translate(0, 0.21, 0)],
    },
    { edge: null },
  );
  const glow = kit.shine(0.9, kit.color('field'), 0.8);
  for (const { name, from, to } of ROOMS)
    kit.label(name, [m((from[0] + to[0]) / 2), 0.62, m((from[1] + to[1]) / 2) + (name === 'Living room' ? 0.5 : 0)]);
  const shades = kit.range('ground', 'field');
  let shown = '';
  return {
    draw(s, p) {
      const now = `${p.x} ${p.z} ${p.walls}`;
      if (now === shown) return;
      shown = now;
      router.position.set(m(p.x), 0, m(p.z));
      glow.position.set(m(p.x), 0.6, m(p.z));
      for (const [i, one] of inside.entries()) one.visible = i === p.walls;
      map.show((i, j) => {
        const here = s.signal[(MAP.rows - 1 - j) * MAP.columns + i] ?? -99;
        return [shades(Math.min(1, Math.max(0.06, (here + 85) / 60))), 1];
      });
      let n = 0;
      for (let j = 0; j < MAP.rows; j += 2)
        for (let i = 0; i < MAP.columns; i += 2) {
          if ((s.signal[j * MAP.columns + i] ?? 0) >= ENOUGH) continue;
          weak.put(n++, m(((i + 0.5) / MAP.columns - 0.5) * 2 * X), 0.03, m(((j + 0.5) / MAP.rows - 0.5) * 2 * Z));
        }
      weak.show(n);
    },
  };
};
export default world;
