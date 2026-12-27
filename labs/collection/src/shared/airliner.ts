import { type BufferGeometry, CapsuleGeometry } from 'three';
import { plate } from './shapes.ts';

/** A plain airliner, about 1.6 units long, that looks toward +x. Its right wing is on the side of +z. */
export function airliner(): { body: BufferGeometry[]; engines: BufferGeometry[] } {
  const wing = (side: number, root: number, tip: number, span: number, back: number) =>
    plate(
      [
        [root / 2, 0],
        [root / 2 - back, span],
        [root / 2 - back - tip, span],
        [-root / 2, 0],
      ],
      0.035,
    ).rotateX((side * Math.PI) / 2);
  return {
    body: [
      new CapsuleGeometry(0.12, 1.36, 8, 22).rotateZ(Math.PI / 2),
      ...[-1, 1].flatMap((side) => [
        wing(side, 0.42, 0.14, 0.95, 0.42),
        wing(side, 0.2, 0.09, 0.36, 0.17).translate(-0.68, 0.04, 0),
      ]),
      plate(
        [
          [0.12, 0],
          [-0.12, 0.32],
          [-0.26, 0.32],
          [-0.2, 0],
        ],
        0.03,
      ).translate(-0.6, 0.06, 0),
    ],
    engines: [-1, 1].map((side) =>
      new CapsuleGeometry(0.055, 0.16, 6, 14).rotateZ(Math.PI / 2).translate(0.12, -0.11, side * 0.4),
    ),
  };
}
