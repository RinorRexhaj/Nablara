import { Quaternion, Vector3 } from 'three';
import { LAKES } from './lakes.ts';
import { LAND } from './land.ts';

export type Point = [longitude: number, latitude: number];

/**
 * Where the axis of Earth's magnet comes out in the north, in 2025: 80.79° N, 72.76° W.
 * Source: https://www.ncei.noaa.gov/products/wandering-geomagnetic-poles
 */
export const MAGNET_POLE: Point = [-72.76, 80.79];

const UP = new Vector3(0, 1, 0);
const RADIANS = Math.PI / 180;

/** A place on the map, with the map's own north pole up. Seen from above, east runs anticlockwise. */
export function place([longitude, latitude]: Point, radius = 1): Vector3 {
  const east = longitude * RADIANS;
  const north = latitude * RADIANS;
  const out = radius * Math.cos(north);
  return new Vector3(out * Math.cos(east), radius * Math.sin(north), -out * Math.sin(east));
}

/** Turns the map so that the chosen axis stands straight up. The longitude `facing` ends up toward +z. */
export function mapTurn(facing: number, up: 'magnet' | 'pole' = 'magnet'): Quaternion {
  const lean = new Quaternion();
  if (up === 'magnet') lean.setFromUnitVectors(place(MAGNET_POLE), UP);
  const front = place([facing, 0]).applyQuaternion(lean);
  return new Quaternion().setFromAxisAngle(UP, -Math.atan2(front.x, front.z)).multiply(lean);
}

/** The land as closed outlines, in degrees. */
export const outlines = (): Point[][] => LAND.map(unfold);

/** The large lakes, in the same way. */
export const lakes = (): Point[][] => LAKES.map(unfold);

function unfold(steps: readonly number[]): Point[] {
  const out: Point[] = [];
  let [x, y] = [0, 0];
  for (let i = 0; i < steps.length; i += 2) {
    x += steps[i] ?? 0;
    y += steps[i + 1] ?? 0;
    out.push([x / 10, y / 10]);
  }
  return out;
}
