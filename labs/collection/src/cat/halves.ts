import { type Group, Quaternion, Vector3 } from 'three';

const ALONG = new Vector3(1, 0, 0);
const swing = new Quaternion();
const tilt = new Quaternion();
const roll = new Quaternion();
const across = new Vector3(0, 0, 1);

/** What both labs' states say about the body, in radians. */
export interface Bent {
  bend: number;
  roll: number;
  swung: number;
}

/**
 * Turns the two halves of a body that is bent in the middle. The front half lies along +x and the back half along −x, with
 * the feet up, and it bends toward the feet. Each half first rolls about its own axis, then tilts, then swings.
 */
export function bendHalves(front: Group, back: Group, { bend, roll: rolled, swung }: Bent): void {
  swing.setFromAxisAngle(ALONG, swung);
  roll.setFromAxisAngle(ALONG, rolled);
  for (const [half, side] of [
    [front, 1],
    [back, -1],
  ] as const) {
    tilt.setFromAxisAngle(across, (side * bend) / 2);
    half.quaternion.copy(swing).multiply(tilt).multiply(roll);
  }
}
