import type { Kit } from '@nablara/lab/kit';
import { type Mesh, SphereGeometry, TorusGeometry } from 'three';

/** A pool ball with two thin rings round it, so that you can see it turn. */
export function poolBall(kit: Kit, radius: number, red: boolean): Mesh {
  const ring = () => new TorusGeometry(radius * 0.99, radius * 0.05, 8, 48);
  const bench = kit.ground === 'bench';
  const skin = red ? 'hot' : bench ? 'lit' : 'ink';
  const rings = red ? 'lit' : bench ? 'shade' : 'line';
  return kit.solid(
    { [skin]: [new SphereGeometry(radius, 36, 24)], [rings]: [ring(), ring().rotateX(Math.PI / 2)] },
    { edge: null },
  );
}

/** Turns a ball as the physics says. Its axes are the scene's. */
export function turn(ball: Mesh, turned: readonly number[], n: number): void {
  const [x = 0, y = 0, z = 0, w = 1] = turned.slice(n * 4, n * 4 + 4);
  ball.quaternion.set(x, y, z, w).normalize();
}
