import type { SceneMaker } from '@nablara/lab/kit';
import { type Point, scatter } from '@nablara/scene/pieces';
import type { HotAirParams, HotAirState } from '@nablara/sim/hot-air';
import { BoxGeometry, ConeGeometry, CylinderGeometry, Group, SphereGeometry } from 'three';
import { plate } from '../shared/shapes.ts';
import { LAKE, wind } from './index.ts';

/** One scene unit is 400 m. The balloon is drawn about nine times too big. */
const UNIT = 400;

const world: SceneMaker<HotAirParams, HotAirState> = (kit) => {
  kit.outdoors(0, 9, { share: 0.36, light: [-4, 5, 5] });
  kit.stars(400);
  // The lake, some hills, woods and a village, so that you can see how you move.
  const shore = Array.from({ length: 40 }, (_, i): [number, number] => {
    const angle = (i * Math.PI) / 20;
    const r = (LAKE.half / UNIT) * (1 + 0.13 * Math.sin(3 * angle) + 0.08 * Math.cos(5 * angle));
    return [r * Math.cos(angle), r * Math.sin(angle)];
  });
  kit.solid(
    {
      lit: [
        plate(shore, 0.01)
          .rotateX(-Math.PI / 2)
          .translate(LAKE.x / UNIT, 0.006, LAKE.z / UNIT),
      ],
    },
    { edge: null },
  );
  const trees = Array.from({ length: 90 }, (_, i) => {
    const [angle, r] = [scatter(i, 1) * 2 * Math.PI, 0.9 + scatter(i, 2) * 5];
    const [x, z] = [r * Math.cos(angle), r * Math.sin(angle)];
    const wet = Math.hypot(x - LAKE.x / UNIT, z - LAKE.z / UNIT) < 0.8;
    const high = 0.09 + 0.07 * scatter(i, 3);
    return new ConeGeometry(0.04, high, 7).translate(wet ? x + 1.8 : x, high / 2, z);
  });
  const houses = Array.from({ length: 16 }, (_, i) =>
    new BoxGeometry(0.07, 0.05, 0.1)
      .rotateY(scatter(i, 4) * 3)
      .translate(-1.7 + scatter(i, 5) * 0.9, 0.025, 0.7 + scatter(i, 6) * 0.7),
  );
  kit.solid({ shade: trees, soft: houses }, { edge: null }).material.color.setScalar(1.5);
  // The start: a circle on a meadow.
  const start: Point[] = [];
  for (let i = 0; i < 48; i++)
    for (const n of [i, i + 0.6])
      start.push([0.75 * Math.cos((n * Math.PI) / 24), 0.006, 0.75 * Math.sin((n * Math.PI) / 24)]);
  kit.lines(start, 'soft', 0.8);

  // A mast of arrows that shows the wind at each height.
  const mast: Point[] = [];
  const at: Point = [-2.9, 0, -1.1];
  mast.push([at[0], 0, at[2]], [at[0], 2.45, at[2]]);
  for (let h = 0; h <= 900; h += 150) {
    const [x, z] = wind(h);
    const arrow = kit.arrow('going', 0.085);
    const y = Math.max(0.05, h / UNIT);
    arrow.set(at[0], y, at[2], x, 0, z, 0.13);
    if (h % 300 === 0) mast.push([at[0] - 0.07, y, at[2]], [at[0] + 0.07, y, at[2]]);
    if (h && h % 300 === 0) kit.label(`${h} m`, [at[0] - 0.42, y - 0.06, at[2]]);
  }
  kit.lines(mast, 'soft');

  const balloon = kit.add(new Group());
  const stripes = Array.from({ length: 12 }, (_, i) =>
    new SphereGeometry(0.2, 4, 18, (i * Math.PI) / 6, Math.PI / 6, 0, Math.PI * 0.8).translate(0, 0.33, 0),
  );
  balloon.add(
    kit.solid(
      {
        lit: stripes.filter((_, i) => i % 2 === 0),
        ink: stripes.filter((_, i) => i % 2 === 1),
        soft: [new CylinderGeometry(0.118, 0.045, 0.1, 20, 1, true).translate(0, 0.125, 0)],
        land: [new BoxGeometry(0.055, 0.045, 0.055).translate(0, 0.02, 0)],
      },
      { edge: null },
    ),
  );
  const flame = kit.ball(0.02, 'hot', { lit: false });
  flame.position.y = 0.1;
  flame.scale.y = 1.8;
  balloon.add(flame);
  const path = kit.path('plus', { spacing: 0.05 });
  const below = kit.path('ink', { width: 1.5, spacing: 0.05 });
  const line = kit.moving(1, 'soft', 0.7);
  const place = (s: HotAirState): Point => [s.x / UNIT, s.height / UNIT, s.z / UNIT];
  return {
    begin() {
      path.restart();
      below.restart();
    },
    step(s) {
      const [x, y, z] = place(s);
      path.grow(x, y + 0.03, z);
      below.grow(x, 0.012, z);
    },
    draw(s, p) {
      const [x, y, z] = place(s);
      balloon.position.set(x, y, z);
      path.reach(x, y + 0.03, z);
      below.reach(x, 0.012, z);
      line.wipe();
      line.line(x, 0.01, z, x, y, z);
      line.show();
      flame.visible = p.inside > s.inside + 0.2;
    },
  };
};
export default world;
