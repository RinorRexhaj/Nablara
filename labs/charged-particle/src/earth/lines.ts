import type { Vec3 } from '@nablara/sim';
import { EARTH_RADIUS, fieldAt } from '@nablara/sim/charged-particle';
import { Vector3 } from 'three';

/** Which way the magnet's lines point at a place given in Earth radii. A unit vector. */
export function lineDirection(at: Vector3, out = new Vector3()): Vector3 {
  const field: Vec3 = [0, 0, 0];
  fieldAt('earth', 0, at.x * EARTH_RADIUS, at.y * EARTH_RADIUS, at.z * EARTH_RADIUS, field);
  return out.fromArray(field).normalize();
}

/** One line of Earth's magnet, from the ground in the south to the ground in the north: r = reach × cos²(latitude). */
export function magnetLine(reach: number, turn: number, pieces = 72): Vector3[] {
  const end = Math.acos(Math.sqrt(1 / reach));
  return Array.from({ length: pieces + 1 }, (_, i) => {
    const latitude = end * ((2 * i) / pieces - 1);
    const radius = reach * Math.cos(latitude) ** 2;
    const out = radius * Math.cos(latitude);
    return new Vector3(out * Math.cos(turn), radius * Math.sin(latitude), -out * Math.sin(turn));
  });
}
