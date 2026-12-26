import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import type { Point } from '@nablara/scene/pieces';
import type { StationParams, StationState } from '@nablara/sim/gyro';
import { BoxGeometry, type BufferGeometry, CylinderGeometry, Group, TorusGeometry } from 'three';

/** One scene unit is 20 m. The truss lies along x, and the rooms along z. */
const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new BoxGeometry(w, h, d).translate(x, y, z);
const room = (radius: number, length: number, x: number, z: number, along: 'x' | 'z') => {
  const tube = new CylinderGeometry(radius, radius, length, 18);
  return (along === 'x' ? tube.rotateZ(Math.PI / 2) : tube.rotateX(Math.PI / 2)).translate(x, -0.18, z);
};

const world: SceneMaker<StationParams, StationState> = (kit) => {
  kit.stars(900);
  kit.light([-3, 5, 4]);
  const below = kit.add(new Group());
  below.add(earth(kit, { facing: 200, sun: null }));
  below.rotation.x = 0.75;
  below.scale.setScalar(9);
  below.position.set(0, -11.2, 0);

  const station = kit.add(new Group());
  const wings: BufferGeometry[] = [];
  const masts: Point[] = [];
  for (const x of [-2.45, -1.72, 1.72, 2.45])
    for (const side of [-1, 1]) {
      for (const half of [-1, 1]) wings.push(box(0.27, 0.012, 1.62, x + half * 0.155, 0, side * 1.02));
      for (let i = 0; i <= 9; i++)
        masts.push([x - 0.29, 0.009, side * (0.21 + i * 0.18)], [x + 0.29, 0.009, side * (0.21 + i * 0.18)]);
    }
  station.add(
    kit.solid({
      land: wings,
      line: Array.from({ length: 11 }, (_, i) => box(0.46, 0.2, 0.2, -2.45 + i * 0.49, 0, 0)),
      lit: [
        room(0.12, 0.5, 0, 0.45, 'z'),
        room(0.12, 0.42, 0, 0.95, 'z'),
        room(0.11, 0.35, -0.33, 1.05, 'x'),
        room(0.12, 0.55, 0.42, 1.05, 'x'),
        room(0.1, 0.62, 0, -0.35, 'z'),
        room(0.11, 0.65, 0, -1.02, 'z'),
        box(0.16, 0.012, 1.1, -0.75, -0.05, -0.62),
        box(0.16, 0.012, 1.1, 0.75, -0.05, -0.62),
      ],
      shade: [box(0.95, 0.01, 0.2, 0, -0.18, -1.2)],
    }),
    kit.lines(masts, 'line'),
  );

  // The four wheels stand above the station, much too big. Two spin to one side, two to the other.
  const wheels = [-1.5, -0.5, 0.5, 1.5].map((x, i) => {
    const wheel = new Group();
    wheel.position.set(x, 1.02, 0);
    wheel.add(
      kit.solid(
        {
          soft: [
            new TorusGeometry(0.29, 0.05, 12, 40).rotateY(Math.PI / 2),
            new CylinderGeometry(0.02, 0.02, 0.5, 10).rotateZ(Math.PI / 2),
          ],
          line: [0, 1, 2].map((n) => box(0.02, 0.56, 0.05, 0, 0, 0).rotateX((n * Math.PI) / 3)),
        },
        { edge: null },
      ),
    );
    station.add(wheel);
    const arrow = kit.arrow('going', 0.1);
    station.add(arrow);
    return { wheel, arrow, side: i < 2 ? -1 : 1, x };
  });
  station.add(
    kit.lines(
      [
        [-1.9, 0.62, 0],
        [1.9, 0.62, 0],
      ],
      'line',
    ),
  );

  // A circle to read the turn from, with a mark at each quarter.
  const circle: Point[] = [];
  const around = (angle: number, r: number): Point => [r * Math.sin(angle), -0.4, r * Math.cos(angle)];
  for (let i = 0; i < 120; i++) circle.push(around((i * Math.PI) / 60, 2.95), around(((i + 0.6) * Math.PI) / 60, 2.95));
  for (let i = 0; i < 24; i++)
    circle.push(around((i * Math.PI) / 12, 2.95), around((i * Math.PI) / 12, i % 6 ? 2.88 : 2.75));
  kit.lines(circle, 'soft', 0.55);
  kit.lines([around(0, 1.6), around(0, 2.2), around(0, 2.35), around(0, 2.95)], 'soft');
  const nose = kit.lines(
    [
      [0, -0.4, 1.35],
      [0, -0.4, 2.95],
    ],
    'ink',
  );
  station.add(nose);
  return {
    draw(s, _, time) {
      station.rotation.y = s.turned;
      for (const { wheel, arrow, side, x } of wheels) {
        wheel.rotation.z = -side * s.tilt;
        (wheel.children[0] as Group).rotation.x = side * time * 0.012;
        arrow.set(x, 1.02, 0, side * Math.cos(s.tilt), -Math.sin(s.tilt), 0, 0.36, 0.2);
      }
    },
  };
};
export default world;
