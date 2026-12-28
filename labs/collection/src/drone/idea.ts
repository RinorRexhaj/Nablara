import type { SceneMaker } from '@nablara/lab/kit';
import type { Point } from '@nablara/scene/pieces';
import { DRONE, HANGS, type StandParams, type StandState } from '@nablara/sim/drone';
import { BufferAttribute, type Color, CylinderGeometry, Group, Mesh, MeshBasicMaterial, SphereGeometry } from 'three';
import { AXLE, CORNERS, type DroneMaker, ROUND } from './model.ts';

/** One scene unit is 10 cm. */
export const UNIT = 0.1;
export const ARM = DRONE.arm / UNIT;
/** How high the joint is over the drone's middle, which hangs level at the middle of the scene. */
export const JOINT = HANGS / UNIT;
export const FLOOR = -1.75;
/** How long the arrow of a push is for each newton, and where it starts over the middle of the drone. */
export const PUSH = { long: 0.2, from: AXLE / UNIT + 0.1 };
/** The bow round a propeller: how far from its axle, and how long it is for each newton, in radians. */
export const BOW = { out: 0.74, turn: 0.72, high: AXLE / UNIT + 0.13 };
/** The bow for the twist on the drone: how far from its middle, and how long for each newton between the two pairs, in radians. */
const TWIST = { out: 0.86, turn: 0.75, high: 0.62 };
/** How much of the rod is drawn. */
const ROD = 1.25;
function rod(near: Color, far: Color): Mesh {
  const shape = new CylinderGeometry(0.028, 0.028, ROD, 12, 8, true).translate(0, ROD / 2, 0);
  const at = shape.getAttribute('position');
  const paint = new Float32Array(at.count * 3);
  for (let k = 0; k < at.count; k++)
    near
      .clone()
      .lerp(far, (at.getY(k) / ROD) ** 1.5)
      .toArray(paint, 3 * k);
  shape.setAttribute('color', new BufferAttribute(paint, 3)).translate(0, JOINT, 0);
  return new Mesh(shape, new MeshBasicMaterial({ vertexColors: true }));
}
/** Pieces of a bow. */
const PIECES = 18;

export const idea =
  (make: DroneMaker): SceneMaker<StandParams, StandState> =>
  (kit) => {
    kit.bench(FLOOR, 3, 2, 0.5);
    // A thin rod from above, with the joint at its end. It fades out before it reaches the words over the scene.
    kit.add(rod(kit.color('shade'), kit.color('ground')));
    kit.solid({ soft: [new SphereGeometry(0.085, 20, 14).translate(0, JOINT, 0)] }, { edge: null });
    const joint = kit.add(new Group());
    joint.position.y = JOINT;
    const { body: drone, propellers } = make();
    drone.scale.setScalar(1 / UNIT);
    // Everything that tips and turns with the drone, around its middle.
    const body = new Group();
    body.position.y = -JOINT;
    const neck = kit.solid(
      { shade: [new CylinderGeometry(0.045, 0.07, JOINT - 0.4, 14).translate(0, (JOINT + 0.32) / 2, 0)] },
      { edge: null },
    );
    body.add(drone, neck);
    joint.add(body);

    const pushes = CORNERS.map(() => {
      const arrow = kit.arrow('push', 0.12);
      body.add(arrow);
      return arrow;
    });
    /** A bent arrow around an axle. It can be longer and shorter. */
    const bow = (role: 'going' | 'push', width: number, head: number) => {
      const line = kit.curve(PIECES, role, width);
      const tip = kit.arrow(role, head);
      body.add(line, tip);
      const points = new Float32Array((PIECES + 1) * 3);
      return ([x, y, z]: Point, out: number, from: number, turn: number) => {
        line.visible = tip.visible = Math.abs(turn) > 0.02;
        if (!line.visible) return;
        const long = head * 3.6;
        // The line ends inside the head, so that its end doesn't stick out in front.
        const short = turn - Math.sign(turn) * Math.min(Math.abs(turn) * 0.5, (long * 0.6) / out);
        for (let i = 0; i <= PIECES; i++) {
          const angle = from + (short * i) / PIECES;
          points.set([x + out * Math.cos(angle), y, z + out * Math.sin(angle)], i * 3);
        }
        line.through(points);
        const end = from + short;
        const way = Math.sign(turn);
        tip.set(
          x + out * Math.cos(end) - way * -Math.sin(end) * long * 0.4,
          y,
          z + out * Math.sin(end) - way * Math.cos(end) * long * 0.4,
          -way * Math.sin(end),
          0,
          way * Math.cos(end),
          long * 1.02,
        );
      };
    };
    const rings = CORNERS.map(() => bow('going', 2.5, 0.075));
    const twists = [1, -1].map(() => bow('push', 5, 0.13));

    // An arrow on the floor shows where forward was at the start.
    kit.lines(
      [
        [0, FLOOR, 0],
        [2.4, FLOOR, 0],
        [2.4, FLOOR, 0],
        [2.2, FLOOR, -0.12],
        [2.4, FLOOR, 0],
        [2.2, FLOOR, 0.12],
      ],
      'soft',
    );
    kit.label('Front', [2.75, FLOOR, 0]);
    return {
      draw(s, p, time) {
        joint.rotation.set(0, 0, 0);
        joint.rotateY(s.turned);
        joint.rotateZ(-s.forward);
        joint.rotateX(s.right);
        const speeds = [p.fl, p.fr, p.bl, p.br];
        for (const [i, propeller] of propellers.entries()) {
          const push = speeds[i] ?? 0;
          const round = ROUND[i] ?? 1;
          // Push grows with the square of the speed. Drawn about 30 times slower than it is.
          propeller.rotation.y = -round * time * 12 * Math.sqrt(push / 3);
          const [x, z] = CORNERS[i] ?? [0, 0];
          pushes[i]?.set(x * ARM, PUSH.from, z * ARM, 0, push, 0, PUSH.long);
          // On the outer side, and longer for a fast one. Its middle stays where it is.
          const turn = round * BOW.turn * (push - 1);
          rings[i]?.([x * ARM, BOW.high, z * ARM], BOW.out, Math.atan2(z, x) - turn / 2, turn);
        }
        // What is left when the twists of both pairs are added up. The drone turns against the propellers that push harder.
        const left = -(p.fl + p.br - p.fr - p.bl) * TWIST.turn;
        for (const [i, twist] of twists.entries())
          twist([0, TWIST.high, 0], TWIST.out, Math.PI * (i + 0.5) - left / 2, left);
      },
    };
  };
