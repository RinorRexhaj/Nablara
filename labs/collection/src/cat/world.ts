import type { SceneMaker } from '@nablara/lab/kit';
import { limb, type Point } from '@nablara/scene/pieces';
import type { CatParams, CatState } from '@nablara/sim/cat';
import { ConeGeometry, Group, SphereGeometry } from 'three';
import { bendHalves } from './halves.ts';

/** One scene unit is half a metre. The cat is drawn with its feet up, as it is let go. */
const UNIT = 0.5;
/** From the middle of the cat to its feet when it stands. */
const LEG = 0.62;

const world: SceneMaker<CatParams, CatState> = (kit) => {
  kit.outdoors(0, 3.4, { share: 0.34, light: [-2, 5, 4] });
  const cat = kit.add(new Group());
  const paws = (x: number) => [-0.14, 0.14].map((z) => limb([x, 0.12, z], [x + 0.03, LEG - 0.05, z], 0.052));
  const front = new Group();
  front.add(
    kit.solid(
      {
        land: [
          limb([0.05, 0, 0], [0.5, 0, 0], 0.2),
          limb([0.5, 0, 0], [0.7, -0.14, 0], 0.13),
          new SphereGeometry(0.19, 24, 16).translate(0.82, -0.18, 0),
          limb([0.93, -0.13, 0], [0.97, -0.12, 0], 0.075),
          ...paws(0.52),
          ...[-0.1, 0.1].map((z) => new ConeGeometry(0.06, 0.13, 4).rotateX(Math.PI).translate(0.8, -0.38, z)),
        ],
        soft: [limb([0.12, 0.13, 0], [0.5, 0.13, 0], 0.1)],
        glow: [-0.075, 0.075].map((z) => new SphereGeometry(0.028, 10, 8).translate(0.97, -0.21, z)),
      },
      { edge: null },
    ),
  );
  const back = new Group();
  const tail: Point[] = [
    [-0.62, -0.05, 0],
    [-0.85, -0.16, 0.02],
    [-1.02, -0.32, 0.05],
    [-1.1, -0.52, 0.08],
  ];
  back.add(
    kit.solid(
      {
        land: [
          limb([-0.05, 0, 0], [-0.52, 0, 0], 0.21),
          ...paws(-0.52),
          ...tail.slice(1).map((to, i) => limb(tail[i] as Point, to, 0.045)),
        ],
        soft: [limb([-0.1, 0.13, 0], [-0.5, 0.13, 0], 0.1)],
      },
      { edge: null },
    ),
  );
  cat.add(front, back);
  const from = kit.moving(24, 'soft');
  return {
    begin(_, p) {
      const y = p.height / UNIT + LEG;
      from.wipe();
      for (let i = 0; i < 12; i++) from.line(-1.4 + i * 0.24, y, -0.35, -1.28 + i * 0.24, y, -0.35);
      from.show();
    },
    draw(s) {
      bendHalves(front, back, s);
      const out = Math.sin(s.bend / 2) * 0.35;
      cat.position.set(0, s.height / UNIT + LEG - out * Math.cos(s.swung), -out * Math.sin(s.swung));
      // On its back, it lies on the ground.
      if (s.stage > 1.5 && Math.cos(s.turned) > -0.5) cat.position.y = 0.24 + out;
    },
  };
};
export default world;
