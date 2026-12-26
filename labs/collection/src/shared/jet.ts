import { type BufferGeometry, CapsuleGeometry, ConeGeometry } from 'three';
import { plate } from './shapes.ts';

/** A slim jet with swept wings, one unit long. It flies toward +x. */
export function jet(): BufferGeometry[] {
  const wing = (side: number) =>
    plate(
      [
        [0.16, 0],
        [-0.24, 0.34],
        [-0.36, 0.34],
        [-0.34, 0],
      ],
      0.02,
    ).rotateX((side * Math.PI) / 2);
  return [
    new CapsuleGeometry(0.055, 0.62, 6, 18).rotateZ(Math.PI / 2).translate(-0.08, 0, 0),
    new ConeGeometry(0.052, 0.26, 18).rotateZ(-Math.PI / 2).translate(0.38, 0, 0),
    wing(1),
    wing(-1),
    plate(
      [
        [-0.26, 0.03],
        [-0.42, 0.24],
        [-0.5, 0.24],
        [-0.44, 0.03],
      ],
      0.018,
    ),
  ];
}
