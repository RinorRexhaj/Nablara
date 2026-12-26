import type { SceneMaker } from '@nablara/lab/kit';
import { type LoopParams, type LoopState, layTrack } from '@nablara/sim/loop';
import { TOY } from './index.ts';
import { rails } from './rails.ts';

/** One scene unit is 11 cm. */
const UNIT = 0.11;
const BALL = 0.13;

const idea: SceneMaker<LoopParams, LoopState> = (kit) => {
  kit.bench(-0.1, 5, 1.5, 0.5);
  const lay = rails(kit, UNIT, 0.2, 0.16);
  const posts = kit.moving(60, 'shade');
  const ball = kit.ball(BALL, 'plus');
  const path = kit.path('plus', { width: 2, spacing: 0.04 });
  const going = kit.arrow('going', 0.06);
  const push = kit.arrow('push', 0.09);
  /** The ball lies on the rails, so its middle is a little way from them. */
  const middle = (s: LoopState) => {
    const [x = 0, y = 0, z = 0] = s.at;
    const [u = 0, v = 0] = s.up;
    return [x / UNIT + u * BALL * 0.75, y / UNIT + v * BALL * 0.75, z / UNIT] as const;
  };
  return {
    begin(_, p) {
      const track = layTrack({ ...p, loop: TOY });
      lay(track);
      posts.wipe();
      for (let n = 0; n < track.x.length; n += Math.round(0.09 / track.gap)) {
        const [x, y, z] = [track.x[n], track.y[n], track.z[n]].map((v) => (v ?? 0) / UNIT) as [number, number, number];
        if (n * track.gap < track.from - 0.1 && y > 0.05) posts.line(x, -0.1, z, x, y, z);
      }
      posts.show();
      path.restart();
    },
    step: (s) => path.grow(...middle(s)),
    draw(s) {
      const [x, y, z] = middle(s);
      ball.position.set(x, y, z);
      path.reach(x, y, z);
      going.set(x, y, z, s.going[0] ?? 0, s.going[1] ?? 0, 0, 0.32, BALL);
      push.set(x, y, z, s.up[0] ?? 0, s.up[1] ?? 0, 0, Math.max(0, s.feel) * 0.19, BALL);
    },
  };
};
export default idea;
