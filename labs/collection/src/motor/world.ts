import type { SceneMaker } from '@nablara/lab/kit';
import { CAR, type DriveParams, type DriveState } from '@nablara/sim/magnets';
import { BoxGeometry, CylinderGeometry, Group, TorusGeometry } from 'three';
import { plate } from '../shared/shapes.ts';
import { SLOWER } from './index.ts';

const [MX, MY] = [-1.35, 1.12];
const [WX, WY] = [1.55, 0.98];
const COILS = 12;

const world: SceneMaker<DriveParams, DriveState> = (kit) => {
  kit.outdoors(0, 6.5, { share: 0.26, light: [-2, 4, 6] });
  // The still part: a ring with coils on its inside.
  const arc = (r: number, from: number, to: number, n = 10) =>
    Array.from({ length: n + 1 }, (_, i): [number, number] => [
      r * Math.cos(from + ((to - from) * i) / n),
      r * Math.sin(from + ((to - from) * i) / n),
    ]);
  const block = (i: number, inner: number, outer: number, fill: number) => {
    const [a, b] = [((i - fill / 2) * 2 * Math.PI) / COILS, ((i + fill / 2) * 2 * Math.PI) / COILS];
    return plate([...arc(outer, a, b), ...arc(inner, b, a)], 0.7).translate(MX, MY, 0);
  };
  const each = Array.from({ length: COILS }, (_, i) => i);
  kit.solid({ shade: each.map((i) => block(i, 0.86, 1.05, 1)) }, { edge: null });
  // Coils light up where the current is strongest: a quarter turn beside the field.
  const coils = each.map((i) => ({
    angle: (i * 2 * Math.PI) / COILS,
    mesh: kit.solid({ ink: [block(i, 0.66, 0.87, 0.62)] }, { edge: null }),
  }));
  const glow = kit.range('land', 'field');
  const rotor = kit.add(new Group());
  rotor.position.set(MX, MY, 0);
  const halfRound = (from: number) => plate(arc(0.56, from, from + Math.PI, 24), 0.74);
  rotor.add(
    kit.solid(
      {
        ink: [halfRound(-Math.PI / 2)],
        line: [halfRound(Math.PI / 2)],
        soft: [new CylinderGeometry(0.1, 0.1, 1.2, 20).rotateX(Math.PI / 2)],
      },
      { edge: null },
    ),
  );
  const field = kit.arrow('field', 0.1);
  // A small gear on the motor drives a large one on the wheel, behind both.
  const teeth = (r: number, n: number) => {
    const points: [number, number][] = [];
    for (let i = 0; i < n * 2; i++)
      for (const d of [-0.3, 0.3]) {
        const [out, turn] = [i % 2 ? r : r + 0.06, ((i + d) * Math.PI) / n];
        points.push([out * Math.cos(turn), out * Math.sin(turn)]);
      }
    return points;
  };
  const small = kit.solid({ soft: [plate(teeth(0.2, 8), 0.12)] }, { edge: null });
  small.position.set(MX, MY, -0.62);
  const belts = [-1, 1].map((side) => ({ side, rod: kit.rod(0.028, 'soft') }));
  const wheel = kit.add(new Group());
  wheel.position.set(WX, WY, 0);
  wheel.add(
    kit.solid(
      {
        body: [new TorusGeometry(0.76, 0.2, 20, 60)],
        soft: [0, 1, 2, 3, 4].map((i) =>
          new BoxGeometry(0.13, 0.62, 0.1).translate(0, 0.32, 0.06).rotateZ((i * 2 * Math.PI) / 5),
        ),
        ink: [new CylinderGeometry(0.14, 0.14, 0.24, 24).rotateX(Math.PI / 2)],
      },
      { edge: null },
    ),
    kit.solid(
      {
        land: [
          plate(teeth(0.52, 26), 0.12).translate(0, 0, -0.62),
          new CylinderGeometry(0.06, 0.06, 0.7, 14).rotateX(Math.PI / 2).translate(0, 0, -0.3),
        ],
      },
      { edge: null },
    ),
  );
  const tilt = Math.atan2(WY - MY, WX - MX);
  for (const { side, rod } of belts) {
    const [nx, ny] = [-Math.sin(tilt) * side, Math.cos(tilt) * side];
    rod.between([MX + nx * 0.25, MY + ny * 0.25, -0.62], [WX + nx * 0.57, WY + ny * 0.57, -0.62]);
  }
  // The back of the car, cut open: its side with the arch over the wheel, and a window.
  const side: [number, number][] = [
    [-3.5, 0.5],
    [WX - 1.12, 0.5],
    ...arc(1.12, Math.PI, 0, 24).map(([x, y]): [number, number] => [WX + x, WY - 0.1 + y]),
    [WX + 1.12, 0.62],
    [WX + 1.85, 0.75],
    [WX + 1.95, 1.7],
    [WX + 1.5, 2.45],
    [WX + 0.2, 2.62],
    [WX - 1.1, 3.55],
    [-3.5, 3.75],
  ];
  kit.solid({ body: [plate(side, 0.06).translate(0, 0, -1)] });
  kit.solid({
    shade: [
      plate(
        [
          [-3.4, 2.65],
          [WX - 0.35, 2.65],
          [WX - 1.25, 3.35],
          [-3.4, 3.5],
        ],
        0.07,
      ).translate(0, 0, -1),
    ],
  });
  // The road goes by under the wheel.
  kit.solid({ shade: [new BoxGeometry(7, 0.02, 1.1).translate(0, 0.0, 0)] }, { edge: null });
  const road = kit.moving(24, 'ink', 0.7);
  const push = kit.arrow('push', 0.1);
  return {
    draw(s) {
      const angle = s.angle / SLOWER;
      rotor.rotation.z = -angle;
      small.rotation.z = -angle;
      wheel.rotation.z = -angle / CAR.gear;
      const strong = s.current / CAR.most;
      // Pulling, the field runs a quarter turn ahead. Braking, a quarter turn behind.
      const ahead = -angle - Math.sign(s.current) * (Math.PI / 2);
      const long = 0.62 * Math.sqrt(Math.abs(strong));
      field.set(
        MX - long * Math.cos(ahead) * 0.95,
        MY - long * Math.sin(ahead) * 0.95,
        0.46,
        1.9 * long * Math.cos(ahead),
        1.9 * long * Math.sin(ahead),
        0,
      );
      for (const { angle: at, mesh } of coils)
        mesh.material.color.copy(glow(Math.abs(strong) * Math.abs(Math.sin(at - ahead))));

      road.wipe();
      const gone = ((s.along / SLOWER / CAR.wheel) * 0.96) % 0.9;
      for (let i = 0; i < 9; i++) {
        const x = -3.6 + i * 0.9 - gone;
        if (x > -3.4) road.line(x, 0.02, 0.4, x + 0.45, 0.02, 0.4);
      }
      road.show();
      push.set(WX, 0.06, 0.62, strong * 1.15, 0, 0);
    },
  };
};
export default world;
