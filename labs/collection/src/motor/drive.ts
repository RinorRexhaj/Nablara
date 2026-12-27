import type { Kit } from '@nablara/lab/kit';
import { Arrows, COPPER } from '@nablara/scene/pieces';
import { CAR, type DriveState } from '@nablara/sim/magnets';
import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshLambertMaterial,
} from 'three';
import { painted, plate } from '../shared/shapes.ts';
import { AXLE, MOTOR_AT } from './car.ts';
import { SLOWER } from './index.ts';

/** The middle of the motor. It lies crosswise in front of the back axle, m. */
export const MOTOR = [MOTOR_AT, 0.41] as const;
const COILS = 12;
const TURN = (2 * Math.PI) / COILS;
/** Its magnet, the gap around it, and the outside of its iron. */
const [MAGNET, BORE, OUT] = [0.08, 0.088, 0.165];
const HALF = 0.13;
/** Two pairs of gears, each three to one: together nine. */
const [SMALL, LARGE] = [0.035, 0.105];

const arc = (r: number, from: number, to: number, n = 10) =>
  Array.from({ length: n + 1 }, (_, i): [number, number] => {
    const turn = from + ((to - from) * i) / n;
    return [r * Math.cos(turn), r * Math.sin(turn)];
  });
const gear = (r: number, n: number, z: number) => {
  const points: [number, number][] = [];
  for (let i = 0; i < n * 2; i++)
    for (const d of [-0.28, 0.28]) {
      const [out, turn] = [i % 2 ? r - 0.004 : r + 0.004, ((i + d) * Math.PI) / n];
      points.push([out * Math.cos(turn), out * Math.sin(turn)]);
    }
  // Holes, so that one can see it turn.
  const holes = Array.from({ length: r > 0.06 ? 5 : 0 }, (_, i) => {
    const turn = (i / 5) * 2 * Math.PI;
    return arc(0.022, 0, 2 * Math.PI, 12).map(([x, y]): [number, number] => [
      x + 0.62 * r * Math.cos(turn),
      y + 0.62 * r * Math.sin(turn),
    ]);
  });
  return plate(points, 0.032, holes).translate(0, 0, z);
};
/** A flat ring. */
const ring = (inner: number, outer: number, deep: number) =>
  plate(arc(outer, 0, 2 * Math.PI, 48), deep, [arc(inner, 0, 2 * Math.PI, 40)]);

/** The motor of the car, open at its side, and the gears that hand its motion to the back axle. */
export class Motor extends Group {
  private readonly rotor = new Group();
  private readonly coils: InstancedMesh;
  private readonly gears: { mesh: Mesh; share: number }[];
  private readonly field: Arrows;
  private readonly axle: Mesh;
  private readonly glow: (share: number) => Color;

  constructor(kit: Kit) {
    super();
    this.position.set(MOTOR[0], MOTOR[1], 0);
    const lit = () => new MeshLambertMaterial({ vertexColors: true });
    const each = Array.from({ length: COILS }, (_, i) => i);
    const block = (i: number, inner: number, outer: number, fill: number, deep: number) => {
      const [a, b] = [((i - fill / 2) * 2 * Math.PI) / COILS, ((i + fill / 2) * 2 * Math.PI) / COILS];
      return plate([...arc(outer, a, b, 4), ...arc(inner, b, a, 4)], deep);
    };
    // The iron: a ring with teeth, and the coils between them.
    const iron = [
      ...each.map((i) => block(i, 0.128, OUT, 1, 2 * HALF)),
      ...each.map((i) => block(i + 0.5, BORE, 0.13, 0.3, 2 * HALF)),
    ];
    const still = new Mesh(
      painted([
        ['#7d8991', iron],
        [
          '#59646d',
          [
            ring(BORE, OUT + 0.014, 0.012).translate(0, 0, -HALF - 0.02),
            // Feet for the box with the electronics.
            ...[-0.09, 0.09].map((x) => new BoxGeometry(0.03, 0.09, 0.2).translate(x, 0.18, 0)),
          ],
        ],
      ]),
      lit(),
    );
    this.coils = new InstancedMesh(block(0, 0.093, 0.127, 0.66, 2 * HALF + 0.05), new MeshLambertMaterial(), COILS);
    for (const i of each) this.coils.setMatrixAt(i, new Matrix4().makeRotationZ(TURN * i));
    this.glow = kit.range(COPPER, new Color('#ffdf7a'));

    const half = (from: number) => plate(arc(MAGNET, from, from + Math.PI, 20), 2 * HALF + 0.03);
    const halves = new Mesh(
      painted([
        ['#2b343d', [half(-Math.PI / 2)]],
        ['#eef1f2', [half(Math.PI / 2)]],
      ]),
      lit(),
    );
    const shaft = new Mesh(
      new CylinderGeometry(0.016, 0.016, 0.42, 16).rotateX(Math.PI / 2).translate(0, 0, -0.03),
      new MeshLambertMaterial({ color: 0xc3ccd1 }),
    );
    this.rotor.add(halves, shaft);

    const steel = new MeshLambertMaterial({ vertexColors: true });
    const [ax, ay] = [-AXLE - MOTOR[0], CAR.wheel - MOTOR[1]];
    const wheels = [
      { at: [0, 0], share: 1, shapes: [gear(SMALL, 10, -0.19)] },
      { at: [ax / 2, ay / 2], share: -1 / 3, shapes: [gear(LARGE, 30, -0.19), gear(SMALL, 10, -0.235)] },
      {
        at: [ax, ay],
        share: 1 / 9,
        shapes: [
          gear(LARGE, 30, -0.235),
          new CylinderGeometry(0.02, 0.02, 0.5, 14).rotateX(Math.PI / 2).translate(0, 0, -0.48),
        ],
      },
    ] as const;
    this.gears = wheels.map(({ at, share, shapes }) => {
      const mesh = new Mesh(painted([['#b4bfc6', shapes]]), steel);
      mesh.position.set(at[0], at[1], 0);
      return { mesh, share };
    });
    // The half of the axle that leads to the viewer would hide the motor from close by.
    this.axle = new Mesh(new CylinderGeometry(0.02, 0.02, 1, 14).rotateX(Math.PI / 2).translate(0, 0, 0.26), steel);
    this.axle.geometry.setAttribute(
      'color',
      new BufferAttribute(new Float32Array(this.axle.geometry.getAttribute('position').count * 3).fill(0.5), 3),
    );
    this.axle.position.set(ax, ay, 0);
    this.field = new Arrows(24, kit.color('field'), 1.1);
    this.add(still, this.axle, this.rotor, this.field, ...this.gears.map(({ mesh }) => mesh), this.coils);
    still.castShadow = true;
    for (const part of [this.rotor, this.field, this.coils]) kit.keep(part);
  }

  /** It is always drawn SLOWER times slower than it is. In real time it turns too fast to see. */
  draw(s: Readonly<DriveState>, close: boolean): void {
    const angle = s.angle / SLOWER;
    this.rotor.rotation.z = -angle;
    for (const { mesh, share } of this.gears) mesh.rotation.z = -angle * share;
    this.axle.visible = !close;
    const strong = s.current / CAR.most;
    // Pulling, the field runs a quarter turn ahead. Braking, a quarter turn behind.
    const ahead = -angle - Math.sign(s.current) * (Math.PI / 2);
    // Coils light up where the current is strongest: a quarter turn beside the field.
    for (let i = 0; i < COILS; i++)
      this.coils.setColorAt(i, this.glow(Math.abs(strong) * Math.abs(Math.sin(TURN * i - ahead))));
    if (this.coils.instanceColor) this.coils.instanceColor.needsUpdate = true;
    // The field of the coils is the same everywhere inside them.
    this.field.wipe();
    const long = 0.052 * Math.sqrt(Math.abs(strong));
    if (close && long > 0.004)
      for (let i = -2; i <= 2; i++)
        for (let j = -2; j <= 2; j++)
          if (Math.hypot(i, j) < 2.3)
            this.field.put(i * 0.034, j * 0.034, HALF + 0.03, Math.cos(ahead), Math.sin(ahead), 0, long);
    this.field.done();
  }
}
