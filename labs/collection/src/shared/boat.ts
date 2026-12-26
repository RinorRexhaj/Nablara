import type { Role } from '@nablara/lab/define';
import type { Kit } from '@nablara/lab/kit';
import { BoxGeometry, CylinderGeometry, Group } from 'three';
import { plate } from './shapes.ts';

/** A small ship, one unit long, that swims at y = 0 and looks to the left. */
export function boat(kit: Kit, hull: Role, house: Role): Group {
  const boat = kit.add(new Group());
  boat.add(
    kit.solid(
      {
        [hull]: [
          plate(
            [
              [0.45, 0.14],
              [0.4, -0.08],
              [-0.34, -0.08],
              [-0.55, 0.17],
            ],
            0.3,
          ),
        ],
        [house]: [
          new BoxGeometry(0.27, 0.2, 0.2).translate(0.16, 0.24, 0),
          new CylinderGeometry(0.014, 0.014, 0.45, 8).translate(-0.12, 0.36, 0),
        ],
      },
      { edge: null },
    ),
  );
  return boat;
}
