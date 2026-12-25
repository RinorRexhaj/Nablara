import { lineHeads, segments } from '@nablara/scene';
import { type Color, type Material, type Object3D, Vector3 } from 'three';
import { lineDirection, magnetLine } from './lines.ts';

/** Eight lines around Earth, `reach` Earth radii out at the equator. `heads` adds cones that show which way they point. */
export function magnetLines(
  reach: number,
  color: Color,
  opacity: number,
  heads = false,
  turn = 0,
): (Object3D & { material: Material })[] {
  const lines = Array.from({ length: 8 }, (_, i) => magnetLine(reach, turn + (i * Math.PI) / 4));
  const ends = lines.flatMap((line) => line.slice(1).flatMap((to, i) => [line[i] ?? to, to]));
  const drawn = segments(ends, color, opacity);
  if (!heads) return [drawn];
  const middles = lines.map((line) => line[(line.length - 1) / 2] ?? new Vector3());
  return [
    drawn,
    lineHeads(
      middles.map((point) => ({ point, direction: lineDirection(point) })),
      0.13,
      color,
    ),
  ];
}
