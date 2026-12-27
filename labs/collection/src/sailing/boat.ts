import type { Kit } from '@nablara/lab/kit';
import { limb, type Point } from '@nablara/scene/pieces';
import type { SailState } from '@nablara/sim/sail';
import {
  BoxGeometry,
  BufferGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshLambertMaterial,
} from 'three';
import { plate } from '../shared/shapes.ts';

export interface Boat {
  whole: Group;
  /** Turns boat and sail as the physics says. */
  set(s: SailState, keel: number): void;
}

/** A small sailing boat, two units long. Its bow points to −z, which is into the wind when the heading is 0. */
export function boat(kit: Kit, size: number): Boat {
  const whole = new Group();
  const deck: [number, number][] = [];
  for (let i = 0; i <= 16; i++) {
    const t = i / 16;
    deck.push([0.36 * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.62)) ** 0.8, 1 - 2 * t]);
  }
  const hull = [...deck, ...deck.toReversed().map(([x, y]): [number, number] => [-x, y])];
  const boom = 0.95;
  whole.add(
    kit.solid({
      [kit.ground === 'bench' ? 'body' : 'ink']: [plate(hull, 0.2).rotateX(-Math.PI / 2)],
      soft: [limb([0, 0.1, -0.3], [0, 2.05, -0.3], 0.024)],
      shade: [
        new BoxGeometry(0.04, 0.12, 0.28).translate(0, -0.05, 1.02),
        new BoxGeometry(0.42, 0.03, 0.16).translate(0, 0.11, 0.45),
      ],
    }),
  );
  const keel = kit.solid({
    shade: [
      plate(
        [
          [-0.18, 0],
          [0.12, 0],
          [0.05, -0.55],
          [-0.13, -0.55],
        ],
        0.04,
      )
        .rotateY(Math.PI / 2)
        .translate(0, -0.08, 0.05),
    ],
  });
  whole.add(keel);
  // The sail hangs on the mast. A curved sheet in the shape of a triangle.
  const rows = 8;
  const at: number[] = [];
  const put = (up: number, out: number): Point => {
    const width = boom * (1 - up);
    return [0.13 * Math.sin(Math.PI * out) * (1 - up), 0.26 + 1.72 * up, width * out];
  };
  for (let i = 0; i < rows; i++)
    for (let j = 0; j < rows; j++) {
      const [a, b, c, d] = [
        put(i / rows, j / rows),
        put(i / rows, (j + 1) / rows),
        put((i + 1) / rows, j / rows),
        put((i + 1) / rows, (j + 1) / rows),
      ];
      at.push(...a, ...b, ...c, ...b, ...d, ...c);
    }
  const cloth = new BufferGeometry();
  cloth.setAttribute('position', new Float32BufferAttribute(at, 3));
  cloth.computeVertexNormals();
  const sail = new Group();
  const sheet = new Mesh(
    cloth,
    new MeshLambertMaterial({ color: kit.color(kit.ground === 'bench' ? 'shade' : 'lit'), side: DoubleSide }),
  );
  sail.add(sheet, kit.solid({ soft: [limb([0, 0.24, 0], [0, 0.24, boom], 0.02)] }, { edge: null }));
  sail.position.set(0, 0, -0.3);
  whole.add(sail);
  whole.scale.setScalar(size);
  kit.add(whole);
  return {
    whole,
    set(s, down) {
      whole.rotation.y = -s.heading;
      // Out to the right is toward +x. The wind fills the sail to that side.
      sail.rotation.y = s.boom;
      sheet.scale.x = s.boom >= 0 ? 1 : -1;
      keel.position.y = down > 0.5 ? 0 : 0.5;
      keel.visible = down > 0.5;
    },
  };
}
