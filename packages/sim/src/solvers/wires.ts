/**
 * The field of long, straight things that all lie the same way: wires with a current, and magnets. Every slice across them
 * looks the same, so the field is a flat picture. SI units: metres, amperes and tesla.
 */
export interface Wire {
  x: number;
  y: number;
  /** Toward the viewer, who looks at the slice with x to the right and y up. */
  amps: number;
}
type Point = readonly [x: number, y: number];

/** The magnetic constant over 2π, T m/A. */
const MU = 2e-7;

/**
 * The potential of the field, T m. The field runs along the lines where it stays the same, with the higher side on its left,
 * and it is as strong as the potential is steep. Within `thick` of its middle, a wire has its current spread out evenly.
 */
export function potential(wires: readonly Wire[], x: number, y: number, thick = 0): number {
  let sum = 0;
  for (const wire of wires) {
    const far = (x - wire.x) ** 2 + (y - wire.y) ** 2;
    const edge = thick ** 2;
    sum -= wire.amps * (far >= edge ? Math.log(far) : Math.log(edge) + far / edge - 1);
  }
  return (MU / 2) * sum;
}

/**
 * A magnet acts like a current that runs round its surface. `outline` goes round the slice of the magnet, against the clock,
 * and the magnet points to the right. `strength` is its magnetization, A/m.
 */
export function magnetWires(outline: readonly Point[], strength: number): Wire[] {
  return outline.map(([x, y], i) => {
    const [nextX, nextY] = outline[(i + 1) % outline.length] as Point;
    return { x: (x + nextX) / 2, y: (y + nextY) / 2, amps: strength * (x - nextX) };
  });
}
