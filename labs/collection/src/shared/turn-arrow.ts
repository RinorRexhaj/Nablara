import type { Role } from '@nablara/lab/define';
import type { Kit } from '@nablara/lab/kit';

const PIECES = 26;
/** A curved arrow in a flat circle at a height. It says how fast something turns, and which way. */
export function turnArrow(kit: Kit, role: Role, radius: number, y: number, width = 4) {
  const curve = kit.curve(PIECES + 3, role, width);
  return {
    /** Begins at `from` and goes on by `angle`, both in radians, counted as Three.js counts turns around y. */
    show(from: number, angle: number): void {
      curve.visible = Math.abs(angle) > 0.05;
      const point = (a: number, r: number) => [r * Math.sin(a), y, r * Math.cos(a)];
      const points: number[] = [];
      for (let i = 0; i <= PIECES; i++) points.push(...point(from + (angle * i) / PIECES, radius));
      // The head: to one side, back to the tip, and to the other side.
      const back = from + angle - Math.sign(angle) * Math.min(0.16, Math.abs(angle));
      const tip = point(from + angle, radius);
      points.push(...point(back, radius * 1.09), ...tip, ...point(back, radius * 0.91));
      curve.through(points);
    },
  };
}
