import { earth } from '@nablara/lab/earth';
import type { SceneMaker } from '@nablara/lab/kit';
import { EARTH_RADIUS, type OrbitParams, type OrbitState } from '@nablara/sim/orbit';
import { ConeGeometry, CylinderGeometry } from 'three';

/** One scene unit is one Earth radius. The cannon stands on top, and fires to the right. */
const R = EARTH_RADIUS;
const FOOT = 0.9;

const idea: SceneMaker<OrbitParams, OrbitState> = (kit) => {
  kit.light([-2, 4, 3]);
  earth(kit, { facing: -30 });
  const mountain = kit.solid({ shade: [new ConeGeometry(0.3, 1, 7, 1).translate(0, 0.5, 0)] }, { edge: 'soft' });
  const cannon = kit.solid({ soft: [new CylinderGeometry(0.02, 0.03, 0.11, 16).rotateZ(-Math.PI / 2)] });
  const ball = kit.ball(0.035, 'plus', { lit: false });
  const path = kit.path('plus', { spacing: 0.03 });
  const going = kit.arrow('going', 0.035);
  const pull = kit.arrow('push', 0.045);
  return {
    begin(_, p) {
      path.restart();
      const top = 1 + p.height / R;
      // The foot of the mountain is inside Earth, so its top is where the ball starts.
      mountain.position.y = FOOT;
      mountain.scale.y = top - 0.02 - FOOT;
      cannon.position.y = top;
    },
    step: (s) => path.grow((s.at[0] ?? 0) / R, (s.at[1] ?? 0) / R, 0),
    draw(s, p) {
      const [x = 0, y = 0] = s.at.map((v) => v / R);
      const [u = 0, v = 0] = s.going;
      ball.position.set(x, y, 0);
      ball.scale.setScalar(Math.max(1, (6 * kit.pixel) / 0.035));
      path.reach(x, y, 0);
      // The picture widens as the ball flies away, and moves toward it, so that it and all of Earth stay in it.
      const far = Math.hypot(x, y);
      const aside = Math.max(0, Math.min(far - 1.1, (far - 0.5) / 2));
      const back = Math.max(1, (1.2 * aside + 1.5) / 1.6);
      kit.standBack(back);
      kit.follow((x / far) * aside, (y / far) * aside, 0);
      going.set(x, y, 0, u, v, 0, 6e-5 * back, 0.035 * back);
      pull.set(x, y, 0, -x, -y, 0, s.down ? 0 : (0.42 * back) / far ** 3, 0.035 * back);
      cannon.visible = p.height > 0;
    },
  };
};
export default idea;
