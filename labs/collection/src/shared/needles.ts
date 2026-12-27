import type { Role } from '@nablara/lab/define';
import type { Kit } from '@nablara/lab/kit';
import type { Point } from '@nablara/scene/pieces';

export interface Needles {
  /** `field` gives the field at a place. A needle is longest where the field is as strong as `full`, or stronger. */
  draw(field: (place: Point) => Point, full: number): void;
}

/**
 * Little needles, each lying along the field at its place, with a head that shows which way the field points. They are longer
 * where the field is stronger, but not in proportion: fields differ too much for that.
 */
export function needles(
  kit: Kit,
  places: readonly Point[],
  long: number,
  normal: Point,
  role: Role = 'field',
): Needles {
  const lines = kit.moving(places.length * 3, role);
  return {
    draw(field, full) {
      lines.wipe();
      for (const place of places) {
        const [x, y, z] = place;
        const [u, v, w] = field(place);
        const size = Math.hypot(u, v, w);
        const half = (long / 2) * Math.min(1, (size / full) ** 0.45);
        if (!(half > long * 0.04)) continue;
        const [a, b, c] = [(u / size) * half, (v / size) * half, (w / size) * half];
        lines.line(x - a, y - b, z - c, x + a, y + b, z + c);
        // The head opens in the plane that the needles lie in.
        const [p, q, r] = [b * normal[2] - c * normal[1], c * normal[0] - a * normal[2], a * normal[1] - b * normal[0]];
        for (const side of [-0.32, 0.32])
          lines.line(x + a, y + b, z + c, x + a * 0.45 + p * side, y + b * 0.45 + q * side, z + c * 0.45 + r * side);
      }
      lines.show();
    },
  };
}

/** Places on a flat grid. `at` puts them into the scene. */
export function gridOf(halfX: number, halfY: number, cell: number, at: (x: number, y: number) => Point): Point[] {
  const places: Point[] = [];
  const [nx, ny] = [Math.floor(halfX / cell), Math.floor(halfY / cell)];
  for (let j = -ny; j <= ny; j++) for (let i = -nx; i <= nx; i++) places.push(at(i * cell, j * cell));
  return places;
}
