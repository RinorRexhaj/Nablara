import { lineHeads, segments, token } from '@nablara/scene';
import { CHAMBER_HALF_LENGTH } from '@nablara/sim/charged-particle';
import {
  BoxGeometry,
  DirectionalLight,
  HemisphereLight,
  Mesh,
  MeshLambertMaterial,
  type Object3D,
  TorusGeometry,
  Vector3,
} from 'three';

/** Height of the bench, m. The middle of the magnet is at 0. */
export const FLOOR = -0.66;
const RING_RADIUS = 0.56;
const LINE_SPACING = 0.34;

/** Two quiet rings and the lines between them. The lines are straight and evenly spaced because the solver's field is even. */
export function magnet(): Object3D[] {
  const ends: Vector3[] = [];
  const heads: { point: Vector3; direction: Vector3 }[] = [];
  const direction = new Vector3(1, 0, 0);
  for (const [row, y] of [-LINE_SPACING, 0, LINE_SPACING].entries())
    for (const [column, z] of [-LINE_SPACING, 0, LINE_SPACING].entries()) {
      ends.push(new Vector3(-1.12, y, z), new Vector3(1.12, y, z));
      heads.push({ point: new Vector3(-0.45 + ((row + column) % 3) * 0.5, y, z), direction }); // staggered, so they don't hide each other
    }
  const field = token('--phys-field-bench');
  const body = new MeshLambertMaterial({ color: token('--bench-body') });
  const rings = [-CHAMBER_HALF_LENGTH, CHAMBER_HALF_LENGTH].flatMap((x) => {
    const ring = new Mesh(new TorusGeometry(RING_RADIUS, 0.024, 16, 80), body);
    ring.rotation.y = Math.PI / 2;
    ring.position.x = x;
    const foot = new Mesh(new BoxGeometry(0.1, 0.09, 0.42), body);
    foot.position.set(x, FLOOR + 0.045, 0);
    return [ring, foot];
  });
  return [segments(ends, field), lineHeads(heads, 0.05, field), ...rings];
}

/** The pale work surface every "The idea" stands on, and its light. */
export function bench(): Object3D[] {
  const ends: Vector3[] = [];
  for (let x = -1.5; x <= 1.5; x += 0.25) ends.push(new Vector3(x, FLOOR, -0.75), new Vector3(x, FLOOR, 0.75));
  for (let z = -0.75; z <= 0.75; z += 0.25) ends.push(new Vector3(-1.5, FLOOR, z), new Vector3(1.5, FLOOR, z));
  const lamp = new DirectionalLight(0xffffff, 1.6);
  lamp.position.set(-2, 4, 3);
  return [segments(ends, token('--bench-line')), new HemisphereLight(0xffffff, 0xaab4b8, 2.4), lamp];
}
