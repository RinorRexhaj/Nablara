import type { SceneMaker } from '@nablara/lab/kit';
import { limb, person } from '@nablara/scene/pieces';
import { SWING, type SwingParams, type SwingState } from '@nablara/sim/sound';
import { BoxGeometry, Group } from 'three';

/** One scene unit is 1.1 m. The swing hangs at TOP. */
const UNIT = 1.1;
const LONG = SWING / UNIT;
const TOP = 2.75;

const idea: SceneMaker<SwingParams, SwingState> = (kit) => {
  kit.bench(0, 3, 1.4, 0.5);
  const legs = [-0.75, 0.75].flatMap((z) =>
    [-0.75, 0.75].map((x) => limb([x, 0, z], [0, TOP + 0.05, z * 0.92], 0.026)),
  );
  kit.solid({ shade: [...legs, limb([0, TOP, -0.75], [0, TOP, 0.75], 0.034)] }, { edge: null });
  const swing = kit.add(new Group());
  swing.position.y = TOP;
  const child = person({
    hips: 0.62,
    left: [0.03, 1.12, -0.26],
    right: [0.03, 1.12, 0.26],
    leftFoot: [0.55, 0.28, -0.1],
    rightFoot: [0.55, 0.28, 0.1],
  });
  for (const part of child) part.scale(0.62, 0.62, 0.62).translate(0, -LONG - 0.27, 0);
  swing.add(
    kit.solid({ ink: child, body: [new BoxGeometry(0.3, 0.04, 0.46).translate(0, -LONG, 0)] }, { edge: null }),
    kit.solid({ shade: [-0.21, 0.21].map((z) => limb([0, 0, z], [0, -LONG, z], 0.012)) }, { edge: null }),
  );
  // How far it swings, as an arc under the seat.
  const arc = kit.moving(40, 'field');
  const push = kit.arrow('push', 0.11);
  return {
    draw(s, p) {
      swing.rotation.z = s.angle;
      const much = p.push * Math.cos(s.phase);
      const [x, y] = [LONG * Math.sin(s.angle), TOP - LONG * Math.cos(s.angle)];
      const side = Math.sign(much) || 1;
      // It pushes from the back to the front, and pulls the other way.
      push.set(x - side * (0.36 + 0.42 * Math.abs(much)), y + 0.32, 0.38, 0.42 * much, 0, 0);
      arc.wipe();
      const r = LONG + 0.16;
      for (let i = 0; i < 40; i++) {
        const [a, b] = [s.most * (i / 20 - 1), s.most * ((i + 1) / 20 - 1)];
        arc.line(r * Math.sin(a), TOP - r * Math.cos(a), 0, r * Math.sin(b), TOP - r * Math.cos(b), 0);
      }
      arc.show();
    },
  };
};
export default idea;
