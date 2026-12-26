import type { Kit } from '@nablara/lab/kit';
import { person } from '@nablara/scene/pieces';
import { BoxGeometry, CapsuleGeometry, Group, LatheGeometry, Vector2 } from 'three';

/**
 * A scanner: a thick ring with a bed in it, and a person on the bed. One unit is 1.35 m. The ring stands across z, and the
 * person lies along z. `depth` is how deep the ring is, and `inside` which part of the person is in the ring, in metres from
 * the soles.
 */
export function scanner(
  kit: Kit,
  { depth = 0.8, inside = 1.6, hole = 0.3 }: { depth?: number; inside?: number; hole?: number },
): Group {
  const group = kit.add(new Group());
  const [out, half, round] = [0.78, depth / 2, 0.09];
  const outline = [
    [hole, -half + round],
    [hole + round * 0.6, -half],
    [out - round, -half],
    [out, -half + round],
    [out, half - round],
    [out - round, half],
    [hole + round * 0.6, half],
    [hole, half - round],
    [hole, -half + round],
  ].map(([r, y]) => new Vector2(r, y));
  const ring = new LatheGeometry(outline, 64).rotateX(Math.PI / 2);
  const size = 1 / 1.35;
  const lying = person({ left: [0.02, 0.82, -0.22], right: [0.02, 0.82, 0.22] }).map((shape) =>
    // Standing along y, facing x. It lies down on its back with the head in the ring: up becomes back, and forward becomes up.
    shape
      .translate(0, -inside, 0)
      .rotateY(-Math.PI / 2)
      .rotateX(-Math.PI / 2)
      .scale(size, size, size)
      .translate(0, -0.05, 0),
  );
  group.add(
    kit.solid({ ink: [ring] }, { edge: null }),
    kit.solid(
      {
        soft: [new BoxGeometry(0.4, 0.035, 2.2).translate(0, -0.19, 0.72)],
        shade: [
          new BoxGeometry(0.3, 0.6, 0.9).translate(0, -0.51, 1.3),
          new BoxGeometry(1.1, 0.12, depth).translate(0, -0.78, 0),
        ],
      },
      { edge: null },
    ),
    kit.solid(
      { field: lying, land: [new CapsuleGeometry(0.07, 0.16, 4, 10).rotateZ(Math.PI / 2).translate(0, -0.15, -0.02)] },
      { edge: null },
    ),
  );
  return group;
}
