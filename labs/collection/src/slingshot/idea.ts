import type { SceneMaker } from '@nablara/lab/kit';
import { JUPITER, type PassParams, type PassState } from '@nablara/sim/slingshot';

/** One unit of the scene, m. */
const U = 16 * JUPITER.radius;
/** The planet passes the middle of the picture after this time, s. */
const HALF = 1.17e5;
const FOUR_HOURS = 14_400;

const idea: SceneMaker<PassParams, PassState> = (kit) => {
  kit.bench(-0.08, 3.2, 2.4, 0.4);
  const planet = kit.ball(JUPITER.radius / U, 'shade');
  const probe = kit.ball(0.045, 'ink', { detail: 20 });
  const path = kit.curve(640, 'plus', 3);
  const track = kit.moving(1, 'shade');
  const marks = kit.dots(48, 0.16, 'plus');
  const own = kit.arrow('going', 0.028);
  const going = kit.arrow('going', 0.028);
  const pull = kit.arrow('push', 0.028);
  /** Where it was after each step, as seen from the planet, and where the planet was. */
  const flown: number[] = [];
  const points: number[] = [];
  return {
    begin(s) {
      flown.length = 0;
      flown.push(s.at[0] ?? 0, s.at[1] ?? 0, s.planet);
    },
    step(s) {
      if (!s.hit && flown.length < 640 * 3) flown.push(s.at[0] ?? 0, s.at[1] ?? 0, s.planet);
    },
    draw(s, p) {
      const [x = 0, y = 0] = s.at;
      const [u = 0, v = 0] = s.going;
      const ride = p.ride === 1;
      const shift = (planet: number) => (ride ? 0 : planet - p.planet * HALF);
      points.length = 0;
      let dots = 0;
      for (let i = 0; i < flown.length; i += 3) {
        const [a = 0, b = 0, c = 0] = [flown[i], flown[i + 1], flown[i + 2]];
        points.push((a + shift(c)) / U, 0, -b / U);
        if (((i / 3) * 600) % FOUR_HOURS === 0) marks.put(dots++, (a + shift(c)) / U, 0, -b / U);
      }
      const here = [(x + shift(s.planet)) / U, 0, -y / U] as const;
      points.push(...here);
      path.through(points);
      marks.show(dots);
      const middle = shift(s.planet) / U;
      planet.position.x = middle;
      track.wipe();
      if (!ride) track.line(shift(0) / U, 0, 0, middle, 0, 0);
      track.show();
      probe.position.set(...here);
      probe.visible = !s.hit;
      const far = Math.hypot(x, y);
      // Arrows show km/s: the same scale for both.
      const SPEED = 1.9e-5;
      own.set(middle, 0, 0, ride ? 0 : p.planet, 0, 0, SPEED, 0.08);
      going.set(...here, u + (ride ? 0 : p.planet), 0, -v, s.hit ? 0 : SPEED, 0.05);
      pull.set(...here, -x / far, 0, y / far, s.hit || s.past ? 0 : 0.3, 0.05);
    },
  };
};
export default idea;
