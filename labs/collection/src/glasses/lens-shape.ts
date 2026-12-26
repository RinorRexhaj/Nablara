import { type BufferGeometry, LatheGeometry, Vector2 } from 'three';

/** The glass that `throughLens` bends light with: both sides are parts of balls. Its axis is x. Lengths are in scene units. */
export function lensShape(curve: number, radius: number, middle: number): BufferGeometry {
  const half = curve > 0 ? Math.max(middle / 2, (curve * radius ** 2) / 2) : middle / 2;
  const depth = (r: number) => (Math.abs(curve) < 1e-9 ? 0 : (1 - Math.sqrt(1 - (r * curve) ** 2)) / curve);
  const steps = 14;
  const front = Array.from({ length: steps + 1 }, (_, i) => {
    const r = (radius * i) / steps;
    return new Vector2(r, Math.max(half - depth(r), 0.0004));
  });
  const back = front.map(({ x, y }) => new Vector2(x, -y)).reverse();
  return new LatheGeometry(
    [
      ...back
        .slice()
        .reverse()
        .map(({ x, y }) => new Vector2(x, y)),
      ...front.slice().reverse(),
    ],
    56,
  ).rotateZ(Math.PI / 2);
}
