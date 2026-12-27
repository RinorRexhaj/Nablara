import type { SceneMaker } from '@nablara/lab/kit';
import type { Point } from '@nablara/scene/pieces';
import type { FlightParams, FlightState } from '@nablara/sim/ball-flight';
import { football } from './football.ts';

/** One scene unit is 8 m. The ball is drawn five times too big. */
const UNIT = 8;
const START = -2.3;
const RADIUS = 0.07;

const idea: SceneMaker<FlightParams, FlightState> = (kit) => {
  kit.bench(0, 2.5, 1.25, 0.25);
  const dashes: Point[] = [];
  for (let x = START; x < 2.4; x += 0.12) dashes.push([x, 0.003, 0], [x + 0.06, 0.003, 0]);
  kit.lines(dashes, 'ink', 0.7);
  const ball = football(kit, RADIUS);
  const path = kit.path('plus', { spacing: 0.03 });
  const below = kit.path('shade', { width: 2, spacing: 0.03 });
  const down = kit.moving(1, 'shade');
  const push = kit.arrow('push', 0.06);
  const going = kit.arrow('going', 0.06);
  const at = (s: FlightState) =>
    [START + (s.at[0] ?? 0) / UNIT, (s.at[1] ?? 0) / UNIT + 0.055, (s.at[2] ?? 0) / UNIT] as const;
  return {
    begin() {
      path.restart();
      below.restart();
    },
    step(s) {
      const [x, y, z] = at(s);
      path.grow(x, y, z);
      below.grow(x, 0.004, z);
    },
    draw(s, p) {
      const [x, y, z] = at(s);
      ball.position.set(x, y, z);
      // It turns too fast to follow, so its turning is drawn slowed down.
      ball.rotation.y = s.turned * 0.25;
      path.reach(x, y, z);
      below.reach(x, 0.004, z);
      down.wipe();
      down.line(x, 0, z, x, y - RADIUS, z);
      down.show();
      going.set(x, y, z, s.going[0] ?? 0, s.going[1] ?? 0, s.going[2] ?? 0, 0.017, RADIUS);
      const [a = 0, , c = 0] = s.side;
      push.set(x, y, z, a, 0, c, p.spin && !s.end ? 0.75 : 0, RADIUS);
    },
  };
};
export default idea;
