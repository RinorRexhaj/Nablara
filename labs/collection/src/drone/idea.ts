import type { SceneMaker } from '@nablara/lab/kit';
import type { Point } from '@nablara/scene/pieces';
import { DRONE, HANGS, type StandParams, type StandState } from '@nablara/sim/drone';
import { CylinderGeometry, Group, SphereGeometry } from 'three';
import { CORNERS, drone, ROUND } from './model.ts';

/** One scene unit is 10 cm. */
const UNIT = 0.1;
const ARM = DRONE.arm / UNIT;
const JOINT = 0.75;

const idea: SceneMaker<StandParams, StandState> = (kit) => {
  kit.bench(-1.4, 3, 2, 0.5);
  kit.solid({
    shade: [
      new CylinderGeometry(0.6, 0.66, 0.08, 40).translate(0, -1.36, 0),
      new CylinderGeometry(0.05, 0.07, 1.9, 16).translate(0, -0.4, 0),
      new SphereGeometry(0.09, 20, 14).translate(0, JOINT - 0.12, 0),
    ],
  });
  const joint = kit.add(new Group());
  joint.position.y = JOINT;
  const { body, propellers } = drone(kit, ARM);
  body.position.y = -HANGS / UNIT;
  joint.add(body);
  const pushes = CORNERS.map(() => {
    const arrow = kit.arrow('push', 0.12);
    body.add(arrow);
    return arrow;
  });
  // A bow round each propeller, with an arrowhead, says which way it goes round.
  const ring = (n: number): Point[] =>
    Array.from({ length: 12 }, (_, i): Point => {
      const angle = 0.6 + ((ROUND[n] ?? 1) > 0 ? 1 : -1) * (i / 11) * 1.9 * -1 + (n < 2 ? 0 : Math.PI);
      const [x, z] = CORNERS[n] ?? [0, 0];
      return [x * ARM + 0.8 * Math.cos(angle), 0.24, z * ARM + 0.8 * Math.sin(angle)];
    });
  for (let n = 0; n < 4; n++) {
    const points = ring(n);
    body.add(
      kit.lines(
        points.slice(1).flatMap((point, i) => [points[i] as Point, point]),
        'going',
      ),
    );
    const head = kit.arrow('going', 0.12);
    const [[ax, , az], [bx, , bz]] = points.slice(-2) as [Point, Point];
    head.set(ax, 0.24, az, bx - ax, 0, bz - az, 0.14 / Math.hypot(bx - ax, bz - az));
    body.add(head);
  }
  // A cross on the floor shows where forward was at the start.
  kit.lines(
    [
      [0, -1.39, 0],
      [2.4, -1.39, 0],
      [2.4, -1.39, 0],
      [2.2, -1.39, -0.12],
      [2.4, -1.39, 0],
      [2.2, -1.39, 0.12],
    ],
    'soft',
  );
  kit.label('Front', [2.75, -1.39, 0]);
  return {
    draw(s, p, time) {
      joint.rotation.set(0, 0, 0);
      joint.rotateY(s.turned);
      joint.rotateZ(-s.forward);
      joint.rotateX(s.right);
      const speeds = [p.fl, p.fr, p.bl, p.br];
      for (const [i, propeller] of propellers.entries()) {
        const push = speeds[i] ?? 0;
        // Push grows with the square of the speed. Drawn about 30 times slower than it is.
        propeller.rotation.y = -(ROUND[i] ?? 1) * time * 12 * Math.sqrt(push / 3);
        const [x, z] = CORNERS[i] ?? [0, 0];
        pushes[i]?.set(x * ARM, 0.3, z * ARM, 0, push, 0, 0.3);
      }
    },
  };
};
export default idea;
