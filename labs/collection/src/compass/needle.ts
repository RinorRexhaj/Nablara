import type { Role } from '@nablara/lab/define';
import type { Kit } from '@nablara/lab/kit';
import { CylinderGeometry, Group } from 'three';
import { plate } from '../shared/shapes.ts';

/** The needle of a compass. It lies along +x, with its north end in front. */
export function compassNeedle(kit: Kit, long: number, south: Role = 'shade'): Group {
  const wide = long * 0.16;
  const thick = long * 0.05;
  const needle = new Group();
  needle.add(
    kit.solid(
      {
        ink: [
          plate(
            [
              [0, -wide],
              [long, 0],
              [0, wide],
            ],
            thick,
          ),
        ],
        [south]: [
          plate(
            [
              [0, wide],
              [-long, 0],
              [0, -wide],
            ],
            thick,
          ),
        ],
        soft: [new CylinderGeometry(wide * 0.5, wide * 0.5, thick * 2.4, 20).rotateX(Math.PI / 2)],
      },
      { edge: null },
    ),
  );
  return kit.add(needle);
}
