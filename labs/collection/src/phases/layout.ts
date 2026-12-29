import type { Point } from '@nablara/scene/pieces';
import { fromSun, NEW_TO_NEW } from '@nablara/sim/moon';
import type { Vector3 } from 'three';

/** Where things stand in "The idea". Earth is the middle of it all, and one unit is about 3 of its radii. */
export const [WAY, EARTH, MOON] = [1.3, 0.36, 0.19];
/** How far Earth's shadow is drawn. It has to reach past the full moon. */
export const SHADOW = 2.05;
/** The round picture "From Earth": how far to the right of Earth and above it, as you see it, and its radius. */
export const BOARD = { right: 3.35, up: 0.28, size: 0.86 };
/** Its name stands this far above its middle. */
export const NAME = BOARD.size + 0.2;

/** The Moon's place at an angle from the Sun. Sunlight comes from the left. */
export const moonAt = (angle: number): Point => [-WAY * Math.cos(angle), 0, WAY * Math.sin(angle)];
/** The days since new moon at a place, whichever way round the Moon was led there. */
export const daysAt = ({ x, z }: Pick<Vector3, 'x' | 'z'>): number => {
  const turn = Math.atan2(z, -x) / (2 * Math.PI);
  return (turn < 0 ? turn + 1 : turn) * NEW_TO_NEW;
};
/** The way that the Moon can be led, closed at new moon. */
export const ROUND = Array.from({ length: 145 }, (_, i): Point => moonAt(fromSun((NEW_TO_NEW * i) / 144)));

/** Where the middle of the round picture is, for a viewer whose picture has this way to the right and this way up. */
export const boardAt = (right: Vector3, up: Vector3, out: Vector3): Vector3 =>
  out.copy(right).multiplyScalar(BOARD.right).addScaledVector(up, BOARD.up);
