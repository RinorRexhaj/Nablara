import type { SceneMaker } from '@nablara/lab/kit';
import { scatter } from '@nablara/scene/pieces';
import type { DroneState, FlightPlan } from '@nablara/sim/drone';
import { BoxGeometry, ConeGeometry, CylinderGeometry } from 'three';
import { plate } from '../shared/shapes.ts';
import { ROOF } from './index.ts';
import { drone, ROUND } from './model.ts';

/** One scene unit is 5 m. The drone is drawn about six times too big. */
const UNIT = 5;
const STREAKS = 70;

const world: SceneMaker<FlightPlan, DroneState> = (kit) => {
  kit.outdoors(0, 7.5, { share: 0.3, light: [-3, 5, 5] });
  kit.stars(400);
  const [x, high, half] = [ROOF.along / UNIT, ROOF.high / UNIT, ROOF.half / UNIT];
  kit.solid(
    {
      land: [new BoxGeometry(2 * half, high, 1.5).translate(x, high / 2, 0)],
      shade: [
        new BoxGeometry(2 * half + 0.1, 0.05, 1.6).translate(x, high, 0),
        ...[-0.3, 0.3].flatMap((dx) =>
          [0.45, 0.95].map((y) => new BoxGeometry(0.2, 0.24, 0.02).translate(x + dx, y, 0.75)),
        ),
      ],
      ink: [new CylinderGeometry(0.3, 0.3, 0.01, 36).translate(x, high + 0.03, 0)],
      line: [
        ...Array.from({ length: 9 }, (_, i) =>
          new ConeGeometry(0.22, 0.75, 9).translate(
            -2.7 + i * 0.95 + scatter(i) * 0.3,
            0.5,
            -1.6 - scatter(i, 2) * 1.2,
          ),
        ),
        plate(
          [
            [-0.12, -0.02],
            [0.12, -0.02],
            [0.12, 0.02],
            [-0.12, 0.02],
          ],
          0.24,
        ).translate(0, 0.02, 0),
      ],
    },
    { edge: null },
  );
  const { body, propellers } = drone(kit, 0.25);
  const push = kit.arrow('push', 0.09);
  const path = kit.path('plus', { width: 2, spacing: 0.04 });
  const wind = kit.moving(STREAKS, 'field', 0.75);
  const place = (s: DroneState) => [s.along / UNIT, s.height / UNIT + 0.08] as const;
  return {
    begin: () => path.restart(),
    step: (s) => path.grow(...place(s), 0),
    draw(s, p, time) {
      const [dx, dy] = place(s);
      body.position.set(dx, dy, 0);
      body.rotation.z = -s.lean;
      path.reach(dx, dy, 0);
      for (const [i, propeller] of propellers.entries()) propeller.rotation.y = -(ROUND[i] ?? 1) * time * 11;
      const all = 2 * (s.front + s.back);
      push.set(dx, dy, 0, all * Math.sin(s.lean), all * Math.cos(s.lean), 0, 0.052, 0.08);
      // Streaks of wind, as long as the way the air goes in a quarter of a second.
      wind.wipe();
      const long = (p.wind * 0.25) / UNIT;
      if (p.wind > 0.2)
        for (let i = 0; i < STREAKS; i++) {
          const from = (((scatter(i, 1) * 11 - (p.wind * time) / UNIT) % 11) + 11) % 11;
          const [wx, wy, wz] = [from - 3.6, 0.3 + scatter(i, 2) * 3.1, scatter(i, 3) * 2.4 - 1.2];
          wind.line(wx, wy, wz, wx + long, wy, wz);
        }
      wind.show();
    },
  };
};
export default world;
