import type { SceneMaker } from '@nablara/lab/kit';
import type { BendParams, BendState } from '@nablara/sim/cat';
import { BoxGeometry, CylinderGeometry, Group, SphereGeometry, TorusGeometry } from 'three';
import { bendHalves } from './halves.ts';

const LONG = 1.25;
const THICK = 0.3;

const idea: SceneMaker<BendParams, BendState> = (kit) => {
  kit.light([-2, 4, 3]);
  // Where the body was at the start: a thin outline to compare with.
  kit.lines(
    [
      [-1.9, 0, 0],
      [-1.5, 0, 0],
      [1.5, 0, 0],
      [1.9, 0, 0],
    ],
    'shade',
  );
  const body = kit.add(new Group());
  const halves = [1, -1].map((side) => {
    const half = new Group();
    const middle = (side * LONG) / 2 + side * 0.06;
    half.add(
      kit.solid({
        body: [new CylinderGeometry(THICK, THICK, LONG - 0.1, 40).rotateZ(Math.PI / 2).translate(middle, 0, 0)],
        shade: [
          new CylinderGeometry(THICK * 0.8, THICK, 0.1, 40)
            .rotateZ((-side * Math.PI) / 2)
            .translate(side * (LONG + 0.055), 0, 0),
        ],
        // The belly side, which looks up at the start.
        ink: [new BoxGeometry(LONG - 0.24, 0.03, 0.17).translate(middle, THICK, 0)],
      }),
    );
    body.add(half);
    return half;
  }) as [Group, Group];
  body.add(kit.solid({ soft: [new SphereGeometry(0.2, 28, 20)] }, { edge: null }));
  // An arrow round the long axis shows the swing.
  const ring = kit.solid({ going: [new TorusGeometry(0.62, 0.014, 8, 48, 1.1)] }, { edge: null });
  const head = kit.arrow('going', 0.13);
  let last = 0;
  return {
    begin: () => {
      last = 0;
    },
    draw(s, p) {
      bendHalves(halves[0], halves[1], s);
      // The middle of its mass stays in place, so the bend moves away from its open side.
      const out = (Math.sin(s.bend / 2) * LONG) / 2;
      body.position.set(0, -out * Math.cos(s.swung), -out * Math.sin(s.swung));
      const moving = Math.abs(p.roll - s.roll) > 0.02 && s.bend > 0.1;
      const back = Math.sign(s.roll - p.roll) || last;
      last = back;
      ring.visible = moving;
      head.visible = moving;
      if (!moving) return;
      ring.rotation.set(0, Math.PI / 2, 0);
      ring.position.set(1.75, 0, 0);
      const end = back > 0 ? 0 : 1.1;
      const [y, z] = [0.62 * Math.sin(end), -0.62 * Math.cos(end)];
      head.set(
        1.75,
        y,
        z,
        0,
        back > 0 ? -Math.cos(end) : Math.cos(end),
        back > 0 ? -Math.sin(end) : Math.sin(end),
        0.14,
      );
    },
  };
};
export default idea;
