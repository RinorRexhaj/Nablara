import type { Kit } from '@nablara/lab/kit';
import { BoxGeometry, type BufferGeometry, Color, CylinderGeometry, Group, type Object3D } from 'three';
import { body } from './model.ts';

/** A plain ambulance of boxes, for when the file doesn't come. */
const plain = (kit: Kit): Object3D =>
  kit.solid(
    {
      ink: [
        new BoxGeometry(0.62, 0.34, 0.3).translate(-0.12, 0.25, 0),
        new BoxGeometry(0.24, 0.22, 0.29).translate(0.31, 0.19, 0),
      ],
      shade: [
        new BoxGeometry(0.1, 0.09, 0.3).translate(0.37, 0.248, 0),
        ...[-0.27, 0.27].flatMap((x) =>
          [-0.13, 0.13].map((z) =>
            new CylinderGeometry(0.065, 0.065, 0.05, 18).rotateX(Math.PI / 2).translate(x, 0.065, z),
          ),
        ),
      ],
      push: [new BoxGeometry(0.62, 0.05, 0.305).translate(-0.12, 0.2, 0)],
    },
    { edge: null },
  );

function mirrored(shape: BufferGeometry, unit: number): Object3D {
  const picture = body(shape, unit);
  picture.scale.y *= -1;
  picture.material.color.setScalar(0.62);
  return picture;
}

/** The ambulance, nose toward +x, with its blue lamp. A unit of the scene is `unit` metres. */
export function van(kit: Kit, shape: BufferGeometry | null, unit: number) {
  const all = kit.add(new Group());
  all.add(shape ? body(shape, unit) : plain(kit));
  const lamp = kit.shine(1, new Color('#5a86ff'), 0.9);
  lamp.position.set(0.11, 0.42, 0);
  // Its picture in the wet road: the same shape upside down, and darker. Without the model it is only an outline and a stripe.
  const mirror = shape
    ? mirrored(shape, unit)
    : kit.solid(
        {
          ink: [new BoxGeometry(0.74, 0.27, 0.25).translate(-0.05, -0.235, 0)],
          shade: [new BoxGeometry(0.84, 0.06, 0.26).translate(0, -0.07, 0)],
          push: [new BoxGeometry(0.8, 0.03, 0.262).translate(0, -0.12, 0)],
        },
        { edge: null },
      );
  const glint = kit.shine(0.8, new Color('#5a86ff'), 0.9);
  glint.position.set(0.11, -0.5, 0);
  glint.scale.set(0.5, 1.3, 1);
  all.add(mirror, lamp, glint);
  return { group: all, lamp, glint };
}
