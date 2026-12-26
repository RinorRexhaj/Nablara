import type { Role } from '@nablara/lab/define';
import type { Kit } from '@nablara/lab/kit';
import type { Point } from '@nablara/scene/pieces';
import {
  type BufferGeometry,
  CatmullRomCurve3,
  type Color,
  ExtrudeGeometry,
  Shape,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';

/** A flat shape in the x-y plane, this deep, with its middle at z = 0. */
export function plate(points: readonly (readonly [number, number])[], depth: number): BufferGeometry {
  const shape = new Shape(points.map(([x, y]) => new Vector2(x, y)));
  return new ExtrudeGeometry(shape, { depth, bevelEnabled: false }).translate(0, 0, -depth / 2);
}

/** A pipe through some points, with round corners. */
export function pipe(points: readonly Point[], radius: number, corner = 0.12, round = 10): BufferGeometry {
  const all: Vector3[] = [];
  for (const [i, point] of points.entries()) {
    const here = new Vector3(...point);
    const [before, after] = [points[i - 1], points[i + 1]];
    if (before && after)
      for (const other of [before, after]) {
        const way = new Vector3(...other).sub(here);
        all.push(here.clone().add(way.setLength(Math.min(corner, way.length() / 2.1))));
      }
    else all.push(here);
  }
  const curve = new CatmullRomCurve3(all, false, 'catmullrom', 0.15);
  return new TubeGeometry(curve, all.length * 8, radius, round, false);
}

/** The colour of something by its temperature in kelvin: like its surroundings at `middle`, blue below and red above. */
export function warmth(
  kit: Kit,
  cold: number,
  middle: number,
  hot: number,
  rest: Role = kit.ground === 'bench' ? 'body' : 'soft',
): (kelvin: number) => Color {
  const [below, above] = [kit.range(rest, 'field'), kit.range(rest, 'hot')];
  return (kelvin) =>
    kelvin < middle ? below((middle - kelvin) / (middle - cold)) : above((kelvin - middle) / (hot - middle));
}
