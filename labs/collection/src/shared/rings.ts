import type { Kit } from '@nablara/lab/kit';
import type { Color } from 'three';

const ROUND = 72;
/** Circles that can change, all in one draw. `flat` lays them on the floor. Otherwise they stand and face the front. */
export function rings(kit: Kit, most: number, flat: boolean, opacity = 1) {
  const lines = kit.moving(most * ROUND, 'field', opacity);
  const turns = Array.from({ length: ROUND + 1 }, (_, i) => (i * 2 * Math.PI) / ROUND);
  return {
    wipe: () => lines.wipe(),
    /** `keep` says which parts of the circle to draw. */
    ring(x: number, y: number, z: number, r: number, color?: Color, keep?: (x: number, y: number) => boolean) {
      for (let i = 0; i < ROUND; i++) {
        const [a = 0, b = 0] = [turns[i], turns[i + 1]];
        const [ax, ay, bx, by] = [r * Math.cos(a), r * Math.sin(a), r * Math.cos(b), r * Math.sin(b)];
        if (keep && !keep(ax, ay)) continue;
        if (flat) lines.line(x + ax, y, z + ay, x + bx, y, z + by, color);
        else lines.line(x + ax, y + ay, z, x + bx, y + by, z, color);
      }
    },
    show: () => lines.show(),
  };
}
