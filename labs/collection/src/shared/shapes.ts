import type { Role } from '@nablara/lab/define';
import type { Kit } from '@nablara/lab/kit';
import type { Point } from '@nablara/scene/pieces';
import {
  BufferAttribute,
  type BufferGeometry,
  CatmullRomCurve3,
  Color,
  CylinderGeometry,
  ExtrudeGeometry,
  Path,
  Quaternion,
  Shape,
  TubeGeometry,
  Vector2,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Outline = readonly (readonly [number, number])[];
/** A flat shape in the x-y plane, this deep, with its middle at z = 0. It may have holes. */
export function plate(points: Outline, depth: number, holes: readonly Outline[] = []): BufferGeometry {
  const corners = (outline: Outline) => outline.map(([x, y]) => new Vector2(x, y));
  const shape = new Shape(corners(points));
  shape.holes.push(...holes.map((hole) => new Path(corners(hole))));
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

/** A straight bar from one point to another. */
export function bar(from: Point, to: Point, radius: number, round = 8): BufferGeometry {
  const [a, b] = [new Vector3(...from), new Vector3(...to)];
  const way = b.clone().sub(a);
  const turn = new Quaternion().setFromUnitVectors(new Vector3(0, 1, 0), way.clone().normalize());
  const middle = a.add(b).divideScalar(2);
  return new CylinderGeometry(radius, radius, way.length(), round)
    .applyQuaternion(turn)
    .translate(middle.x, middle.y, middle.z);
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

/** Shapes of many colours joined into one, for a material with `vertexColors`. The shapes are used up. */
export function painted(all: readonly (readonly [string, readonly BufferGeometry[]])[]): BufferGeometry {
  const shapes = all.flatMap(([hex, some]) => {
    const { r, g, b } = new Color(hex);
    return some.map((shape) => {
      const plain = shape.index ? shape.toNonIndexed() : shape;
      if (plain !== shape) shape.dispose();
      const paint = new Float32Array(plain.getAttribute('position').count * 3);
      for (let i = 0; i < paint.length; i += 3) paint.set([r, g, b], i);
      plain.deleteAttribute('uv');
      return plain.setAttribute('color', new BufferAttribute(paint, 3));
    });
  });
  const joined = mergeGeometries(shapes);
  for (const shape of shapes) shape.dispose();
  return joined;
}
