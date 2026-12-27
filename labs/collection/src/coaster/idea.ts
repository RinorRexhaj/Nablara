import type { SceneMaker } from '@nablara/lab/kit';
import { type LoopParams, type LoopState, layTrack, onTrack, type Track } from '@nablara/sim/loop';
import { TOY } from './index.ts';
import { LINKS, links, rails } from './rails.ts';

/** One scene unit is 11 cm. */
const UNIT = 0.11;
const BALL = 0.13;

const idea: SceneMaker<LoopParams, LoopState> = (kit) => {
  kit.bench(-0.1, 11, 3, 0.5);
  const lay = rails(kit, UNIT, 0.2, 0.16);
  const posts = kit.moving(90, 'shade');
  const ball = kit.ball(BALL, 'plus');
  const path = kit.path('plus', { width: 2, spacing: 0.04 });
  const going = kit.arrow('going', 0.06);
  const push = kit.arrow('push', 0.09);
  /** The belt that takes the ball back up. */
  const belt = kit.strokes(LINKS, 'ink', 2, false);
  let track: Track;
  let lap = 0;
  /** The ball lies on the rails, so its middle is a little way from them. */
  const middle = (s: LoopState) => {
    const [x = 0, y = 0, z = 0] = s.at;
    const [u = 0, v = 0, w = 0] = s.up;
    const off = s.stage === 3 ? 0 : BALL * 0.75;
    return [x / UNIT + u * off, y / UNIT + v * off, z / UNIT + w * off] as const;
  };
  return {
    begin(_, p) {
      track = layTrack({ ...p, loop: TOY });
      lay(track);
      posts.wipe();
      for (let along = 0.045; along < track.long; along += 0.09) {
        if (along > track.from - 0.1 && along < track.to) continue;
        const [x = 0, y = 0, z = 0] = onTrack(track, along).at.map((v) => v / UNIT);
        if (y > 0.05) posts.line(x, -0.1, z, x, y, z);
      }
      posts.show();
      path.restart();
      lap = 0;
    },
    step(s) {
      // Every round has the same path. It is drawn as far as the brakes.
      if (s.lap !== lap) path.restart();
      lap = s.lap;
      if (s.stage < 5 && s.along - s.lap * track.long < track.braked) path.grow(...middle(s));
    },
    draw(s, _, time) {
      const [x, y, z] = middle(s);
      ball.position.set(x, y, z);
      if (s.stage < 5 && s.along % track.long < track.braked) path.reach(x, y, z);
      const [a = 0, b = 0, c = 0] = s.going;
      going.set(x, y, z, a, b, c, 0.32, BALL);
      const [u = 0, v = 0, w = 0] = s.up;
      push.set(x, y, z, u, v, w, Math.max(0, s.feel) * 0.19, BALL);
      links(belt, track, UNIT, time);
    },
  };
};
export default idea;
