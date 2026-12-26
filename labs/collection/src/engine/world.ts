import type { SceneMaker } from '@nablara/lab/kit';
import {
  CYLINDER,
  CYLINDERS,
  type MotorParams,
  MotorSolver,
  type MotorState,
  pistonAt,
} from '@nablara/sim/heat-engines';
import { BoxGeometry, CylinderGeometry, Group, Mesh, MeshLambertMaterial } from 'three';
import { plate, warmth } from '../shared/shapes.ts';
import { SLOWER } from './index.ts';

/** One scene unit is 10 cm. The crank lies along x. */
const UNIT = 0.1;
const HALF = CYLINDER.stroke / 2 / UNIT;
const ROD = CYLINDER.rod / UNIT;
const R = Math.sqrt(CYLINDER.area / Math.PI) / UNIT;
const TOP = HALF + ROD;
const CROWN = 0.24;
const APART = 1.02;
const X = Array.from({ length: CYLINDERS }, (_, i) => (i - (CYLINDERS - 1) / 2) * APART);

const world: SceneMaker<MotorParams, MotorState> = (kit) => {
  kit.outdoors(-1.15, 6, { share: 0.3, light: [-2, 5, 6] });
  // The back half of the block, with four round openings.
  const arc = (x: number, i: number): [number, number] => [
    x + (R + 0.015) * Math.cos((i * Math.PI) / 20),
    (R + 0.015) * Math.sin((i * Math.PI) / 20),
  ];
  const wide = (CYLINDERS * APART) / 2 + 0.06;
  const cut: [number, number][] = [
    [-wide, 0],
    ...X.flatMap((x) => Array.from({ length: 21 }, (_, i) => arc(x, 20 - i))),
    [wide, 0],
    [wide, 0.62],
    [-wide, 0.62],
  ];
  const tall = 1.5;
  const lid = TOP + CROWN;
  kit.solid({
    shade: [
      plate(cut, tall)
        .rotateX(-Math.PI / 2)
        .translate(0, lid - tall / 2 + 0.14, 0),
    ],
  });
  const roof = kit.solid({ line: [new BoxGeometry(2 * wide, 0.13, 0.62).translate(0, 0.065, -0.31)] });
  const crank = kit.add(new Group());
  const cheek = () =>
    plate(
      [
        [-0.1, -0.2],
        [0.1, -0.2],
        [0.1, HALF + 0.1],
        [-0.1, HALF + 0.1],
      ],
      0.09,
    ).rotateY(Math.PI / 2);
  const side = (i: number) => (i === 0 || i === 3 ? 0 : Math.PI);
  crank.add(
    kit.solid({
      soft: [
        new CylinderGeometry(0.1, 0.1, 2 * wide + 0.5, 24).rotateZ(Math.PI / 2),
        ...X.flatMap((x, i) =>
          [-0.2, 0.2].map((dx) =>
            cheek()
              .rotateX(side(i))
              .translate(x + dx, 0, 0),
          ),
        ),
        ...X.map((x, i) =>
          new CylinderGeometry(0.075, 0.075, 0.36, 20).rotateZ(Math.PI / 2).translate(x, side(i) ? -HALF : HALF, 0),
        ),
      ],
      land: [new CylinderGeometry(0.95, 0.95, 0.16, 60).rotateZ(Math.PI / 2).translate(wide + 0.3, 0, 0)],
      ink: [new BoxGeometry(0.02, 0.24, 0.07).translate(wide + 0.39, 0.75, 0)],
    }),
  );
  const color = warmth(kit, 300, 480, 2300);
  const cylinders = X.map((x) => {
    const piston = kit.solid({
      lit: [new CylinderGeometry(R, R, 0.42, 36).translate(0, CROWN - 0.21, 0)],
      shade: [0.08, 0.15].map((y) => new CylinderGeometry(R + 0.006, R + 0.006, 0.02, 36).translate(0, CROWN - y, 0)),
    });
    const gas = new Mesh(
      new CylinderGeometry(R, R, 1, 32),
      new MeshLambertMaterial({ transparent: true, opacity: 0.8, depthWrite: false }),
    );
    gas.renderOrder = 2;
    kit.add(gas);
    // One valve lets the fresh gas in, the other lets the smoke out.
    const valves = [-0.18, 0.18].map((dx) => {
      const valve = kit.solid(
        {
          ink: [
            new CylinderGeometry(0.024, 0.024, 0.5, 12).translate(0, 0.28, 0),
            new CylinderGeometry(0.05, 0.13, 0.05, 20).translate(0, 0.02, 0),
          ],
        },
        { edge: null },
      );
      valve.position.set(x + dx, 0, 0);
      return valve;
    });
    return { x, piston, gas, valves, rod: kit.rod(0.06, 'soft'), flame: kit.shine(1.3, kit.color('hot'), 0.9) };
  });
  // Each of the four jobs is always done by exactly one cylinder, so four names are enough.
  const names = ['In', 'Squeeze', 'Push', 'Out'].map((name) => kit.label(name, [0, 0, 0]));
  return {
    draw(s, p) {
      const angle = s.angle / SLOWER;
      crank.rotation.x = angle;
      const left = CYLINDER.stroke / UNIT / (p.squeeze - 1);
      roof.position.y = lid + left;
      for (const [i, { x, piston, gas, valves, rod, flame }] of cylinders.entries()) {
        const phase = MotorSolver.phase(angle, i);
        const { warm, pressure, stage } = MotorSolver.gasAt(phase, p);
        const down = pistonAt(phase) / UNIT;
        const pin = TOP - down;
        piston.position.set(x, pin, 0);
        rod.between([x, HALF * Math.cos(phase), HALF * Math.sin(phase)], [x, pin, 0]);
        const high = down + left;
        gas.scale.y = high;
        gas.position.set(x, lid + left - high / 2, 0);
        gas.material.color.copy(color(warm));
        gas.material.opacity = 0.35 + 0.5 * Math.min(1, pressure / 30);
        const since = (phase - 2 * Math.PI) / 0.5;
        flame.visible = stage === 2 && since < 2.5;
        flame.material.opacity = 0.9 * Math.exp(-since);
        flame.position.set(x, lid + left - high / 2, 0.1);
        for (const [n, valve] of valves.entries())
          valve.position.y =
            lid + left - ((n === 0 && stage === 0) || (n === 1 && stage === 3) ? 0.12 * Math.sin(phase % Math.PI) : 0);
        names[stage]?.set(x, lid + 0.62, 0);
      }
    },
  };
};
export default world;
