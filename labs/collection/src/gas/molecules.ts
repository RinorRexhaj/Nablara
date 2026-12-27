import type { Kit } from '@nablara/lab/kit';
import type { Balls, Point } from '@nablara/scene/pieces';

/** Below the first speed a molecule is drawn cold, and above the second one fully hot, m/s. */
const SLOW = 200;
const FAST = 1100;

/** Colours molecules by their own speed. */
export function paintBySpeed(kit: Kit): (balls: Balls, going: ArrayLike<number>, count: number) => void {
  const color = kit.range('soft', 'hot');
  return (balls, going, count) => {
    const v = (i: number) => going[i] as number;
    for (let i = 0; i < count; i++) {
      const speed = Math.hypot(v(i * 3), v(i * 3 + 1), v(i * 3 + 2));
      balls.setColorAt(i, color((speed - SLOW) / (FAST - SLOW)));
    }
  };
}

/** The twelve edges of a box around the origin. */
export function frameOf(halfX: number, halfY: number, halfZ: number): Point[] {
  const corner = (i: number): Point => [i & 1 ? halfX : -halfX, i & 2 ? halfY : -halfY, i & 4 ? halfZ : -halfZ];
  return [0, 1, 2, 3, 4, 5, 6, 7].flatMap((i) =>
    [1, 2, 4].filter((bit) => !(i & bit)).flatMap((bit) => [corner(i), corner(i | bit)]),
  );
}
