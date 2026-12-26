import type { Vector3 } from 'three';

/** Near a pole the push arrow gets very long. Names that kept clear of all of it would leap away, so a part may pass behind. */
const LONGEST_PUSH = 1.25;

/**
 * How far from the middle of its turn a ball and its two arrows reach. The way it is going is always square to the line from
 * the ball to the middle, and the push points along that line, so this stays the same all the way round.
 */
export function turnReach(middle: Vector3, ball: Vector3, ballRadius: number, arrows: { going: number; push: number }) {
  const radius = middle.distanceTo(ball);
  const going = Math.hypot(radius, ballRadius + arrows.going);
  return Math.max(going, Math.min(ballRadius + arrows.push - radius, going * LONGEST_PUSH));
}
