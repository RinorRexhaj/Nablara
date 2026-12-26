import type { Vec3 } from './solver.ts';

/** Small tools for following light. Directions are unit vectors. */
export const dot = (a: Readonly<Vec3>, b: Readonly<Vec3>): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const along = (from: Readonly<Vec3>, way: Readonly<Vec3>, distance: number): Vec3 => [
  from[0] + way[0] * distance,
  from[1] + way[1] * distance,
  from[2] + way[2] * distance,
];
export const unit = (v: Readonly<Vec3>): Vec3 => {
  const size = Math.hypot(...v) || 1;
  return [v[0] / size, v[1] / size, v[2] / size];
};
export const cross = (a: Readonly<Vec3>, b: Readonly<Vec3>): Vec3 => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];

/** Off a mirror. It doesn't matter which side `normal` points to. */
export function reflect(way: Readonly<Vec3>, normal: Readonly<Vec3>): Vec3 {
  return along(way, normal, -2 * dot(way, normal));
}

/**
 * Into another material, by Snell's law. `slower` is how many times slower light is behind the surface than in front of it.
 * Null when no light gets through: then the surface is a perfect mirror.
 */
export function refract(way: Readonly<Vec3>, normal: Readonly<Vec3>, slower: number): Vec3 | null {
  const facing = dot(way, normal) > 0 ? -1 : 1; // the normal has to point against the light
  const straight = -facing * dot(way, normal);
  const left = 1 - (1 - straight ** 2) / slower ** 2;
  if (left < 0) return null;
  const push = facing * (straight / slower - Math.sqrt(left));
  return unit([
    way[0] / slower + normal[0] * push,
    way[1] / slower + normal[1] * push,
    way[2] / slower + normal[2] * push,
  ]);
}

/** How far along a line a ball is hit: where it goes in and where it comes out. Null when it misses. */
export function hitBall(
  from: Readonly<Vec3>,
  way: Readonly<Vec3>,
  middle: Readonly<Vec3>,
  radius: number,
): [near: number, far: number] | null {
  const to: Vec3 = [from[0] - middle[0], from[1] - middle[1], from[2] - middle[2]];
  const half = dot(to, way);
  const under = half ** 2 - dot(to, to) + radius ** 2;
  if (under < 0) return null;
  const root = Math.sqrt(under);
  return [-half - root, -half + root];
}

/** Which share of the light a clear surface throws back, for light that vibrates across and along the plane of the bounce. */
export function mirrored(cosine: number, slower: number): [across: number, along: number] {
  const sine = Math.sqrt(Math.max(0, 1 - cosine ** 2)) / slower;
  if (sine >= 1) return [1, 1];
  const inside = Math.sqrt(1 - sine ** 2);
  return [
    ((cosine - slower * inside) / (cosine + slower * inside)) ** 2,
    ((inside - slower * cosine) / (inside + slower * cosine)) ** 2,
  ];
}
