import type { SceneMaker } from '@nablara/lab/kit';
import { CYLINDER, type OneFireParams, type OneFireState, pistonAt } from '@nablara/sim/heat-engines';
import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial, SphereGeometry, TorusGeometry } from 'three';
import { plate, warmth } from '../shared/shapes.ts';

/** One scene unit is 10 cm. The crank turns about the middle. */
const UNIT = 0.1;
const HALF = CYLINDER.stroke / 2 / UNIT;
const ROD = CYLINDER.rod / UNIT;
const R = Math.sqrt(CYLINDER.area / Math.PI) / UNIT;
const TOP = HALF + ROD;
/** From the pin in the piston to its upper face. */
const CROWN = 0.24;
const WHEEL = 1.15;

const idea: SceneMaker<OneFireParams, OneFireState> = (kit) => {
  kit.light([-2, 4, 3]);
  const arc = (r: number, i: number): [number, number] => [
    r * Math.cos((i * Math.PI) / 28),
    r * Math.sin((i * Math.PI) / 28),
  ];
  const steps = Array.from({ length: 29 }, (_, i) => i);
  const half = [...steps.map((i) => arc(R + 0.14, i)), ...steps.toReversed().map((i) => arc(R + 0.015, i))];
  const roof = kit.solid({
    shade: [
      new CylinderGeometry(R + 0.14, R + 0.14, 0.12, 48, 1, false, Math.PI / 2, Math.PI).translate(0, 0.06, 0),
      new CylinderGeometry(0.035, 0.035, 0.34, 14).translate(0, 0.18, -0.1),
    ],
  });
  const tall = 1.75;
  kit.solid({
    body: [
      plate(half, tall)
        .rotateX(-Math.PI / 2)
        .translate(0, TOP + CROWN - tall / 2 + 0.16, 0),
    ],
  });

  const crank = kit.add(new Group());
  crank.add(
    kit.solid({
      body: [new TorusGeometry(WHEEL, 0.13, 18, 72).translate(0, 0, -1.02)],
      shade: [
        ...[0, 1, 2, 3, 4].map((i) =>
          new BoxGeometry(0.1, WHEEL, 0.08)
            .translate(0, WHEEL / 2, 0)
            .rotateZ((i * 2 * Math.PI) / 5)
            .translate(0, 0, -1.02),
        ),
        new CylinderGeometry(0.09, 0.09, 1.05, 24).rotateX(Math.PI / 2).translate(0, 0, -0.62),
      ],
      soft: [
        plate(
          [
            [-0.11, -0.24],
            [0.11, -0.24],
            [0.11, HALF + 0.11],
            [-0.11, HALF + 0.11],
          ],
          0.1,
        ).translate(0, 0, -0.16),
        new CylinderGeometry(0.07, 0.07, 0.36, 20).rotateX(Math.PI / 2).translate(0, HALF, 0),
      ],
      // A mark on the rim, so that you can see the wheel turn.
      ink: [new SphereGeometry(0.09, 16, 12).translate(0, WHEEL, -0.9)],
    }),
  );
  const rod = kit.rod(0.065, 'soft');
  const piston = kit.solid({
    land: [new CylinderGeometry(R, R, 0.42, 44).translate(0, CROWN - 0.21, 0)],
    ink: [0.08, 0.15].map((y) => new CylinderGeometry(R + 0.006, R + 0.006, 0.02, 44).translate(0, CROWN - y, 0)),
  });
  const gas = new Mesh(
    new CylinderGeometry(R, R, 1, 40),
    new MeshLambertMaterial({ transparent: true, opacity: 0.62, depthWrite: false }),
  );
  gas.renderOrder = 2;
  kit.add(gas);
  const flame = kit.shine(1.6, kit.color('hot'), 0.9);
  const color = warmth(kit, 200, 293, 1500);
  const push = kit.arrow('push', 0.13);
  return {
    draw(s, p) {
      crank.rotation.z = -s.angle;
      const pin = TOP - pistonAt(s.angle) / UNIT;
      piston.position.y = pin;
      rod.between([HALF * Math.sin(s.angle), HALF * Math.cos(s.angle), 0.05], [0, pin, 0.05]);
      const left = CYLINDER.stroke / UNIT / (p.squeeze - 1);
      const lid = TOP + CROWN + left;
      roof.position.y = lid;
      const high = lid - pin - CROWN;
      gas.scale.y = high;
      gas.position.y = lid - high / 2;
      gas.material.color.copy(color(s.warm));
      gas.material.opacity = 0.35 + 0.3 * Math.min(1, s.pressure / 25);
      flame.position.set(0, lid - high / 2, 0.1);
      flame.material.opacity = 0.95 * s.flame;
      flame.visible = s.flame > 0.02;
      const down = Math.max(0, s.pressure - 1) * 0.034;
      push.set(0, pin + CROWN + down, R + 0.12, 0, -down, 0);
    },
  };
};
export default idea;
