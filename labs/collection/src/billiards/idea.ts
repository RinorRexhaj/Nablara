import type { SceneMaker } from '@nablara/lab/kit';
import { type BilliardParams, type BilliardState, POOL_BALL } from '@nablara/sim/billiards';
import { CylinderGeometry, Group } from 'three';
import { poolBall, turn } from './ball.ts';
import { STRAIGHT } from './index.ts';

/** One scene unit is 14 cm. */
const UNIT = 0.14;
const R = POOL_BALL / UNIT;

const idea: SceneMaker<BilliardParams, BilliardState> = (kit) => {
  kit.bench(0, 5, 1, 0.5);
  const balls = STRAIGHT.balls.map((_, i) => poolBall(kit, R, i === 1));
  const start = (STRAIGHT.balls[1]?.[0] ?? 0) / UNIT;
  kit.lines(
    [
      [0, 0.004, -0.5],
      [0, 0.004, 0.5],
      [start - 2 * R, 0.004, -0.5],
      [start - 2 * R, 0.004, 0.5],
    ],
    'shade',
  );
  const cue = kit.add(new Group());
  cue.add(
    kit.solid({
      land: [new CylinderGeometry(0.036, 0.075, 2.6, 16).rotateZ(-Math.PI / 2).translate(-1.36, 0, 0)],
      ink: [new CylinderGeometry(0.036, 0.036, 0.05, 16).rotateZ(-Math.PI / 2).translate(-0.03, 0, 0)],
    }),
  );
  const going = [kit.arrow('going', 0.09), kit.arrow('going', 0.09)];
  const rub = kit.arrow('push', 0.08);
  return {
    draw(s, p, time) {
      for (const [i, ball] of balls.entries()) {
        const at = (s.at[i * 2] ?? 0) / UNIT;
        ball.position.set(at, R, 0);
        ball.visible = at < 5.2;
        turn(ball, s.turned, i);
        going[i]?.set(at, R, 0, ball.visible ? (s.going[i * 2] ?? 0) : 0, 0, 0, 0.45, R);
      }
      const slip = (s.going[0] ?? 0) + POOL_BALL * (s.spin[2] ?? 0);
      rub.set((s.at[0] ?? 0) / UNIT, 0.03, 0.02, -slip, 0, 0, Math.abs(slip) > 0.03 ? 0.55 / Math.abs(slip) : 0);
      // The cue comes from behind, touches the ball and goes back.
      const back = 0.05 + Math.min(2.5, time * 9);
      const high = p.tip * R;
      cue.position.set(-Math.sqrt(R * R - high * high) - back, R + high, 0);
      cue.visible = back < 2.4;
    },
  };
};
export default idea;
