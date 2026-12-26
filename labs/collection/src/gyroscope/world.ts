import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import { earthBelow } from '@nablara/lab/orbit';
import type { Point } from '@nablara/scene/pieces';
import type { StationParams, StationState } from '@nablara/sim/gyro';
import { EARTH_TURN } from '@nablara/sim/pendulum';
import {
  BoxGeometry,
  type BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshBasicMaterial,
  TorusGeometry,
  Vector3,
} from 'three';

/** How high it flies, km, and the place that it flies over in the picture: the sea south of Italy. */
const HEIGHT = 420;
const OVER = [17, 34] as [number, number];

/** Its path leans this far from the equator, and one round takes this long, s. */
const LEAN = (51.6 * Math.PI) / 180;
const ROUND = 92.9 * 60;
/** The number of the view from far away. */
const FAR = 2;
/** How high above the station its enlarged wheels stand. */
const TRAY = 0.78;

/** One scene unit is 20 m. The truss lies along x, and the rooms along z. */
const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new BoxGeometry(w, h, d).translate(x, y, z);
const room = (radius: number, length: number, x: number, z: number, along: 'x' | 'z') => {
  const tube = new CylinderGeometry(radius, radius, length, 18);
  return (along === 'x' ? tube.rotateZ(Math.PI / 2) : tube.rotateX(Math.PI / 2)).translate(x, -0.18, z);
};

const world: SceneMaker<StationParams, StationState> = (kit) => {
  kit.stars(900);
  const sun: Point = [-3, 5, 4];
  kit.light(sun);
  const { earth: below, follow } = earthBelow(kit, HEIGHT, OVER, new Vector3(...sun));
  const near = kit.add(new Group());
  const station = new Group();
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
      body: wings,
      soft: Array.from({ length: 11 }, (_, i) => box(0.46, 0.2, 0.2, -2.45 + i * 0.49, 0, 0)),
      ink: [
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
    kit.lines(masts, 'lit'),
  );

  // The four wheels, enlarged: they stand on a round tray, and two lines lead to where they really are. Two spin to one
  // side, two to the other.
  const real: Point = [0, 0.13, 0];
  const rim: Point[] = [];
  for (let i = 0; i < 96; i++)
    for (const n of [i, i + 1]) {
      const angle = (n * Math.PI) / 48;
      rim.push([1.62 * Math.cos(angle), TRAY, 0.42 * Math.sin(angle)]);
    }
  const glass = new Mesh(
    new CircleGeometry(1, 64)
      .rotateX(-Math.PI / 2)
      .scale(1.62, 1, 0.42)
      .translate(0, TRAY, 0),
    new MeshBasicMaterial({ color: kit.color('soft'), transparent: true, opacity: 0.16, side: 2, depthWrite: false }),
  );
  station.add(
    glass,
    kit.lines(rim, 'soft'),
    kit.lines([[-1.6, TRAY, 0], real, [1.6, TRAY, 0], real], 'soft', 0.55),
    kit.solid({ ink: [box(0.24, 0.05, 0.06, ...real)] }, { edge: null }),
  );
  const wheels = [-1.14, -0.38, 0.38, 1.14].map((x, i) => {
    const wheel = new Group();
    wheel.position.set(x, TRAY + 0.27, 0);
    wheel.add(
      kit.solid(
        {
          soft: [
            new TorusGeometry(0.2, 0.036, 12, 40).rotateY(Math.PI / 2),
            new CylinderGeometry(0.014, 0.014, 0.34, 10).rotateZ(Math.PI / 2),
          ],
          line: [0, 1, 2].map((n) => box(0.015, 0.4, 0.036, 0, 0, 0).rotateX((n * Math.PI) / 3)),
        },
        { edge: null },
      ),
    );
    station.add(wheel);
    const arrow = kit.arrow('going', 0.085);
    station.add(arrow);
    return { wheel, arrow, side: i < 2 ? -1 : 1, x };
  });

  // A circle to read the turn from, with a mark at each quarter.
  const circle: Point[] = [];
  const around = (angle: number, r: number): Point => [r * Math.sin(angle), -0.4, r * Math.cos(angle)];
  for (let i = 0; i < 120; i++) circle.push(around((i * Math.PI) / 60, 2.95), around(((i + 0.6) * Math.PI) / 60, 2.95));
  for (let i = 0; i < 24; i++)
    circle.push(around((i * Math.PI) / 12, 2.95), around((i * Math.PI) / 12, i % 6 ? 2.88 : 2.75));
  near.add(
    below,
    station,
    kit.lines(circle, 'ink', 0.7),
    kit.lines([around(0, 1.6), around(0, 2.2), around(0, 2.35), around(0, 2.95)], 'ink'),
  );
  const nose = kit.lines(
    [
      [0, -0.4, 1.35],
      [0, -0.4, 2.95],
    ],
    'ink',
  );
  station.add(nose);

  // From far away: all of Earth, the station's path and a dot. Even the dot is far too big.
  const away = kit.add(new Group());
  away.position.y = 0.35;
  away.scale.setScalar(1.62);
  const globe = earth(kit, { facing: 17, sun: null });
  const path: Point[] = [];
  const fly = (share: number): Point => {
    const [x, z] = [Math.sin(2 * Math.PI * share), Math.cos(2 * Math.PI * share)].map((v) => v * (1 + HEIGHT / 6371));
    return [x ?? 0, (z ?? 0) * Math.sin(LEAN), (z ?? 0) * Math.cos(LEAN)];
  };
  for (let i = 0; i < 180; i++) path.push(fly(i / 180), fly((i + 1) / 180));
  const dot = kit.ball(0.02, 'going', { lit: false });
  dot.add(kit.shine(0.3, kit.color('going'), 0.8));
  away.add(globe, kit.lines(path, 'ink', 0.6), dot);
  return {
    draw(s, _, time) {
      near.visible = kit.view < FAR;
      away.visible = !near.visible;
      follow();
      globe.rotation.y = EARTH_TURN * time;
      dot.position.set(...fly(time / ROUND - 0.08));
      station.rotation.y = s.turned;
      for (const { wheel, arrow, side, x } of wheels) {
        wheel.rotation.z = -side * s.tilt;
        (wheel.children[0] as Group).rotation.x = side * time * 0.012;
        arrow.set(x, TRAY + 0.27, 0, side * Math.cos(s.tilt), -Math.sin(s.tilt), 0, 0.28, 0.14);
      }
    },
  };
};
export default world;
