import type { Kit } from '@nablara/lab/kit';
import { limb, type Point } from '@nablara/scene/pieces';
import { BoxGeometry, CylinderGeometry, Group, type Mesh, SphereGeometry } from 'three';

/** Where the propellers are: forward is +x and right is +z. Front left, front right, back left, back right. */
export const CORNERS: readonly (readonly [number, number])[] = [
  [1, -1],
  [1, 1],
  [-1, -1],
  [-1, 1],
];
/** Front left and back right go round with the clock, the other two against it. */
export const ROUND = [1, -1, -1, 1];

/** A drone with four propellers. `arm` is how far they are from its middle, forward and sideways. */
export function drone(kit: Kit, arm: number): { body: Group; propellers: Mesh[] } {
  const body = new Group();
  const size = arm / 1.4;
  const arms = CORNERS.map(([x, z]) =>
    limb([x * 0.3 * size, 0, z * 0.25 * size], [x * arm, 0.05 * size, z * arm], 0.06 * size),
  );
  const motors = CORNERS.map(([x, z]) =>
    new CylinderGeometry(0.1 * size, 0.12 * size, 0.2 * size, 18).translate(x * arm, 0.12 * size, z * arm),
  );
  body.add(
    kit.solid({
      body: [new BoxGeometry(1.15 * size, 0.28 * size, 0.62 * size)],
      shade: arms,
      soft: [...motors, new SphereGeometry(0.15 * size, 18, 12).translate(0.62 * size, -0.06 * size, 0)],
    }),
  );
  const propellers = CORNERS.map(([x, z]) => {
    const blades: Point[] = [
      [-0.62 * size, 0, 0],
      [0.62 * size, 0, 0],
    ];
    const [a, b] = blades as [Point, Point];
    const propeller = kit.solid({ ink: [limb(a, b, 0.035 * size).scale(1, 0.4, 2.2)] }, { edge: null });
    propeller.position.set(x * arm, 0.25 * size, z * arm);
    body.add(propeller);
    return propeller;
  });
  kit.add(body);
  return { body, propellers };
}
