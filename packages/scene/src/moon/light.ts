import { Matrix4, type Quaternion, Vector3 } from 'three';

/** A slope of the ground that is as light or dark as the picture gets. The same number is in moon.manifest.json. */
export const STEEPEST = 0.36;
/** The colour of the Moon's ground on average, 0 to 1, as light. */
export const GROUND = 0.3;

const DEGREE = Math.PI / 180;
/** Where a place on the Moon is, from its middle. The side that faces Earth is at +x, and north is up. */
export function onMoon(east: number, north: number, out = new Vector3()): Vector3 {
  const [e, n] = [east * DEGREE, north * DEGREE];
  return out.set(Math.cos(n) * Math.cos(e), Math.sin(n), -Math.cos(n) * Math.sin(e));
}

const [ahead, up, side] = [new Vector3(), new Vector3(), new Vector3()];
const basis = new Matrix4();
/** Turns the Moon as it always is: with the same side toward Earth, and its north pole as far `north` as that allows. */
export function faceEarth(toEarth: Vector3, north: Vector3, out: Quaternion): Quaternion {
  ahead.copy(toEarth).normalize();
  up.copy(north).addScaledVector(ahead, -north.dot(ahead)).normalize();
  side.crossVectors(ahead, up);
  return out.setFromRotationMatrix(basis.makeBasis(ahead, up, side));
}

/**
 * How bright the Moon's ground looks, against the full moon's: `sun` and `eye` are how high the two stand over it, as sines, and `turn` is
 * the cosine of the angle between them. The dust on the Moon throws light back to where it came from. So the full moon is as bright at its
 * edge as in its middle, and not darker there like a ball of chalk. After Lommel, Seeliger and McEwen.
 */
export function moonlight(sun: number, eye: number, turn: number): number {
  if (sun <= 0) return 0;
  const dust = 0.55 + 0.45 * Math.max(0, turn);
  return (dust * 2 * sun) / (sun + Math.max(0.02, eye)) + (1 - dust) * sun;
}
