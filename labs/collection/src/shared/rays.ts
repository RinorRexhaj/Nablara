import type { Dots, Lines } from '@nablara/scene/pieces';
import { type Fan, STEP } from '@nablara/sim/quake';
import type { Color } from 'three';

/** Draws every `skip`th way of a fan as far as its wave has come, on both sides of the quake. */
export function ways(lines: Lines, fan: Fan, time: number, skip: number, z: number, color?: Color): void {
  const JUMP = 4;
  for (let i = 0; i < fan.ways.length; i += skip) {
    const way = fan.ways[i];
    if (!way) continue;
    const end = Math.min(way.steps - 1, Math.floor(time / STEP));
    for (let from = 0; from < end; from += JUMP) {
      const to = Math.min(end, from + JUMP);
      const [ax, ay, bx, by] = [from * 2, from * 2 + 1, to * 2, to * 2 + 1].map((k) => way.points[k] ?? 0) as [
        number,
        number,
        number,
        number,
      ];
      for (const side of [-1, 1]) lines.line(side * ax, ay, z, side * bx, by, z, color);
    }
  }
}
/** Puts a dot on each wave that is still inside, on both sides, and returns how many there are. */
export function front(dots: Dots, fan: Fan, at: readonly number[], time: number, z: number): void {
  let n = 0;
  for (const [i, way] of fan.ways.entries()) {
    if (time > (way.steps - 1) * STEP) continue;
    for (const side of [-1, 1]) dots.put(n++, side * (at[i * 2] ?? 0), at[i * 2 + 1] ?? 0, z);
  }
  dots.show(n);
}
