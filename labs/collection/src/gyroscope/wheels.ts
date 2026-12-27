import type { Kit } from '@nablara/lab/kit';
import { BoxGeometry, type BufferGeometry, CylinderGeometry, Group, type Object3D, TorusGeometry } from 'three';
import { bar } from '../shared/shapes.ts';

/**
 * The four wheels stand in a row, in a housing that is open above and at the sides. It is the middle of the station's beam. One unit
 * is 20 m, so they are drawn about twelve times too large. The script of the station has the same numbers (build_station.py).
 */
export const HOUSING = { high: 0.25, apart: 0.62, wheel: 0.19, ring: 0.22, floor: -0.14, deep: 0.3 };
/** The arrows for the spin: where they begin, from the middle of a wheel, and how long they are. */
export const ARROW = { from: 0.04, long: 0.33 };
/** How far the housing reaches to each side of the middle. */
export const HALF = 2 * HOUSING.apart + 0.1;
const PLACES = [-1.5, -0.5, 0.5, 1.5].map((k) => k * HOUSING.apart);

const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new BoxGeometry(w, h, d).translate(x, y, z);

/** What the wheels are drawn with: the housing, what tips over, and what spins in it. */
export interface WheelShapes {
  housing: Object3D;
  ring(): Object3D;
  wheel(): Object3D;
}

/** Plain ones, for when the file with the station doesn't load. */
export function plainWheels(kit: Kit): WheelShapes {
  const { high, wheel, ring, floor, deep } = HOUSING;
  const posts = PLACES.flatMap((x) =>
    [-1, 1].flatMap((side): BufferGeometry[] => [
      bar([x - 0.07, floor, side * (deep - 0.03)], [x, high, side * (deep - 0.03)], 0.011),
      bar([x + 0.07, floor, side * (deep - 0.03)], [x, high, side * (deep - 0.03)], 0.011),
      new CylinderGeometry(0.026, 0.026, 0.045, 14).rotateX(Math.PI / 2).translate(x, high, side * (deep - 0.03)),
    ]),
  );
  const plain = { edge: null };
  return {
    housing: kit.solid(
      {
        shade: [box(2 * HALF, 0.03, 2 * deep, 0, floor - 0.015, 0)],
        soft: [
          ...[-1, 1].map((side) => box(0.035, high + 0.1 - floor, 2 * deep, side * HALF, (high + 0.1 + floor) / 2, 0)),
          ...[-1, 1].map((side) => box(2 * HALF, 0.07, 0.02, 0, floor + 0.02, side * deep)),
        ],
        ink: posts,
      },
      plain,
    ),
    ring: () =>
      kit.solid(
        {
          soft: [
            new TorusGeometry(ring, 0.011, 8, 40).rotateX(Math.PI / 2),
            ...[-1, 1].map((side) => bar([0, 0, side * ring], [0, 0, side * (deep - 0.03)], 0.011)),
            bar([-ring, 0, 0], [ring, 0, 0], 0.009),
          ],
        },
        plain,
      ),
    wheel: () =>
      kit.solid(
        {
          ink: [new TorusGeometry(wheel - 0.02, 0.024, 12, 40).rotateY(Math.PI / 2)],
          line: [0, 1, 2].map((n) => box(0.012, 2 * wheel - 0.04, 0.026, 0, 0, 0).rotateX((n * Math.PI) / 3)),
        },
        plain,
      ),
  };
}

/** The wheels in their housing. Two spin to one side, and two to the other. */
export class Wheels extends Group {
  private readonly all;

  constructor(kit: Kit, shapes: WheelShapes) {
    super();
    this.add(shapes.housing);
    this.all = PLACES.map((x, i) => {
      const [ring, wheel, arrow] = [shapes.ring(), shapes.wheel(), kit.arrow('going', 0.09)];
      const tipped = new Group().add(ring, wheel);
      tipped.position.set(x, HOUSING.high, 0);
      this.add(tipped, arrow);
      return { tipped, wheel, arrow, x, side: i < 2 ? -1 : 1 };
    });
  }

  /** `tilt` is how far they are tipped, and `spun` how far they have turned. */
  put(tilt: number, spun: number): void {
    for (const { tipped, wheel, arrow, x, side } of this.all) {
      tipped.rotation.z = -side * tilt;
      wheel.rotation.x = side * spun;
      arrow.set(x, HOUSING.high, 0, side * Math.cos(tilt), -Math.sin(tilt), 0, ARROW.long, ARROW.from);
    }
  }
}
