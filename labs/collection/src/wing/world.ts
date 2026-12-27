import type { SceneMaker } from '@nablara/lab/kit';
import type { Point } from '@nablara/scene/pieces';
import { JUMBO, RUNWAY, type TakeoffParams, type TakeoffState } from '@nablara/sim/wing';
import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Group, SphereGeometry } from 'three';
import { plate } from '../shared/shapes.ts';

/** One scene unit is 12 m. The jet stays where it is, and the ground goes by. */
const UNIT = 12;
const WHEELS = -0.42;

/** Half a wing or a fin seen from above: where it leaves the body, and how far back its tip lies. */
const sheet = (root: number, tip: number, span: number, back: number, thick: number) =>
  plate(
    [
      [root / 2, 0],
      [root / 2 - back, span],
      [root / 2 - back - tip, span],
      [-root / 2, 0],
    ],
    thick,
  );

const world: SceneMaker<TakeoffParams, TakeoffState> = (kit) => {
  kit.light([-3, 5, 5], 1.15);
  kit.stars(500);
  const jet = kit.add(new Group());
  const long = JUMBO.long / UNIT;
  const half = JUMBO.span / 2 / UNIT;
  const wings = [-1, 1].map((side) =>
    sheet(1.25, 0.36, half, 1.55, 0.07)
      .rotateX((side * Math.PI) / 2)
      .rotateX(-side * 0.09)
      .translate(0.3, -0.12, 0),
  );
  const engines = [-1, 1].flatMap((side) =>
    [
      [0.35, 1.0],
      [-0.12, 1.75],
    ].map(([x = 0, z = 0]) =>
      new CapsuleGeometry(0.13, 0.32, 6, 18).rotateZ(Math.PI / 2).translate(x + 0.25, -0.27 + z * 0.06, side * z),
    ),
  );
  jet.add(
    kit.solid(
      {
        lit: [
          new CapsuleGeometry(0.27, long - 0.95, 8, 26).rotateZ(Math.PI / 2).translate(0.1, 0, 0),
          // The upper deck in front, and the tail that rises behind.
          new SphereGeometry(0.25, 24, 14).scale(3.2, 0.95, 0.85).translate(1.75, 0.15, 0),
          new CylinderGeometry(0.05, 0.26, 0.9, 22).rotateZ(Math.PI / 2 + 0.12).translate(-2.75, 0.06, 0),
          ...wings,
          ...[-1, 1].map((side) =>
            sheet(0.5, 0.2, 0.95, 0.6, 0.045)
              .rotateX((side * Math.PI) / 2)
              .translate(-2.75, 0.12, 0),
          ),
          sheet(0.85, 0.32, 1.02, 0.85, 0.06).translate(-2.55, 0.2, 0),
        ],
        shade: engines,
        ink: [
          ...[1.95, 0.1, -0.15].flatMap((x) =>
            (x > 1 ? [0] : [-0.32, 0.32]).map((z) =>
              new CylinderGeometry(0.075, 0.075, 0.12, 16).rotateX(Math.PI / 2).translate(x, WHEELS + 0.075, z),
            ),
          ),
          new BoxGeometry(0.16, 0.05, 0.3).translate(2.42, 0.17, 0),
        ],
      },
      { edge: null },
    ),
  );
  const ground = kit.add(new Group());
  const plain = kit.solid(
    {
      shade: [new BoxGeometry(60, 0.02, 30).translate(0, WHEELS - 0.05, 0)],
      line: [new BoxGeometry(60, 0.02, 3.8).translate(0, WHEELS - 0.03, 0)],
    },
    { edge: null },
  );
  plain.material.color.setScalar(0.5);
  ground.add(plain);
  // Lights along both sides, white stripes in the middle, and red lights at the end.
  const lights = kit.dots(160, 0.085, 'ink');
  const stripes = kit.moving(60, 'ink', 0.8);
  const end = kit.dots(30, 0.13, 'hot');
  ground.add(lights, stripes, end);
  const lift = kit.arrow('push', 0.15);
  const weight = kit.arrow('push', 0.15);
  const names: [Point, string][] = [
    [[0, 2, 0], 'Lift'],
    [[0, -1, 0], 'Weight'],
  ];
  const [liftName, weightName] = names.map(([at, name]) => kit.label(name, at));
  const SCALE = 1.35 / 3.4e6;
  return {
    draw(s, p) {
      jet.rotation.z = s.nose;
      ground.position.y = -Math.min(12, s.height / UNIT);
      const gone = s.along / UNIT;
      const [near, gap] = [-14, 0.42];
      for (let i = 0; i < 80; i++) {
        const x = near + i * gap - (gone % gap);
        const on = x + gone < RUNWAY / UNIT;
        for (const [n, z] of [-1.85, 1.85].entries()) lights.put(i * 2 + n, on ? x : -99, WHEELS + 0.02, z);
      }
      lights.show();
      stripes.wipe();
      for (let i = 0; i < 30; i++) {
        const x = near + i * 1.25 - (gone % 1.25);
        if (x + gone < RUNWAY / UNIT - 1) stripes.line(x, WHEELS - 0.01, 0, x + 0.7, WHEELS - 0.01, 0);
      }
      stripes.show();
      for (let i = 0; i < 30; i++) end.put(i, RUNWAY / UNIT - gone, WHEELS + 0.03, -1.9 + (3.8 * i) / 29);
      end.show();
      const [up, down] = [s.lift * SCALE, p.mass * 9.81 * SCALE];
      lift.set(0.2, 0.15, 0, 0, up, 0, 1, 0.1);
      weight.set(0.2, 0, 0, 0, -down, 0, 1, 0.1);
      liftName?.set(0.2, up > 0.25 ? up + 0.42 : -99, 0);
      weightName?.set(0.75, -0.62, 0);
    },
  };
};
export default world;
